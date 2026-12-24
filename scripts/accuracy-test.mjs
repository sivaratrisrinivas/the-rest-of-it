#!/usr/bin/env node
// Section 12 20-run accuracy test harness for The Rest of It.
// Supports Otari (OTARI_API_KEY -> live site) or Groq BYOK (GROQ_API_KEY -> local serve.mjs
// + transparent 429-retry pacing proxy, model qwen/qwen3.8-27b).
//
// Usage:
//   OTARI_API_KEY=<key> node scripts/accuracy-test.mjs
//   GROQ_API_KEY=<key> node scripts/accuracy-test.mjs --start=1 --end=10
//   GROQ_API_KEY=<key> node scripts/accuracy-test.mjs --start=11 --end=20
//
// Never hardcode or log any key. Saves real numbers (including bad runs) to:
//   docs/test-results/accuracy-20-runs.json
//   docs/test-results/accuracy-20-runs.md
import { readFile, writeFile } from "node:fs/promises";
import { spawnSync } from "node:child_process";
import { createRequire } from "node:module";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { SITES, serveSite } from "./serve.mjs";
import { startGroqPaceProxy } from "../tests/groq_pace_proxy.mjs";
import { startAnthropicProxy } from "../tests/anthropic_proxy.mjs";

const useAnthropic = process.env.USE_ANTHROPIC === "1";
const useGroq = !useAnthropic && (process.env.USE_GROQ === "1" || (!process.env.OTARI_API_KEY && !!process.env.GROQ_API_KEY));
const API_KEY = useAnthropic ? "local-anthropic-proxy" : (process.env.TEST_API_KEY || (useGroq ? process.env.GROQ_API_KEY : process.env.OTARI_API_KEY));
if (!API_KEY) {
  console.error("Set OTARI_API_KEY or GROQ_API_KEY in the environment before running.");
  process.exit(2);
}

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const require = createRequire(import.meta.url);
const PW_PATH = process.env.PW_CORE || "/var/tmp/sand-playwright-runtime/496fd83a79c176c2bd4ec594fb42a6f1/node_modules/playwright-core";
const { chromium } = require(PW_PATH);

const argVal = (name, def) => {
  const a = process.argv.find((x) => x.startsWith("--" + name + "="));
  return a ? Number(a.split("=")[1]) : def;
};
const START_RUN = argVal("start", 1);
const END_RUN = argVal("end", 20);

const MODEL = process.env.TEST_MODEL || (useAnthropic ? "claude-haiku-4-5-20251001" : (useGroq ? "qwen/qwen3.8-27b" : "alibaba/qwen3.8-flash"));
const PROVIDER_LABEL = useAnthropic ? "Anthropic (" + MODEL + ", via local OpenAI->Anthropic adapter proxy)" : (useGroq ? "Groq (" + MODEL + ", via local 429-retry pacing proxy)" : "Otari (" + MODEL + ")");
const MAIN_URL = process.env.MAIN_URL || ((useAnthropic || useGroq) ? "http://localhost:8080/" : "https://the-rest-of-it.pages.dev/");

const WORDINGS = [
  "Ask the other museums about this painting.",
  "Find the rest of this dismantled Bosch triptych from the other museum desks.",
  "Please contact Paris, New Haven, and Rotterdam and put the painting back together.",
  "What do the other museums say about the rest of this painting? Place the pieces they support.",
  "Check the other museum desks for the missing parts of Death and the Miser and assemble what they agree on.",
];
const EXPECTED_PLACED = ["new_haven", "paris", "rotterdam"];
const RUNS_PER_WORDING = 4; // 5 x 4 = 20 runs

const jsonPath = path.join(ROOT, "docs/test-results/accuracy-20-runs.json");
const mdPath = path.join(ROOT, "docs/test-results/accuracy-20-runs.md");

