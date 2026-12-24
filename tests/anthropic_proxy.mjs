// Test-only local OpenAI-chat-completions -> Anthropic Messages API adapter proxy.
// Reads ANTHROPIC_API_KEY from env (never logged). Used only by local Gate 5 tests.
import http from "node:http";

const UPSTREAM = "https://api.anthropic.com/v1/messages";
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

function toAnthropicMessages(openaiMsgs) {
  const systemParts = [];
  const out = [];
  for (const m of openaiMsgs || []) {
    if (m.role === "system" || m.role === "developer") {
      systemParts.push(typeof m.content === "string" ? m.content : JSON.stringify(m.content));
      continue;
    }
    if (m.role === "tool") {
      const block = {
        type: "tool_result",
        tool_use_id: m.tool_call_id || "call_unknown",
        content: typeof m.content === "string" ? m.content : JSON.stringify(m.content),
      };
      const prev = out[out.length - 1];
      if (prev && prev.role === "user" && Array.isArray(prev.content) && prev.content[0]?.type === "tool_result") {
        prev.content.push(block);
      } else {
        out.push({ role: "user", content: [block] });
      }
      continue;
    }
    if (m.role === "assistant") {
      const blocks = [];
      if (typeof m.content === "string" && m.content.trim()) blocks.push({ type: "text", text: m.content });
      if (Array.isArray(m.tool_calls)) {
        for (const tc of m.tool_calls) {
          let parsed = {};
          try { parsed = JSON.parse(tc.function?.arguments || "{}"); } catch {}
          blocks.push({ type: "tool_use", id: tc.id || "call_" + Math.random().toString(36).slice(2), name: tc.function?.name, input: parsed });
        }
      }
      if (blocks.length) out.push({ role: "assistant", content: blocks });
      continue;
    }
    // user
    const text = typeof m.content === "string" ? m.content : JSON.stringify(m.content);
    const prev = out[out.length - 1];
    if (prev && prev.role === "user") {
      if (Array.isArray(prev.content)) prev.content.push({ type: "text", text });
      else prev.content = prev.content + "\n\n" + text;
    } else {
      out.push({ role: "user", content: text || "Continue." });
    }
  }
  return { system: systemParts.join("\n\n"), messages: out };
}

function toAnthropicTools(openaiTools) {
  if (!Array.isArray(openaiTools) || !openaiTools.length) return undefined;
  return openaiTools.map((t) => {
    const fn = t.function || t;
    const schema = fn.parameters && typeof fn.parameters === "object" ? fn.parameters : { type: "object", properties: {} };
    return {
      name: fn.name,
      description: fn.description || fn.name,
      input_schema: { type: "object", properties: schema.properties || {}, ...(Array.isArray(schema.required) ? { required: schema.required } : {}) },
    };
  });
}

export function startAnthropicProxy(port = 8097) {
  const apiKey = process.env.ANTHROPIC_API_KEY;
  if (!apiKey) throw new Error("ANTHROPIC_API_KEY not set");
  let reqCount = 0;
  let totalIn = 0;
  let totalOut = 0;

  const server = http.createServer(async (req, res) => {
    const cors = {
      "Access-Control-Allow-Origin": req.headers.origin || "*",
      "Access-Control-Allow-Headers": req.headers["access-control-request-headers"] || "authorization,content-type",
      "Access-Control-Allow-Methods": "POST,GET,OPTIONS",
    };
    if (req.method === "OPTIONS") { res.writeHead(204, cors).end(); return; }
    if (req.url.endsWith("/models")) {
      res.writeHead(200, { ...cors, "content-type": "application/json" });
      res.end(JSON.stringify({ object: "list", data: [{ id: "claude-haiku-4-5-20251001", object: "model" }] }));
      return;
    }
    let raw = "";
    for await (const c of req) raw += c;
    const body = JSON.parse(raw || "{}");
    const model = body.model || "claude-haiku-4-5-20251001";
    const { system, messages } = toAnthropicMessages(body.messages);
    const tools = toAnthropicTools(body.tools);
    const payload = {
      model,
      max_tokens: Math.min(Number(body.max_tokens || 2048), 4096),
      ...(system ? { system } : {}),
      messages,
      ...(tools ? { tools } : {}),
    };
    reqCount++;

    let data = null;
    let status = 500;
    for (let attempt = 0; attempt < 5; attempt++) {
      const up = await fetch(UPSTREAM, {
        method: "POST",
        headers: {
          "x-api-key": apiKey,
          "anthropic-version": "2023-06-01",
          "content-type": "application/json",
        },
        body: JSON.stringify(payload),
      });
      status = up.status;
      data = await up.json().catch(() => ({}));
      if (status === 429 || status === 529) {
        await sleep(3000 * (attempt + 1));
        continue;
      }
      break;
    }

    if (status !== 200) {
      res.writeHead(status, { ...cors, "content-type": "application/json" });
      res.end(JSON.stringify({ error: { message: data?.error?.message || ("Anthropic HTTP " + status) } }));
      return;
    }

    totalIn += data.usage?.input_tokens || 0;
    totalOut += data.usage?.output_tokens || 0;

    const textParts = [];
    const toolCalls = [];
    for (const blk of data.content || []) {
      if (blk.type === "text") textParts.push(blk.text);
      else if (blk.type === "tool_use") {
        toolCalls.push({
          index: toolCalls.length,
          id: blk.id,
          type: "function",
          function: { name: blk.name, arguments: JSON.stringify(blk.input || {}) },
        });
      }
    }
    const text = textParts.join("");
    const finish = toolCalls.length ? "tool_calls" : "stop";

    if (!body.stream) {
      res.writeHead(200, { ...cors, "content-type": "application/json" });
      res.end(JSON.stringify({
        id: data.id || "chatcmpl-" + reqCount,
        object: "chat.completion",
        model,
        choices: [{
          index: 0,
          message: { role: "assistant", content: text || null, ...(toolCalls.length ? { tool_calls: toolCalls } : {}) },
          finish_reason: finish,
        }],
        usage: { prompt_tokens: data.usage?.input_tokens || 0, completion_tokens: data.usage?.output_tokens || 0 },
      }));
      return;
    }

    const base = { id: data.id || "chatcmpl-" + reqCount, object: "chat.completion.chunk", model };
    res.writeHead(200, { ...cors, "content-type": "text/event-stream", "cache-control": "no-cache" });
    if (text) {
      res.write("data: " + JSON.stringify({ ...base, choices: [{ index: 0, delta: { role: "assistant", content: text }, finish_reason: null }] }) + "\n\n");
    }
    if (toolCalls.length) {
      res.write("data: " + JSON.stringify({ ...base, choices: [{ index: 0, delta: { role: "assistant", tool_calls: toolCalls }, finish_reason: null }] }) + "\n\n");
    }
    res.write("data: " + JSON.stringify({ ...base, choices: [{ index: 0, delta: {}, finish_reason: finish }] }) + "\n\n");
    res.end("data: [DONE]\n\n");
  });

  return new Promise((resolve) => server.listen(port, "127.0.0.1", () => resolve({ server, stats: () => ({ reqCount, totalIn, totalOut }) })));
}
