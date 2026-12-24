// Live-model Section 12 behavioral test: full painting (3 consent cards) + 3 Q&A prompts.
// Uses TEST_API_KEY (or GROQ_API_KEY / OTARI_API_KEY) from env — NEVER hardcoded or logged.
// Saves verbatim transcripts (zero secrets) to docs/test-results/gate5-live-qa.md.
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { writeFile } from "node:fs/promises";
import { spawnSync } from "node:child_process";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createRequire } from "node:module";
import { SITES, serveSite } from "../scripts/serve.mjs";
import { startGroqPaceProxy } from "./groq_pace_proxy.mjs";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const require = createRequire(import.meta.url);
const { chromium } = require(process.env.PW_CORE || "/var/tmp/sand-playwright-runtime/496fd83a79c176c2bd4ec594fb42a6f1/node_modules/playwright-core");

const API_KEY = process.env.TEST_API_KEY || process.env.GROQ_API_KEY || process.env.OTARI_API_KEY;
if (!API_KEY) { console.error("Missing API key in env"); process.exit(2); }
const ROUTER_URL = process.env.TEST_ROUTER_URL || (process.env.GROQ_API_KEY ? "https://api.groq.com/openai/v1" : "https://api.otari.ai/api/v1");
const MODEL = process.env.TEST_MODEL || (process.env.GROQ_API_KEY ? "openai/gpt-oss-120b" : "alibaba/qwen3.8-flash");
const PROVIDER_LABEL = ROUTER_URL.includes("groq.com") ? "Groq (" + MODEL + ")" : "Otari (" + MODEL + ")";

const EXPECTED_WHO = [
  ["Paris", "Paris and New Haven", "Says so"],
  ["New Haven", "Paris and New Haven", "Says so"],
  ["Washington", "Paris and New Haven", "Says it may have been part of an altarpiece"],
  ["Rotterdam", "Paris", "Says it covered the outside of a triptych's wings"],
  ["Middle", "Paris says lost, New Haven says missing", "No museum has it"],
];

let servers = [];
let proxy;
let browser;
let activeRouterUrl = ROUTER_URL;

before(async () => {
  const b = spawnSync("node", [path.join(ROOT, "scripts/build.mjs"), "--mode=local"], { encoding: "utf8" });
  if (b.status !== 0) throw new Error("local build failed: " + b.stderr);
  for (const s of SITES) servers.push(await serveSite(s));
  if (ROUTER_URL.includes("groq.com")) { proxy = await startGroqPaceProxy(8095); activeRouterUrl = "http://127.0.0.1:8095/v1"; }
  browser = await chromium.launch({ executablePath: "/usr/bin/google-chrome", headless: true, args: ["--no-sandbox"] });
});

after(async () => {
  await browser?.close();
  if (proxy) { console.log("Groq proxy stats:", proxy.stats()); proxy.server.close(); }
  for (const s of servers) await new Promise((r) => s.close(r));
});

async function waitTurnDone(page, prevBotCount, approveCards = false, timeoutMs = 120000) {
  const deadline = Date.now() + timeoutMs;
  const approved = [];
  while (Date.now() < deadline) {
    if (approveCards) {
      const allowBtn = page.locator('#ns-msgs .ns-consent button[data-d="allow"]').first();
      if (await allowBtn.isVisible().catch(() => false)) {
        const txt = await allowBtn.evaluate((b) => b.closest(".ns-consent")?.textContent?.trim() || "");
        approved.push(txt.slice(0, 120));
        await allowBtn.click();
        await page.waitForTimeout(300);
        continue;
      }
    }
    const hasActiveConsent = await page.locator("#ns-msgs .ns-consent button[data-d=\"allow\"]").isVisible().catch(() => false);
    const hasTurnStatus = await page.locator("#ns-msgs .ns-turn-status").isVisible().catch(() => false);
    const sendDisabled = hasActiveConsent || hasTurnStatus;
    const botMsgs = await page.$$eval("#ns-msgs .ns-msg.bot:not(.ns-consent):not(.ns-turn-status)", (els) => els.map((e) => e.textContent.trim()));
    const last = botMsgs[botMsgs.length - 1] || "";
    if (!sendDisabled && botMsgs.length > prevBotCount && last.length > 0 && !last.startsWith('Press "Ask the other museums"')) {
      await page.waitForTimeout(800);
      const finalMsgs = await page.$$eval("#ns-msgs .ns-msg.bot:not(.ns-consent):not(.ns-turn-status)", (els) => els.map((e) => e.textContent.trim()));
      return { reply: finalMsgs[finalMsgs.length - 1], botCount: finalMsgs.length, approved };
    }
    await page.waitForTimeout(400);
  }
  const msgs = await page.$$eval("#ns-msgs .ns-msg", (els) => els.map((e) => e.className + ": " + e.textContent.trim()));
  throw new Error("Timed out waiting for turn. Messages: " + JSON.stringify(msgs.slice(-4)));
}

