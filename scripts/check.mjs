#!/usr/bin/env node
// Build-check every network, then run check_partner and the Stage 1 conformance check on
// the running local servers (start them first with: node scripts/serve.mjs).
import { spawnSync } from "node:child_process";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const STARTER = process.env.STARTER_DIR || "/workspace/hackathons/open-agentic-web/starter";
const SKILL = path.join(STARTER, "skills/agentify-website");
let failed = false;

function run(label, args, cwd = ROOT) {
  const r = spawnSync("node", args, { cwd, encoding: "utf8", timeout: 900000 });
  const out = (r.stdout || "") + (r.stderr || "");
  console.log("\n===== " + label + " (exit " + r.status + ")\n" + out.trim().split("\n").slice(-25).join("\n"));
  if (r.status !== 0) failed = true;
  return out;
}

run("build --check desk-paris", [path.join(SKILL, "scripts/build_network.mjs"), "sites/desk-paris/desk_paris.hocon", "--manifest", "sites/desk-paris/agent-manifest.json", "--check"]);
run("build --check main", [path.join(SKILL, "scripts/build_network.mjs"), "sites/main/rest_of_it.hocon", "--manifest", "sites/main/agent-manifest.json", "--check"]);
run("check_partner desk-paris from main", [path.join(SKILL, "scripts/check_partner.mjs"), "http://127.0.0.1:8081/desk_paris", "--origin", "http://localhost:8080"]);
run("conformance main", [path.join(STARTER, "conformance/check_site.mjs"), "http://localhost:8080/", "--local-site"]);
run("conformance desk-paris", [path.join(STARTER, "conformance/check_site.mjs"), "http://127.0.0.1:8081/", "--local-site"]);
process.exit(failed ? 1 : 0);
