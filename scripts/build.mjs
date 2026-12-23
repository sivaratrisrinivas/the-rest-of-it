#!/usr/bin/env node
// Build all sites: copy the unchanged runtime and self-hosted fonts, build each desk from
// desk-template/ and its data file, fill the main site from sites/main-src/, then build
// every network with the starter kit's build_network.mjs.
//
//   node scripts/build.mjs                 same as --mode=local
//   node scripts/build.mjs --mode=local    desks on http://127.0.0.1:8081..8084
//   node scripts/build.mjs --mode=prod     desks on their live https addresses
//
// The last mode built is written to .build-mode (ignored by git).
import { cp, mkdir, readFile, writeFile, rm } from "node:fs/promises";
import { spawnSync } from "node:child_process";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const STARTER = process.env.STARTER_DIR || "/workspace/hackathons/open-agentic-web/starter";
const SKILL = path.join(STARTER, "skills/agentify-website");
const DESKS = ["paris", "new-haven", "washington", "rotterdam"];

export const ORIGINS = {
  local: {
    paris: "http://127.0.0.1:8081",
    new_haven: "http://127.0.0.1:8082",
    washington: "http://127.0.0.1:8083",
    rotterdam: "http://127.0.0.1:8084",
  },
  prod: {
    paris: "https://rest-of-it-paris.pages.dev",
    new_haven: "https://rest-of-it-new-haven.pages.dev",
    washington: "https://rest-of-it-washington.pages.dev",
    rotterdam: "https://rest-of-it-rotterdam.pages.dev",
  },
};

const arg = process.argv.find((a) => a.startsWith("--mode"));
const mode = arg ? (arg.includes("=") ? arg.split("=")[1] : process.argv[process.argv.indexOf(arg) + 1]) : "local";
if (!ORIGINS[mode]) {
  console.error("Unknown mode: " + mode + ". Use --mode=local or --mode=prod.");
  process.exit(2);
}

const fill = (text, vars) => text.replace(/\{\{([A-Z_]+)\}\}/g, (m, k) => (k in vars ? vars[k] : m));

async function copyRuntime(siteDir) {
  const dest = path.join(siteDir, "runtime");
  await rm(dest, { recursive: true, force: true });
  await cp(path.join(SKILL, "runtime"), dest, { recursive: true });
}

async function copyFonts(siteDir) {
  const dest = path.join(siteDir, "fonts");
  await rm(dest, { recursive: true, force: true });
  await cp(path.join(ROOT, "assets/fonts"), dest, { recursive: true });
}

function buildNetwork(siteDir, network) {
  const r = spawnSync("node", [path.join(SKILL, "scripts/build_network.mjs"), path.join(siteDir, network + ".hocon"), "--manifest", path.join(siteDir, "agent-manifest.json")], { encoding: "utf8" });
  process.stdout.write(r.stdout + r.stderr);
  if (r.status !== 0) throw new Error("build_network failed for " + siteDir);
}

// Cloudflare Pages _headers rules.
// - Strict CSP on pages; starter runtime injects <style> and inline dialog styles, so
//   style-src allows 'unsafe-inline', while script-src is strictly 'self'.
// - /runtime/sandbox-worker.js detaches the page CSP (! Content-Security-Policy) and
//   serves the exact worker isolation policy required by the starter kit.
// - NEVER send X-Frame-Options or frame-ancestors on /bridge/* so cross-origin framing works.
const LLM_PROVIDERS = "https://api.otari.ai https://eu.api.otari.ai https://openrouter.ai https://api.openai.com https://api.anthropic.com https://generativelanguage.googleapis.com https://api.groq.com";
const PROD_DESK_ORIGINS = Object.values(ORIGINS.prod).join(" ");

const PUBLIC_CORS = [
  "/agent-manifest.json",
  "/*.network.json",
  "/links.json",
  "/agent-mcp.json",
  "/.well-known/*",
].map((p) => p + "\n  Access-Control-Allow-Origin: *\n").join("");

const WORKER_RULE =
  "/runtime/sandbox-worker.js\n" +
  "  ! Content-Security-Policy\n" +
  "  Content-Security-Policy: default-src 'none'; script-src blob:; connect-src 'none'; worker-src 'none'\n";

const MAIN_CSP =
  "default-src 'self'; " +
  "script-src 'self'; " +
  "style-src 'self' 'unsafe-inline'; " +
  "font-src 'self'; " +
  "img-src 'self' " + PROD_DESK_ORIGINS + "; " +
  "connect-src 'self' " + LLM_PROVIDERS + " " + PROD_DESK_ORIGINS + "; " +
  "frame-src " + PROD_DESK_ORIGINS + "; " +
  "worker-src 'self' blob:; " +
  "object-src 'none'; " +
  "base-uri 'self'";