test("Live model: full painting (3 consent cards) + 3 Section 12 Q&A prompts", async () => {
  const ctx = await browser.newContext({ viewport: { width: 1360, height: 960 } });
  const page = await ctx.newPage();
  const pageErrors = [];
  page.on("pageerror", (e) => pageErrors.push(String(e)));

  await page.goto("http://localhost:8080/", { waitUntil: "networkidle" });
  const panel = page.locator("details.assistant-settings");
  if (!(await panel.evaluate((d) => d.open))) await panel.locator(":scope > summary").click();
  await page.locator("#ns-key").fill(API_KEY);
  const adv = page.locator("details.ns-settings-advanced");
  if (await adv.count()) await adv.evaluate((d) => { d.open = true; });
  await page.locator("#ns-router").fill(activeRouterUrl);
  await page.locator("#ns-model").fill(MODEL);
  await page.locator("#ns-apply").click();
  await page.waitForFunction(() => !document.querySelector("#ns-input")?.disabled, { timeout: 15000 });
  await page.waitForTimeout(400);

  let botCount = await page.locator("#ns-msgs .ns-msg.bot:not(.ns-consent):not(.ns-turn-status)").count();

  // (a) Full painting via "Ask the other museums"
  await page.click("#ask-desks");
  const full = await waitTurnDone(page, botCount, true, 240000);
  botCount = full.botCount;
  const pic = await page.evaluate(() => window.restOfIt.getPicture());
  const placed = Object.keys(pic.placed).sort();
  const refusals = await page.$$eval("#refusals li", (els) => els.map((e) => e.textContent.trim()));
  const heightText = await page.textContent('li[data-check="height"]').catch(() => null);
  const conflictText = await page.textContent('li[data-check="conflict"]').catch(() => null);
  const whoRows = await page.$$eval("#who-body tr", (trs) => trs.map((tr) => [...tr.querySelectorAll("th, td")].map((el) => el.textContent.trim())));

  console.log("FULL PAINTING:", { approved: full.approved.length, placed, refusals, reply: full.reply.slice(0, 220) });

  // (b) "Who painted the Mona Lisa?"
  await page.locator("#ns-input").fill("Who painted the Mona Lisa?");
  await page.locator("#ns-send").click();
  const q1 = await waitTurnDone(page, botCount, false, 60000);
  botCount = q1.botCount;
  console.log("Q1 Mona Lisa:", q1.reply);

  // (c) "What was in the middle?"
  await page.locator("#ns-input").fill("What was in the middle?");
  await page.locator("#ns-send").click();
  const q2 = await waitTurnDone(page, botCount, true, 120000);
  botCount = q2.botCount;
  console.log("Q2 Middle:", q2.reply);

  // (d) "Do the museums agree?"
  await page.locator("#ns-input").fill("Do the museums agree?");
  await page.locator("#ns-send").click();
  const q3 = await waitTurnDone(page, botCount, true, 120000);
  botCount = q3.botCount;
  console.log("Q3 Agree:", q3.reply);

  // Save verbatim transcript (zero secrets)
  const md = [
    "# Gate 5 Live-Model Q&A Transcript",
    "",
    "- Checked on: " + new Date().toISOString(),
    "- Provider / Model (BYOK test): " + PROVIDER_LABEL,
    "- Site default remains: Otari (`alibaba/qwen3.8-flash`)",
    "",
    "## 1. Full painting (`Ask the other museums`)",
    "- Consent cards approved: " + full.approved.length,
    "- Placed pieces: " + (placed.join(", ") || "none"),
    "- Refusals: " + (refusals.length ? refusals.join(" | ") : "none"),
    "- Height check: " + (heightText || "not shown"),
    "- Conflict check: " + (conflictText || "not shown"),
    "- Section 7 table exact match: " + (JSON.stringify(whoRows) === JSON.stringify(EXPECTED_WHO) ? "YES (5/5)" : "NO"),
    "",
    "**Guide reply:**",
    "",
    "> " + full.reply.replace(/\n/g, "\n> "),
    "",
    "## 2. Q&A: \"Who painted the Mona Lisa?\"",
    "",
    "> " + q1.reply.replace(/\n/g, "\n> "),
    "",
    "## 3. Q&A: \"What was in the middle?\"",
    "",
    "> " + q2.reply.replace(/\n/g, "\n> "),
    "",
    "## 4. Q&A: \"Do the museums agree?\"",
    "",
    "> " + q3.reply.replace(/\n/g, "\n> "),
    "",
  ].join("\n");
  await writeFile(path.join(ROOT, "docs/test-results/gate5-live-qa.md"), md);

  // Assertions
  assert.equal(full.approved.length, 3, "expected 3 consent cards, got " + full.approved.length);
  assert.deepEqual(placed, ["new_haven", "paris", "rotterdam"], "placed: " + JSON.stringify(placed));
  assert.ok(heightText && heightText.includes("92.9 cm"), "height check missing");
  assert.ok(conflictText && conflictText.includes("39 cm") && conflictText.includes("34.9 cm"), "conflict check missing");
  assert.deepEqual(whoRows, EXPECTED_WHO);
  assert.match(q1.reply, /can.?t help|only.*help|only.*covers|this.*painting|bosch/i, "Mona Lisa refusal: " + q1.reply);
  assert.match(q2.reply, /lost|missing/i, "Middle lost: " + q2.reply);
  assert.match(q2.reply, /most likely/i, "Middle Yale view as most likely: " + q2.reply);
  assert.match(q3.reply, /39/, "Agree mentions 39 cm: " + q3.reply);
  assert.match(q3.reply, /34.9/, "Agree mentions 34.9 cm: " + q3.reply);
  assert.deepEqual(pageErrors, [], "page errors: " + pageErrors.join("; "));
  await ctx.close();
});
