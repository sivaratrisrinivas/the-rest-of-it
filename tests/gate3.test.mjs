// Gate 3 headless tests: all 4 desks, both deterministic checks, exact Section 7
// "Who says so?" table, decline isolation, and zero console errors.
import test from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { createRequire } from "node:module";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { SITES, serveSite } from "../scripts/serve.mjs";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const require = createRequire(import.meta.url);
const PW_PATH = process.env.PW_CORE || "/var/tmp/sand-playwright-runtime/496fd83a79c176c2bd4ec594fb42a6f1/node_modules/playwright-core";
const { chromium } = require(PW_PATH);

const EXPECTED_WHO = [
  ["Paris", "Paris and New Haven", "Says so"],
  ["New Haven", "Paris and New Haven", "Says so"],
  ["Washington", "Paris and New Haven", "Says it may have been part of an altarpiece"],
  ["Rotterdam", "Paris", "Says it covered the outside of a triptych's wings"],
  ["Middle", "Paris says lost, New Haven says missing", "No museum has it"],
];

let servers = [];
let browser;

test.before(async () => {
  const b = spawnSync("node", [path.join(ROOT, "scripts/build.mjs"), "--mode=local"], { encoding: "utf8" });
  if (b.status !== 0) throw new Error("local build failed: " + b.stderr);
  for (const s of SITES) servers.push(await serveSite(s));
  browser = await chromium.launch({ executablePath: "/usr/bin/google-chrome", headless: true, args: ["--no-sandbox"] });
});

test.after(async () => {
  if (browser) await browser.close();
  for (const s of servers) await new Promise((r) => s.close(r));
});

test("1. Watch it without AI + 3 Yes clicks completes the painting, both checks, and exact Section 7 table", async () => {
  const context = await browser.newContext({ viewport: { width: 1360, height: 960 } });
  const page = await context.newPage();
  const consoleErrors = [];
  const failedReqs = [];
  const deskReqs = [];
  page.on("console", (m) => { if (m.type() === "error") consoleErrors.push(m.text()); });
  page.on("pageerror", (e) => consoleErrors.push(String(e)));
  page.on("requestfailed", (req) => failedReqs.push(req.url() + " " + req.failure()?.errorText));
  page.on("request", (req) => {
    const u = req.url();
    if (u.startsWith("http://127.0.0.1:808")) deskReqs.push(u);
  });

  await page.goto("http://localhost:8080/", { waitUntil: "networkidle" });
  assert.equal(deskReqs.length, 0, "no desk requests on load");

  await page.click("#watch-no-ai");
  const expectedDesks = [
    ["Paris desk (unofficial)", "http://127.0.0.1:8081"],
    ["New Haven desk (unofficial)", "http://127.0.0.1:8082"],
    ["Rotterdam desk (unofficial)", "http://127.0.0.1:8084"],
  ];
  for (const [label, origin] of expectedDesks) {
    await page.waitForSelector("#own-consent[open]");
    const title = await page.textContent("#own-consent-title");
    const site = await page.textContent("#own-consent-site");
    assert.ok(title.includes(label), "consent title should name " + label);
    assert.ok(site.includes(origin), "consent site should name " + origin);
    assert.equal(deskReqs.filter((u) => u.startsWith(origin)).length, 0, "zero requests to " + origin + " before Yes");
    await page.click("#own-consent-yes");
  }

  await page.waitForFunction(() => Object.keys(window.restOfIt.getPicture().placed).length === 3, { timeout: 15000 });
  await page.waitForSelector('li[data-check="height"]');
  await page.waitForSelector('li[data-check="conflict"]');

  const log = await page.evaluate(() => window.restOfIt.noAiLog);
  assert.equal(log.length, 3);
  for (const entry of log) assert.equal(entry.path, "bridge", entry.desk + " should use bridge");

  const heightText = await page.textContent('li[data-check="height"]');
  assert.ok(heightText.includes("58 + 34.9 = 92.9 cm. The other wing is 93 cm. They match."), "height check: " + heightText);

  const conflictText = await page.textContent('li[data-check="conflict"]');
  assert.ok(conflictText.includes("39 cm") && conflictText.includes("34.9 cm"), "conflict check: " + conflictText);

  const rows = await page.$$eval("#who-body tr", (trs) => trs.map((tr) => [...tr.querySelectorAll("th, td")].map((td) => td.textContent.trim())));
  assert.deepEqual(rows, EXPECTED_WHO);

  const imgs = await page.$$eval(".slot img", (els) => els.map((img) => ({ slot: img.closest(".slot").dataset.slot, ok: img.complete && img.naturalWidth > 0 })));
  assert.equal(imgs.length, 4);
  for (const i of imgs) assert.ok(i.ok, "image loaded for " + i.slot);

  assert.deepEqual(consoleErrors, [], "console errors: " + consoleErrors.join("; "));
  assert.deepEqual(failedReqs, [], "failed requests: " + failedReqs.join("; "));
  await context.close();
});

test("2. Saying No to Paris sends zero requests to Paris and leaves Paris marked Not asked", async () => {
  const context = await browser.newContext({ viewport: { width: 1360, height: 960 } });
  const page = await context.newPage();
  const parisReqs = [];
  page.on("request", (req) => { if (req.url().startsWith("http://127.0.0.1:8081")) parisReqs.push(req.url()); });

  await page.goto("http://localhost:8080/", { waitUntil: "networkidle" });
  await page.click("#watch-no-ai");

  // Decline Paris
  await page.waitForSelector("#own-consent[open]");
  await page.click("#own-consent-no");
  // Allow New Haven
  await page.waitForSelector("#own-consent[open]");
  await page.click("#own-consent-yes");
  // Allow Rotterdam
  await page.waitForSelector("#own-consent[open]");
  await page.click("#own-consent-yes");

  await page.waitForFunction(() => Object.keys(window.restOfIt.getPicture().placed).length === 2, { timeout: 15000 });
  assert.equal(parisReqs.length, 0, "zero requests to Paris after No");
  const parisLabel = await page.textContent('.slot[data-slot="paris"] .slot-label');
  assert.equal(parisLabel.trim(), "Not asked");
  const placed = await page.evaluate(() => Object.keys(window.restOfIt.getPicture().placed).sort());
  assert.deepEqual(placed, ["new_haven", "rotterdam"]);
  const hasHeight = await page.$('li[data-check="height"]');
  assert.equal(hasHeight, null, "height check must not run without Paris");
  await context.close();
});

test("3. All four desk pages render cleanly with zero console errors", async () => {
  const context = await browser.newContext({ viewport: { width: 1200, height: 900 } });
  for (const s of SITES.filter((x) => x.name.startsWith("desk-"))) {
    const page = await context.newPage();
    const errs = [];
    page.on("console", (m) => { if (m.type() === "error") errs.push(m.text()); });
    page.on("pageerror", (e) => errs.push(String(e)));
    await page.goto("http://" + s.host + ":" + s.port + "/", { waitUntil: "networkidle" });
    const imgOk = await page.$eval("#piece-image", (img) => img.complete && img.naturalWidth > 0);
    assert.ok(imgOk, s.name + " image loaded");
    const claimsCount = await page.$$eval("#claims li", (els) => els.length);
    assert.ok(claimsCount >= 2, s.name + " has claims");
    assert.deepEqual(errs, [], s.name + " console errors: " + errs.join("; "));
    await page.close();
  }
  await context.close();
});
