#!/usr/bin/env node
// Local static server for the main site and all four desks, each on its own origin.
// Adds CORS * on the public agent files and piece.json, and sets no X-Frame-Options.
import http from "node:http";
import { readFile, stat } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
export const SITES = [
  { name: "main", dir: "sites/main", host: "localhost", port: 8080 },
  { name: "desk-paris", dir: "sites/desk-paris", host: "127.0.0.1", port: 8081 },
  { name: "desk-new-haven", dir: "sites/desk-new-haven", host: "127.0.0.1", port: 8082 },
  { name: "desk-washington", dir: "sites/desk-washington", host: "127.0.0.1", port: 8083 },
  { name: "desk-rotterdam", dir: "sites/desk-rotterdam", host: "127.0.0.1", port: 8084 },
];

const TYPES = {
  ".html": "text/html; charset=utf-8",
  ".js": "application/javascript; charset=utf-8",
  ".mjs": "application/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".png": "image/png",
  ".svg": "image/svg+xml",
  ".woff2": "font/woff2",
  ".txt": "text/plain; charset=utf-8",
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
      const headers = {
        "Content-Type": TYPES[path.extname(file)] || "application/octet-stream",
        "Cache-Control": "no-store",
        "X-Content-Type-Options": "nosniff",
        "Referrer-Policy": "no-referrer",
      };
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
