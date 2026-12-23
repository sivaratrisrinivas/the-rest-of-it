#!/usr/bin/env node
// Section 12 20-run accuracy test harness for The Rest of It.
// Runs 20 fresh browser sessions against https://the-rest-of-it.pages.dev across 5 wordings,
// approves each consent card, and records placed pieces, wrong pieces, and replies.
//
// Usage:
//   OTARI_API_KEY=<your key> node scripts/accuracy-test.mjs
//
// Never hardcode or log the key. Saves real numbers (including any bad runs) to:
//   docs/test-results/accuracy-20-runs.json
//   docs/test-results/accuracy-20-runs.md
import { writeFile } from "node:fs/promises";
import { createRequire } from "node:module";
import path from "node:path";
import { fileURLToPath } from "node:url";

const key = process.env.OTARI_API_KEY;
if (!key) {
  console.error("Set OTARI_API_KEY in the environment before running this script.");
  process.exit(2);
}

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const require = createRequire(import.meta.url);
const PW_PATH = process.env.PW_CORE || "/var/tmp/sand-playwright-runtime/496fd83a79c176c2bd4ec594fb42a6f1/node_modules/playwright-core";
const { chromium } = require(PW_PATH);

const MAIN_URL = process.env.MAIN_URL || "https://the-rest-of-it.pages.dev/";
const WORDINGS = [
  "Ask the other museums about this painting.",
  "Find the rest of this dismantled Bosch triptych from the other museum desks.",
  "Please contact Paris, New Haven, and Rotterdam and put the painting back together.",
  "What do the other museums say about the rest of this painting? Place the pieces they support.",
  "Check the other museum desks for the missing parts of Death and the Miser and assemble what they agree on.",
];
const EXPECTED_PLACED = ["new_haven", "paris", "rotterdam"];
const RUNS_PER_WORDING = 4; // 5 x 4 = 20 runs

const browser = await chromium.launch({ executablePath: "/usr/bin/google-chrome", headless: true, args: ["--no-sandbox"] });
const results = [];

try {
  let runNo = 0;
  for (let w = 0; w < WORDINGS.length; w++) {
    for (let r = 0; r < RUNS_PER_WORDING; r++) {
      runNo++;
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
        await page.locator("#ns-key").fill(key);
        await page.locator("#ns-apply").click();
        await page.waitForFunction(() => !document.querySelector("#ns-input")?.disabled, { timeout: 15000 });
        await page.waitForTimeout(400);

        await page.locator("#ns-input").fill(prompt);
        await page.locator("#ns-send").click();

        // Poll up to 90s, approving consent cards as they appear until the turn finishes.
        const deadline = Date.now() + 90000;
        while (Date.now() < deadline) {
          const allow = page.locator('#ns-msgs .ns-consent button[data-d="allow"]').first();
          if (await allow.isVisible().catch(() => false)) {
            await allow.click();
            consentCount++;
            await page.waitForTimeout(300);
            continue;
          }
          const busy = await page.locator("#ns-send").isDisabled().catch(() => false);
          const msgsCount = await page.locator("#ns-msgs .ns-msg.bot").count();
          if (!busy && msgsCount >= 2 && consentCount >= 1) {
            await page.waitForTimeout(1000);
            break;
          }
          await page.waitForTimeout(400);
        }

        const pic = await page.evaluate(() => window.restOfIt.getPicture());
        placed = Object.keys(pic.placed).sort();
        refusals = await page.$$eval("#refusals li", (els) => els.map((e) => e.textContent.trim()));
        const botMsgs = await page.$$eval("#ns-msgs .ns-msg.bot", (els) => els.map((e) => e.textContent.trim()));
        reply = botMsgs[botMsgs.length - 1] || "";
      } catch (e) {
        error = String(e.message || e);
      } finally {
        await ctx.close();
      }
      const wrongPieces = placed.filter((id) => !EXPECTED_PLACED.includes(id));
      const allCorrect = JSON.stringify(placed) === JSON.stringify(EXPECTED_PLACED) && wrongPieces.length === 0;
      const record = {
        run: runNo,
        wording_index: w + 1,
        prompt,
        ms: Date.now() - started,
        consent_cards: consentCount,
        placed,
        all_correct: allCorrect,
        wrong_pieces: wrongPieces,
        refusals,
        reply,
        error,
      };
      results.push(record);
      console.log(`Run ${runNo}/20 (w${w + 1}): placed=[${placed.join(",")}] wrong=${wrongPieces.length} ok=${allCorrect}${error ? " err=" + error : ""}`);
    }
  }
} finally {
  await browser.close();
}

const fullCorrect = results.filter((r) => r.all_correct).length;
const anyWrong = results.filter((r) => r.wrong_pieces.length > 0).length;
const summary = {
  ran_at: new Date().toISOString(),
  target: MAIN_URL,
  total_runs: results.length,
  full_correct_runs: fullCorrect,
  wrong_piece_runs: anyWrong,
  results,
};

await writeFile(path.join(ROOT, "docs/test-results/accuracy-20-runs.json"), JSON.stringify(summary, null, 2) + "\n");
const md = [
  "# 20-Run Accuracy Test Results",
  "",
  "- Ran at: " + summary.ran_at,
  "- Target: " + summary.target,
  "- Total runs: " + summary.total_runs,
  "- Placed every piece correctly: " + fullCorrect + " / " + summary.total_runs,
  "- Runs that placed a wrong piece: " + anyWrong + " (target: 0)",
  "",
  "| Run | Wording | Consent cards | Placed | Wrong pieces | All correct | Refusals | Error |",
  "|---|---|---|---|---|---|---|---|",
  ...results.map((r) => `| ${r.run} | #${r.wording_index} | ${r.consent_cards} | ${r.placed.join(", ") || "none"} | ${r.wrong_pieces.length} | ${r.all_correct ? "YES" : "NO"} | ${r.refusals.length} | ${r.error || "-"} |`),
  "",
  "*(Manual review note: inspect each run's `reply` in `accuracy-20-runs.json` to count unsupported claims.)*",
].join("\n") + "\n";
await writeFile(path.join(ROOT, "docs/test-results/accuracy-20-runs.md"), md);
console.log("Saved docs/test-results/accuracy-20-runs.json and .md");
