// Transparent local pacing proxy for Groq's 8,000 TPM free-tier limit.
// Forwards requests unmodified to https://api.groq.com/openai/v1 and retries HTTP 429
// after Retry-After so multi-turn agent tool loops complete cleanly against the real model.
import http from "node:http";

const UPSTREAM = "https://api.groq.com/openai/v1";
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

export function startGroqPaceProxy(port = 8095) {
  let reqCount = 0;
  let retries429 = 0;
  const server = http.createServer(async (req, res) => {
    const cors = {
      "Access-Control-Allow-Origin": req.headers.origin || "*",
      "Access-Control-Allow-Headers": req.headers["access-control-request-headers"] || "authorization,content-type",
      "Access-Control-Allow-Methods": "POST,GET,OPTIONS",
    };
    if (req.method === "OPTIONS") { res.writeHead(204, cors).end(); return; }
    const chunks = [];
    for await (const c of req) chunks.push(c);
    const body = Buffer.concat(chunks);
    const urlPath = req.url.replace(/^\/v1/, "");
    const target = UPSTREAM + urlPath;
    reqCount++;

    for (let attempt = 0; attempt < 8; attempt++) {
      const headers = { "content-type": req.headers["content-type"] || "application/json" };
      if (req.headers.authorization) headers.authorization = req.headers.authorization;
      const up = await fetch(target, {
        method: req.method,
        headers,
        body: req.method === "GET" || req.method === "HEAD" ? undefined : body,
      });
      if (up.status === 429) {
        retries429++;
        const ra = Number(up.headers.get("retry-after") || "8");
        const waitMs = Math.min(Math.max((isNaN(ra) ? 8 : ra) * 1000 + 1200, 3000), 30000);
        await sleep(waitMs);
        continue;
      }
      const outHeaders = { ...cors, "content-type": up.headers.get("content-type") || "application/json" };
      res.writeHead(up.status, outHeaders);
      const buf = Buffer.from(await up.arrayBuffer());
      res.end(buf);
      return;
    }
    res.writeHead(429, { ...cors, "content-type": "application/json" }).end(JSON.stringify({ error: { message: "Groq 429 after retries" } }));
  });
  return new Promise((resolve) => server.listen(port, "127.0.0.1", () => resolve({ server, stats: () => ({ reqCount, retries429 }) })));
}
