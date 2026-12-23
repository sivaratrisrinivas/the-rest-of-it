#!/usr/bin/env node
// Serve the sites locally, each on its own origin:
//   main        http://localhost:8080
//   desk-paris  http://127.0.0.1:8081
// Sends Access-Control-Allow-Origin: * on the public agent files and piece.json.
// Never sends X-Frame-Options or frame-ancestors, so bridge/ can load in a hidden frame.
// Usage: node scripts/serve.mjs [--only main|desk-paris]
import http from "node:http";
import { readFile, stat } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
export const SITES = [
  { name: "main", dir: "sites/main", host: "localhost", port: 8080 },
  { name: "desk-paris", dir: "sites/desk-paris", host: "127.0.0.1", port: 8081 },
];

const TYPES = {
  ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".mjs": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8", ".json": "application/json; charset=utf-8", ".jpg": "image/jpeg", ".png": "image/png",
  ".svg": "image/svg+xml", ".txt": "text/plain; charset=utf-8", ".hocon": "text/plain; charset=utf-8", ".woff2": "font/woff2",
};

function isPublicAgentFile(p) {
  return p === "/agent-manifest.json" || p === "/links.json" || p === "/agent-mcp.json" || p === "/piece.json"
    || p.endsWith(".network.json") || p.startsWith("/.well-known/");
}

export function serveSite(site) {
  const base = path.join(ROOT, site.dir);
  const server = http.createServer(async (req, res) => {
    let urlPath;
    try { urlPath = decodeURIComponent(new URL(req.url, "http://x").pathname); } catch { res.writeHead(400).end(); return; }
    if (urlPath.endsWith("/")) urlPath += "index.html";
    const file = path.normalize(path.join(base, urlPath));
    if (!file.startsWith(base + path.sep)) { res.writeHead(403).end(); return; }
    try {
      const st = await stat(file);
      if (!st.isFile()) throw new Error("not a file");
      const body = await readFile(file);
      const headers = { "Content-Type": TYPES[path.extname(file)] || "application/octet-stream", "Cache-Control": "no-store" };
      if (isPublicAgentFile(urlPath)) headers["Access-Control-Allow-Origin"] = "*";
      if (urlPath === "/runtime/sandbox-worker.js") headers["Content-Security-Policy"] = "default-src 'none'; script-src blob:; connect-src 'none'; worker-src 'none'";
      res.writeHead(200, headers).end(req.method === "HEAD" ? undefined : body);
    } catch {
      res.writeHead(404, { "Content-Type": "text/plain" }).end("Not found");
    }
  });
  return new Promise((resolve, reject) => {
    server.on("error", reject);
    server.listen(site.port, site.host, () => resolve(server));
  });
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const only = process.argv.includes("--only") ? process.argv[process.argv.indexOf("--only") + 1] : null;
  for (const site of SITES.filter((s) => !only || s.name === only)) {
    await serveSite(site);
    console.log(site.name + ": http://" + site.host + ":" + site.port + "/");
  }
}
