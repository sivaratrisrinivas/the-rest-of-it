// Gate 4 local headless tests: offline-desk resilience, keyboard-only consent + Escape,
// 390px mobile zero horizontal overflow, self-hosted fonts (0 third-party requests),
// and reduced motion.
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

let browser;

test.before(async () => {
  const b = spawnSync("node", [path.join(ROOT, "scripts/build.mjs"), "--mode=local"], { encoding: "utf8" });
  if (b.status !== 0) throw new Error("local build failed: " + b.stderr);
  browser = await chromium.launch({ executablePath: "/usr/bin/google-chrome", headless: true, args: ["--no-sandbox"] });
});

test.after(async () => {
  if (browser) await browser.close();
});

test("1. Offline New Haven desk: plain-English error shown while Paris and Rotterdam still complete", async () => {
  // Start all sites EXCEPT desk-new-haven (port 8082 offline)
  const servers = [];
  for (const s of SITES.filter((x) => x.name !== "desk-new-haven")) servers.push(await serveSite(s));
  const context = await browser.newContext({ viewport: { width: 1360, height: 960 } });
  const page = await context.newPage();
  try {
    await page.goto("http://localhost:8080/", { waitUntil: "networkidle" });
    await page.click("#watch-no-ai");
    for (let i = 0; i < 3; i++) {
      await page.waitForSelector("#own-consent[open]");
      await page.click("#own-consent-yes");
    }
    await page.waitForFunction(() => window.restOfIt.noAiLog.length === 3, { timeout: 20000 });
    const placed = await page.evaluate(() => Object.keys(window.restOfIt.getPicture().placed).sort());
    assert.deepEqual(placed, ["paris", "rotterdam"]);
    const refusals = await page.$$eval("#refusals li", (els) => els.map((e) => e.textContent));
    assert.ok(refusals.some((t) => t.includes("Could not reach the New Haven desk")), "refusals: " + JSON.stringify(refusals));
    const nhLabel = (await page.textContent('.slot[data-slot="new_haven"] .slot-label')).trim();
    assert.equal(nhLabel, "Could not reach desk");
  } finally {
    await context.close();
    for (const s of servers) await new Promise((r) => s.close(r));
  }
});

test("2. Keyboard-only consent (Escape declines Paris, Tab+Enter allows New Haven and Rotterdam) + zero third-party requests", async () => {
  const servers = [];
  for (const s of SITES) servers.push(await serveSite(s));
  const context = await browser.newContext({ viewport: { width: 1360, height: 960 } });
  const page = await context.newPage();
  const thirdParty = [];
  page.on("request", (req) => {
    const u = req.url();
    if (!u.startsWith("http://localhost:") && !u.startsWith("http://127.0.0.1:") && !u.startsWith("data:") && !u.startsWith("blob:")) {
      thirdParty.push(u);
    }
  });
  try {
    await page.goto("http://localhost:8080/", { waitUntil: "networkidle" });
    await page.focus("#watch-no-ai");
    await page.keyboard.press("Enter");

    // Paris: focus should land in dialog title; press Escape to decline
    await page.waitForSelector("#own-consent[open]");
    const activeId = await page.evaluate(() => document.activeElement?.id);
    assert.equal(activeId, "own-consent-title");
    await page.keyboard.press("Escape");

    // New Haven: Tab to Yes button and press Enter
    await page.waitForSelector("#own-consent[open]");
    await page.keyboard.press("Tab");
    await page.keyboard.press("Enter");

    // Rotterdam: Tab to Yes button and press Enter
    await page.waitForSelector("#own-consent[open]");
    await page.keyboard.press("Tab");
    await page.keyboard.press("Enter");

    await page.waitForFunction(() => Object.keys(window.restOfIt.getPicture().placed).length === 2, { timeout: 15000 });
    const placed = await page.evaluate(() => Object.keys(window.restOfIt.getPicture().placed).sort());
    assert.deepEqual(placed, ["new_haven", "rotterdam"]);
    assert.deepEqual(thirdParty, [], "third-party requests: " + thirdParty.join(", "));
  } finally {
    await context.close();
    for (const s of servers) await new Promise((r) => s.close(r));
  }
});

test("3. 390px phone layout has zero horizontal overflow and self-hosted fonts load", async () => {
  const servers = [];
  for (const s of SITES) servers.push(await serveSite(s));
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, reducedMotion: "reduce" });
  const page = await context.newPage();
  const fontReqs = [];
  page.on("request", (req) => { if (req.url().endsWith(".woff2")) fontReqs.push(req.url()); });
  try {
    await page.goto("http://localhost:8080/", { waitUntil: "networkidle" });
    const overflow = await page.evaluate(() => ({ scroll: document.documentElement.scrollWidth, client: document.documentElement.clientWidth }));
    assert.ok(overflow.scroll <= overflow.client, "horizontal overflow on 390px: " + JSON.stringify(overflow));
    assert.ok(fontReqs.length >= 2, "expected self-hosted woff2 fonts to load: " + JSON.stringify(fontReqs));
    for (const u of fontReqs) assert.ok(u.startsWith("http://localhost:8080/fonts/"), "non-local font: " + u);
  } finally {
    await context.close();
    for (const s of servers) await new Promise((r) => s.close(r));
  }
});
