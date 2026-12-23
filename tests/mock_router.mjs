// A local mock OpenAI-compatible router (streaming chat completions).
// It stands in for the model only. The runtime, consent card and bridge are the real ones.
// Every request is logged so tests can see which tools each agent was offered and what came back.
import http from "node:http";

export function startMockRouter(port, decide) {
  const log = [];
  const server = http.createServer(async (req, res) => {
    const cors = {
      "Access-Control-Allow-Origin": req.headers.origin || "*",
      "Access-Control-Allow-Headers": req.headers["access-control-request-headers"] || "authorization,content-type",
      "Access-Control-Allow-Methods": "POST,GET,OPTIONS",
      Vary: "Origin",
    };
    if (req.method === "OPTIONS") { res.writeHead(204, cors).end(); return; }
    if (!req.url.endsWith("/chat/completions")) { res.writeHead(404, cors).end("{}"); return; }
    let raw = "";
    for await (const chunk of req) raw += chunk;
    const body = JSON.parse(raw || "{}");
    const entry = { url: req.url, auth: !!req.headers.authorization, tools: (body.tools || []).map((t) => t.function?.name), messages: body.messages || [] };
    log.push(entry);
    const reply = decide(entry, log.length) || { text: "Done." };
    entry.reply = reply;
    const base = { id: "mock-" + log.length, object: "chat.completion.chunk", model: body.model || "mock-model" };
    let chunks;
    if (reply.tool) {
      chunks = [
        { ...base, choices: [{ index: 0, delta: { role: "assistant", tool_calls: [{ index: 0, id: "call_" + log.length, type: "function", function: { name: reply.tool, arguments: "" } }] }, finish_reason: null }] },
        { ...base, choices: [{ index: 0, delta: { tool_calls: [{ index: 0, function: { arguments: JSON.stringify(reply.arguments || {}) } }] }, finish_reason: null }] },
        { ...base, choices: [{ index: 0, delta: {}, finish_reason: "tool_calls" }] },
      ];
    } else {
      chunks = [
        { ...base, choices: [{ index: 0, delta: { role: "assistant", content: reply.text }, finish_reason: null }] },
        { ...base, choices: [{ index: 0, delta: {}, finish_reason: "stop" }] },
      ];
    }
    res.writeHead(200, { ...cors, "Content-Type": "text/event-stream", "Cache-Control": "no-cache" });
    for (const c of chunks) res.write("data: " + JSON.stringify(c) + "\n\n");
    res.end("data: [DONE]\n\n");
  });
  return new Promise((resolve) => server.listen(port, "127.0.0.1", () => resolve({ server, log })));
}

export function systemText(entry) {
  return entry.messages.filter((m) => m.role === "system" || m.role === "developer").map((m) => (typeof m.content === "string" ? m.content : JSON.stringify(m.content))).join("\n");
}

export function toolResults(entry) {
  return entry.messages.filter((m) => m.role === "tool").map((m) => (typeof m.content === "string" ? m.content : JSON.stringify(m.content)));
}