const DESK_CSP =
  "default-src 'self'; " +
  "script-src 'self'; " +
  "style-src 'self' 'unsafe-inline'; " +
  "font-src 'self'; " +
  "img-src 'self'; " +
  "connect-src 'self' " + LLM_PROVIDERS + "; " +
  "worker-src 'self' blob:; " +
  "object-src 'none'; " +
  "base-uri 'self'";

const MAIN_HEADERS =
  "/*\n" +
  "  X-Content-Type-Options: nosniff\n" +
  "  Referrer-Policy: no-referrer\n" +
  "  Content-Security-Policy: " + MAIN_CSP + "\n" +
  WORKER_RULE +
  PUBLIC_CORS;

const DESK_HEADERS =
  "/*\n" +
  "  X-Content-Type-Options: nosniff\n" +
  "  Referrer-Policy: no-referrer\n" +
  "  Content-Security-Policy: " + DESK_CSP + "\n" +
  WORKER_RULE +
  PUBLIC_CORS +
  "/piece.json\n  Access-Control-Allow-Origin: *\n";

async function buildDesk(name) {
  const data = JSON.parse(await readFile(path.join(ROOT, "desk-template/data", name + ".json"), "utf8"));
  const out = path.join(ROOT, "sites/desk-" + name);
  await mkdir(out, { recursive: true });
  const vars = {
    CITY: data.city,
    NETWORK: data.network,
    FRONT: data.network + "_assistant",
    TITLE: data.piece.title,
    MUSEUM: data.museum,
    NUMBER: data.piece.museum_number,
    MUSEUM_PAGE: data.museum_page,
  };
  const tpl = path.join(ROOT, "desk-template");
  for (const f of ["index.html", "styles.css", "assistant.css", "desk.js", "site.js", "site-actions.js", "agent-manifest.json", "links.json", "favicon.svg"]) {
    await writeFile(path.join(out, f), fill(await readFile(path.join(tpl, f), "utf8"), vars));
  }
  await writeFile(path.join(out, data.network + ".hocon"), fill(await readFile(path.join(tpl, "desk.hocon"), "utf8"), vars));
  await mkdir(path.join(out, "bridge"), { recursive: true });
  await cp(path.join(tpl, "bridge/bridge-actions.js"), path.join(out, "bridge/bridge-actions.js"));
  const piece = { ...data };
  delete piece.image_file; delete piece.local; delete piece.network; delete piece.city; delete piece.museum;
  await writeFile(path.join(out, "piece.json"), JSON.stringify(piece, null, 2) + "\n");
  await mkdir(path.join(out, "img"), { recursive: true });
  await cp(path.join(ROOT, data.image_file), path.join(out, "img/piece.jpg"));
  await writeFile(path.join(out, "_headers"), DESK_HEADERS);
  await copyFonts(out);
  await copyRuntime(out);
  buildNetwork(out, data.network);
}

async function buildMain() {
  const out = path.join(ROOT, "sites/main");
  const src = path.join(ROOT, "sites/main-src");
  await mkdir(out, { recursive: true });
  const o = ORIGINS[mode];
  const vars = {
    PARIS_ORIGIN: o.paris,
    NEW_HAVEN_ORIGIN: o.new_haven,
    WASHINGTON_ORIGIN: o.washington,
    ROTTERDAM_ORIGIN: o.rotterdam,
  };
  for (const f of ["index.html", "styles.css", "assistant.css", "app.js", "site.js", "site-actions.js", "picture.js", "config.js", "rest_of_it.hocon", "agent-manifest.json", "links.json", "favicon.svg"]) {
    await writeFile(path.join(out, f), fill(await readFile(path.join(src, f), "utf8"), vars));
  }
  await mkdir(path.join(out, "img"), { recursive: true });
  await cp(path.join(ROOT, "assets/washington_piece.jpg"), path.join(out, "img/washington.jpg"));
  await writeFile(path.join(out, "_headers"), MAIN_HEADERS);
  await copyFonts(out);
  await copyRuntime(out);
  buildNetwork(out, "rest_of_it");
}

for (const d of DESKS) await buildDesk(d);
await buildMain();
await writeFile(path.join(ROOT, ".build-mode"), mode + "\n");
console.log("Built (" + mode + "): " + DESKS.map((d) => "sites/desk-" + d).join(", ") + ", sites/main.");
