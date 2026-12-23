// Live Gate 4 headless verification: desktop + 390px phone + keyboard-only consent +
// self-hosted fonts + zero third-party requests + zero CSP/console errors.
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
const ALLOWED_HOSTS = new Set([
  "the-rest-of-it.pages.dev",
  "rest-of-it-paris.pages.dev",
  "rest-of-it-new-haven.pages.dev",
  "rest-of-it-washington.pages.dev",
  "rest-of-it-rotterdam.pages.dev",
]);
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
  // 1. Desktop (1360x960)
  const ctx = await browser.newContext({ viewport: { width: 1360, height: 960 } });
  const page = await ctx.newPage();
  const consoleErrors = [];
  const failedReqs = [];
  const thirdParty = [];
  const fontReqs = [];
  page.on("console", (m) => { if (m.type() === "error") consoleErrors.push(m.text()); });
  page.on("pageerror", (e) => consoleErrors.push(String(e)));
  page.on("requestfailed", (req) => failedReqs.push(req.url() + " " + req.failure()?.errorText));
  page.on("request", (req) => {
    const u = req.url();
    if (u.startsWith("http://") || u.startsWith("https://")) {
      const host = new URL(u).hostname;
      if (!ALLOWED_HOSTS.has(host)) thirdParty.push(u);
      if (u.endsWith(".woff2")) fontReqs.push(u);
    }
  });

  const resp = await page.goto(MAIN_URL, { waitUntil: "networkidle" });
  assert.equal(resp.status(), 200);
  await page.click("#watch-no-ai");
  for (let i = 0; i < 3; i++) {
    await page.waitForSelector("#own-consent[open]");
    await page.click("#own-consent-yes");
  }
  await page.waitForFunction(() => Object.keys(window.restOfIt.getPicture().placed).length === 3, { timeout: 25000 });
  await page.waitForFunction(() => {
    const imgs = [...document.querySelectorAll(".slot img")];
    return imgs.length === 4 && imgs.every((i) => i.complete && i.naturalWidth > 0);
  }, { timeout: 20000 });

  const whoRows = await page.$$eval("#who-body tr", (trs) => trs.map((tr) => [...tr.querySelectorAll("th, td")].map((el) => el.textContent.trim())));
  assert.deepEqual(whoRows, EXPECTED_WHO);
  assert.deepEqual(thirdParty, [], "third-party requests: " + thirdParty.join(", "));
  assert.ok(fontReqs.length >= 2, "self-hosted fonts loaded: " + JSON.stringify(fontReqs));
  assert.deepEqual(consoleErrors, [], "desktop console/CSP errors: " + consoleErrors.join("; "));
  assert.deepEqual(failedReqs, [], "desktop failed requests: " + failedReqs.join("; "));

  await page.screenshot({ path: path.join(ROOT, "docs/test-results/gate4-live-desktop.png"), fullPage: true });
  log("PASS desktop (1360x960): full painting, 5/5 Section 7 table, " + fontReqs.length + " self-hosted woff2 fonts, 0 third-party requests, 0 CSP/console errors");
  await ctx.close();

  // 2. Mobile (390x844)
  const mctx = await browser.newContext({ viewport: { width: 390, height: 844 } });
  const mpage = await mctx.newPage();
  const mErrors = [];
  mpage.on("console", (m) => { if (m.type() === "error") mErrors.push(m.text()); });
  mpage.on("pageerror", (e) => mErrors.push(String(e)));
  await mpage.goto(MAIN_URL, { waitUntil: "networkidle" });
  await mpage.click("#watch-no-ai");
  for (let i = 0; i < 3; i++) {
    await mpage.waitForSelector("#own-consent[open]");
    await mpage.click("#own-consent-yes");
  }
  await mpage.waitForFunction(() => Object.keys(window.restOfIt.getPicture().placed).length === 3, { timeout: 25000 });
  await mpage.waitForFunction(() => {
    const imgs = [...document.querySelectorAll(".slot img")];
    return imgs.length === 4 && imgs.every((i) => i.complete && i.naturalWidth > 0);
  }, { timeout: 20000 });
  const mOverflow = await mpage.evaluate(() => ({ scroll: document.documentElement.scrollWidth, client: document.documentElement.clientWidth }));
  assert.ok(mOverflow.scroll <= mOverflow.client, "390px horizontal overflow: " + JSON.stringify(mOverflow));
  assert.deepEqual(mErrors, [], "mobile console/CSP errors: " + mErrors.join("; "));
  await mpage.screenshot({ path: path.join(ROOT, "docs/test-results/gate4-live-mobile-390.png"), fullPage: true });
  log("PASS mobile (390x844): zero horizontal overflow (" + mOverflow.scroll + " <= " + mOverflow.client + "), full painting placed, 0 console/CSP errors");
  await mctx.close();

  // 3. Keyboard-only consent flow on live main site
  const kctx = await browser.newContext({ viewport: { width: 1360, height: 960 } });
  const kpage = await kctx.newPage();
  await kpage.goto(MAIN_URL, { waitUntil: "networkidle" });
  await kpage.focus("#watch-no-ai");
  await kpage.keyboard.press("Enter");
  await kpage.waitForSelector("#own-consent[open]");
  assert.equal(await kpage.evaluate(() => document.activeElement?.id), "own-consent-title");
  await kpage.keyboard.press("Escape"); // decline Paris
  await kpage.waitForSelector("#own-consent[open]");
  await kpage.keyboard.press("Tab");
  await kpage.keyboard.press("Enter"); // allow New Haven
  await kpage.waitForSelector("#own-consent[open]");
  await kpage.keyboard.press("Tab");
  await kpage.keyboard.press("Enter"); // allow Rotterdam
  await kpage.waitForFunction(() => Object.keys(window.restOfIt.getPicture().placed).length === 2, { timeout: 25000 });
  const kPlaced = await kpage.evaluate(() => Object.keys(window.restOfIt.getPicture().placed).sort());
  assert.deepEqual(kPlaced, ["new_haven", "rotterdam"]);
  log("PASS keyboard-only live consent flow: Escape declined Paris, Tab+Enter allowed New Haven & Rotterdam");
  await kctx.close();

  log("RESULT: PASS");
} finally {
  await browser.close();
}

await writeFile(path.join(ROOT, "docs/test-results/gate4-live-browser.txt"), lines.join("\n") + "\n");