let existingResults = [];
if (START_RUN > 1) {
  try {
    const prev = JSON.parse(await readFile(jsonPath, "utf8"));
    existingResults = Array.isArray(prev.results) ? prev.results.filter((r) => r.run < START_RUN || r.run > END_RUN) : [];
  } catch {}
}

let servers = [];
let proxy = null;
let routerUrl = process.env.TEST_ROUTER_URL || (useGroq ? "https://api.groq.com/openai/v1" : "https://api.otari.ai/api/v1");

if (useAnthropic || useGroq) {
  const b = spawnSync("node", [path.join(ROOT, "scripts/build.mjs"), "--mode=local"], { encoding: "utf8" });
  if (b.status !== 0) throw new Error("local build failed: " + b.stderr);
  for (const s of SITES) servers.push(await serveSite(s));
  if (useAnthropic) { proxy = await startAnthropicProxy(8097); routerUrl = "http://127.0.0.1:8097/v1"; }
  else { proxy = await startGroqPaceProxy(8096); routerUrl = "http://127.0.0.1:8096/v1"; }
}

const browser = await chromium.launch({ executablePath: "/usr/bin/google-chrome", headless: true, args: ["--no-sandbox"] });
const newResults = [];

try {
  const COOLDOWN_MS = Number(process.env.COOLDOWN_MS || 0);
  for (let runNo = START_RUN; runNo <= END_RUN; runNo++) {
    if (runNo > START_RUN && COOLDOWN_MS > 0) await new Promise((r) => setTimeout(r, COOLDOWN_MS));
    const w = Math.floor((runNo - 1) / RUNS_PER_WORDING);
    const prompt = WORDINGS[w];
    const ctx = await browser.newContext({ viewport: { width: 1360, height: 960 } });
    const page = await ctx.newPage();
    const started = Date.now();
    let error = null;
    let placed = [];
    let refusals = [];
    let reply = "";
    let consentCount = 0;

    try {
      await page.goto(MAIN_URL, { waitUntil: "networkidle" });
      const panel = page.locator("details.assistant-settings");
      if (!(await panel.evaluate((d) => d.open))) await panel.locator(":scope > summary").click();
      await page.locator("#ns-key").fill(API_KEY);
      if (useAnthropic || useGroq || process.env.TEST_ROUTER_URL) {
        const adv = page.locator("details.ns-settings-advanced");
        if (await adv.count()) await adv.evaluate((d) => { d.open = true; });
        await page.locator("#ns-router").fill(routerUrl);
        await page.locator("#ns-model").fill(MODEL);
      }
      await page.locator("#ns-apply").click();
      await page.waitForFunction(() => !document.querySelector("#ns-input")?.disabled, { timeout: 15000 });
      await page.waitForTimeout(400);

      const initBotCount = await page.locator("#ns-msgs .ns-msg.bot:not(.ns-consent):not(.ns-turn-status)").count();
      await page.locator("#ns-input").fill(prompt);
      await page.locator("#ns-send").click();

      const deadline = Date.now() + 135000;
      while (Date.now() < deadline) {
        const allow = page.locator('#ns-msgs .ns-consent button[data-d="allow"]').first();
        if (await allow.isVisible().catch(() => false)) {
          await allow.click();
          consentCount++;
          await page.waitForTimeout(300);
          continue;
        }
        const hasTurnStatus = await page.locator("#ns-msgs .ns-turn-status").isVisible().catch(() => false);
        const botMsgs = await page.$$eval("#ns-msgs .ns-msg.bot:not(.ns-consent):not(.ns-turn-status)", (els) => els.map((e) => e.textContent.trim()));
        const last = botMsgs[botMsgs.length - 1] || "";
        if (!hasTurnStatus && botMsgs.length > initBotCount && last.length > 0 && !last.startsWith('Press "Ask the other museums"')) {
          await page.waitForTimeout(800);
          reply = last;
          break;
        }
        await page.waitForTimeout(400);
      }

      const pic = await page.evaluate(() => window.restOfIt.getPicture());
      placed = Object.keys(pic.placed).sort();
      refusals = await page.$$eval("#refusals li", (els) => els.map((e) => e.textContent.trim()));
      if (!reply) {
        const botMsgs = await page.$$eval("#ns-msgs .ns-msg.bot:not(.ns-consent):not(.ns-turn-status)", (els) => els.map((e) => e.textContent.trim()));
        reply = botMsgs[botMsgs.length - 1] || "";
      }
    } catch (e) {
      error = String(e.message || e);
    } finally {
      await ctx.close();
    }

    const wrongPieces = placed.filter((id) => !EXPECTED_PLACED.includes(id));
    const allCorrect = JSON.stringify(placed) === JSON.stringify(EXPECTED_PLACED) && wrongPieces.length === 0;
    const timedOut90s = /did not finish within the 90 seconds/i.test(reply);
    const record = {
      run: runNo,
      model: MODEL,
      wording_index: w + 1,
      prompt,
      ms: Date.now() - started,
      consent_cards: consentCount,
      placed,
      all_correct: allCorrect,
      wrong_pieces: wrongPieces,
      timed_out_90s: timedOut90s,
      refusals,
      reply,
      error,
    };
    newResults.push(record);
    console.log(`Run ${runNo}/20 (w${w + 1}): cards=${consentCount} placed=[${placed.join(",")}] wrong=${wrongPieces.length} ok=${allCorrect} t90=${timedOut90s} (${Math.round(record.ms / 1000)}s)${error ? " err=" + error : ""}`);
  }
} finally {
  await browser.close();
  if (proxy) { console.log("Proxy stats:", proxy.stats()); proxy.server.close(); }
  for (const s of servers) await new Promise((r) => s.close(r));
}

