// Live Gate 3 headless check against https://the-rest-of-it.pages.dev and all 4 live desks.
import assert from "node:assert/strict";
import { writeFile } from "node:fs/promises";
import { createRequire } from "node:module";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const require = createRequire(import.meta.url);
const PW_PATH = process.env.PW_CORE || "/var/tmp/sand-playwright-runtime/496fd83a79c176c2bd4ec594fb42a6f1/node_modules/playwright-core";
const { chromium } = require(PW_PATH);

const MAIN_URL = "https://the-rest-of-it.pages.dev/";
const DESKS = [
  ["Paris desk (unofficial)", "https://rest-of-it-paris.pages.dev"],
  ["New Haven desk (unofficial)", "https://rest-of-it-new-haven.pages.dev"],
  ["Rotterdam desk (unofficial)", "https://rest-of-it-rotterdam.pages.dev"],
];
const EXPECTED_WHO = [
  ["Paris", "Paris and New Haven", "Says so"],
  ["New Haven", "Paris and New Haven", "Says so"],
  ["Washington", "Paris and New Haven", "Says it may have been part of an altarpiece"],
  ["Rotterdam", "Paris", "Says it covered the outside of a triptych's wings"],
  ["Middle", "Paris says lost, New Haven says missing", "No museum has it"],
];

const lines = [];
const log = (s) => { console.log(s); lines.push(s); };

const browser = await chromium.launch({ executablePath: "/usr/bin/google-chrome", headless: true, args: ["--no-sandbox"] });
try {
  // Run 1: Full painting (3 Yes clicks)
  const ctx1 = await browser.newContext({ viewport: { width: 1360, height: 960 } });
  const page = await ctx1.newPage();
  const consoleErrors = [];
  const failedReqs = [];
  const deskReqs = [];
  page.on("console", (m) => { if (m.type() === "error") consoleErrors.push(m.text()); });
  page.on("pageerror", (e) => consoleErrors.push(String(e)));
  page.on("requestfailed", (req) => failedReqs.push(req.url() + " " + req.failure()?.errorText));
  page.on("request", (req) => {
    const u = req.url();
    if (u.includes("rest-of-it-") && u.includes(".pages.dev")) deskReqs.push(u);
  });

  const resp = await page.goto(MAIN_URL, { waitUntil: "networkidle" });
  assert.equal(resp.status(), 200);
  log("PASS main site loads (HTTP 200)");
  assert.equal(deskReqs.length, 0);
  log("PASS zero requests to any desk on load");

  await page.click("#watch-no-ai");
  for (const [label, origin] of DESKS) {
    await page.waitForSelector("#own-consent[open]");
    const title = await page.textContent("#own-consent-title");
    const site = await page.textContent("#own-consent-site");
    assert.ok(title.includes(label), title);
    assert.ok(site.includes(origin), site);
    assert.equal(deskReqs.filter((u) => u.startsWith(origin)).length, 0, "before Yes: " + origin);
    log("PASS consent card shown for " + label + " (" + origin + ") with 0 prior requests");
    await page.click("#own-consent-yes");
  }

  await page.waitForFunction(() => Object.keys(window.restOfIt.getPicture().placed).length === 3, { timeout: 25000 });
  await page.waitForSelector('li[data-check="height"]');
  await page.waitForSelector('li[data-check="conflict"]');
  // Wait for all 4 images to finish loading
  await page.waitForFunction(() => {
    const imgs = [...document.querySelectorAll(".slot img")];
    return imgs.length === 4 && imgs.every((i) => i.complete && i.naturalWidth > 0);
  }, { timeout: 20000 });

  const noAiLog = await page.evaluate(() => window.restOfIt.noAiLog);
  assert.equal(noAiLog.length, 3);
  for (const e of noAiLog) assert.equal(e.path, "bridge", JSON.stringify(noAiLog));
  log("PASS all 3 desks read over live HTTPS bridge: " + JSON.stringify(noAiLog));

  const heightText = await page.textContent('li[data-check="height"]');
  assert.ok(heightText.includes("58 + 34.9 = 92.9 cm. The other wing is 93 cm. They match."), heightText);
  log("PASS height check: " + heightText);

  const conflictText = await page.textContent('li[data-check="conflict"]');
  assert.ok(conflictText.includes("39 cm") && conflictText.includes("34.9 cm"), conflictText);
  log("PASS conflict check: " + conflictText);

  const whoRows = await page.$$eval("#who-body tr", (trs) => trs.map((tr) => [...tr.querySelectorAll("td")].map((td) => td.textContent.trim())));
  assert.deepEqual(whoRows, EXPECTED_WHO);
  log("PASS exact Section 7 Who says so? table matched (5/5 rows)");

  const imgDims = await page.$$eval(".slot img", (els) => els.map((i) => ({ slot: i.closest(".slot").dataset.slot, w: i.naturalWidth, h: i.naturalHeight })));
  log("PASS all 4 painting images loaded: " + JSON.stringify(imgDims));

  assert.deepEqual(consoleErrors, [], "console errors: " + consoleErrors.join("; "));
  assert.deepEqual(failedReqs, [], "failed requests: " + failedReqs.join("; "));
  log("PASS zero console errors and zero failed requests");

  await page.screenshot({ path: path.join(ROOT, "docs/test-results/gate3-live-full.png"), fullPage: true });
  log("PASS saved screenshot docs/test-results/gate3-live-full.png");
  await ctx1.close();

  // Run 2: Decline Paris
  const ctx2 = await browser.newContext({ viewport: { width: 1360, height: 960 } });
  const page2 = await ctx2.newPage();
  const parisReqs = [];
  page2.on("request", (req) => { if (req.url().startsWith("https://rest-of-it-paris.pages.dev")) parisReqs.push(req.url()); });
  await page2.goto(MAIN_URL, { waitUntil: "networkidle" });
  await page2.click("#watch-no-ai");
  await page2.waitForSelector("#own-consent[open]");
  await page2.click("#own-consent-no"); // Decline Paris
  await page2.waitForSelector("#own-consent[open]");
  await page2.click("#own-consent-yes"); // Allow New Haven
  await page2.waitForSelector("#own-consent[open]");
  await page2.click("#own-consent-yes"); // Allow Rotterdam
  await page2.waitForFunction(() => Object.keys(window.restOfIt.getPicture().placed).length === 2, { timeout: 25000 });
  assert.equal(parisReqs.length, 0, "requests sent to Paris after No: " + parisReqs.join(", "));
  const parisLabel = (await page2.textContent('.slot[data-slot="paris"] .slot-label')).trim();
  assert.equal(parisLabel, "Not asked");
  log("PASS saying No to Paris sent 0 requests to Paris and marked Paris 'Not asked'");
  await ctx2.close();

  log("RESULT: PASS");
} finally {
  await browser.close();
}

await writeFile(path.join(ROOT, "docs/test-results/gate3-live-browser.txt"), lines.join("\n") + "\n");