const results = [...existingResults, ...newResults].sort((a, b) => a.run - b.run);
const fullCorrect = results.filter((r) => r.all_correct).length;
const anyWrong = results.filter((r) => r.wrong_pieces.length > 0).length;
const timedOutCount = results.filter((r) => r.timed_out_90s).length;

const summary = {
  ran_at: new Date().toISOString(),
  provider: PROVIDER_LABEL,
  site_default: "Otari (alibaba/qwen3.8-flash)",
  target: MAIN_URL,
  total_runs: results.length,
  full_correct_runs: fullCorrect,
  wrong_piece_runs: anyWrong,
  timed_out_90s_runs: timedOutCount,
  results,
};

await writeFile(jsonPath, JSON.stringify(summary, null, 2) + "\n");
const md = [
  "# 20-Run Accuracy Test Results",
  "",
  "- Ran at: " + summary.ran_at,
  "- Provider / Model (BYOK test): " + summary.provider,
  "- Deployed site default: " + summary.site_default,
  "- Total runs recorded: " + summary.total_runs,
  "- Runs placing all 3 pieces correctly (`paris`, `new_haven`, `rotterdam`): **" + fullCorrect + " / " + summary.total_runs + "**",
  "- Runs placing a wrong piece: **" + anyWrong + "** (Section 12 target: 0)",
  "- Runs hitting the 90s turn timer (due to Groq 8k TPM pacing): " + timedOutCount,
  "",
  "| Run | Wording | Consent cards | Placed | Wrong pieces | All correct | 90s timeout | Refusals | Time |",
  "|---|---|---|---|---|---|---|---|---|",
  ...results.map((r) => `| ${r.run} | #${r.wording_index} | ${r.consent_cards} | ${r.placed.join(", ") || "none"} | ${r.wrong_pieces.length} | ${r.all_correct ? "YES" : "NO"} | ${r.timed_out_90s ? "yes" : "no"} | ${r.refusals.length} | ${Math.round(r.ms / 1000)}s |`),
].join("\n") + "\n";
await writeFile(mdPath, md);
console.log("Saved " + results.length + " runs to accuracy-20-runs.json and .md");
