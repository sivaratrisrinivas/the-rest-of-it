// Wrong AI key test (Section 12): tests both a local mock router returning HTTP 401
// AND the live main site (https://the-rest-of-it.pages.dev) with a bogus Otari key.
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import http from "node:http";
import { spawnSync } from "node:child_process";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createRequire } from "node:module";
import { SITES, serveSite } from "../scripts/serve.mjs";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const require = createRequire(import.meta.url);
const { chromium } = require(process.env.PW_CORE || "/var/tmp/sand-playwright-runtime/496fd83a79c176c2bd4ec594fb42a6f1/node_modules/playwright-core");

let mainServer, router401, browser;

before(async () => {
  const b = spawnSync("node", [path.join(ROOT, "scripts/build.mjs"), "--mode=local"], { encoding: "utf8" });
  if (b.status !== 0) throw new Error("local build failed: " + b.stderr);
  mainServer = await serveSite(SITES.find((s) => s.name === "main"));
  router401 = http.createServer((req, res) => {
    const cors = {
      "Access-Control-Allow-Origin": req.headers.origin || "*",
      "Access-Control-Allow-Headers": req.headers["access-control-request-headers"] || "authorization,content-type",
      "Access-Control-Allow-Methods": "POST,GET,OPTIONS",
    };
    if (req.method === "OPTIONS") { res.writeHead(204, cors).end(); return; }
    res.writeHead(401, { ...cors, "Content-Type": "application/json" });
    res.end(JSON.stringify({ error: { message: "Invalid API key provided.", type: "invalid_request_error", code: "invalid_api_key" } }));
  });
  await new Promise((r) => router401.listen(8092, "127.0.0.1", r));
  browser = await chromium.launch({ executablePath: "/usr/bin/google-chrome", headless: true, args: ["--no-sandbox"] });
});

after(async () => {
  await browser?.close();
  router401?.close();
  mainServer?.close();
});

test("1. Local HTTP 401 wrong AI key shows a clear error message, not a blank screen", async () => {
  const context = await browser.newContext({ viewport: { width: 1360, height: 960 } });
  const page = await context.newPage();
  const pageErrors = [];
  page.on("pageerror", (e) => pageErrors.push(String(e)));

  await page.goto("http://localhost:8080/", { waitUntil: "networkidle" });
  const panel = page.locator("details.assistant-settings");
  if (!(await panel.evaluate((d) => d.open))) await panel.locator(":scope > summary").click();
  await page.locator("#ns-key").fill("sk-wrong-bogus-key-12345");
  const adv = page.locator("details.ns-settings-advanced");
  if (await adv.count()) await adv.evaluate((d) => { d.open = true; });
  await page.locator("#ns-router").fill("http://127.0.0.1:8092/v1");
  await page.locator("#ns-apply").click();
  await page.waitForFunction(() => !document.querySelector("#ns-input")?.disabled, { timeout: 15000 });
  await page.waitForTimeout(500);
  await page.click("#ask-desks");
  await page.waitForFunction(() => {
    const text = document.querySelector("#ns-msgs")?.textContent || "";
    return /401|invalid|key|error|failed|rejected/i.test(text);
  }, { timeout: 15000 });

  const chatText = await page.textContent("#ns-msgs");
  console.log("Local 401 chat text:", chatText.trim().slice(-240));
  assert.ok(/401|invalid|key|error|failed|rejected/i.test(chatText));
  assert.deepEqual(pageErrors, [], "uncaught page errors: " + pageErrors.join("; "));
  await context.close();
});

test("2. Live main site with bogus Otari key shows a clear error message, not a blank screen", async () => {
  const context = await browser.newContext({ viewport: { width: 1360, height: 960 } });
  const page = await context.newPage();
  const pageErrors = [];
  page.on("pageerror", (e) => pageErrors.push(String(e)));

  await page.goto("https://the-rest-of-it.pages.dev/", { waitUntil: "networkidle" });
  const panel = page.locator("details.assistant-settings");
  if (!(await panel.evaluate((d) => d.open))) await panel.locator(":scope > summary").click();
  await page.locator("#ns-key").fill("otari-bogus-wrong-key-test");
  await page.locator("#ns-apply").click();
  await page.waitForFunction(() => !document.querySelector("#ns-input")?.disabled, { timeout: 15000 });
  await page.waitForTimeout(500);
  await page.click("#ask-desks");
  await page.waitForFunction(() => {
    const text = document.querySelector("#ns-msgs")?.textContent || "";
    return /401|403|invalid|unauthorized|key|error|failed|network|could not/i.test(text);
  }, { timeout: 25000 });

  const chatText = await page.textContent("#ns-msgs");
  console.log("Live bogus key chat text:", chatText.trim().slice(-260));
  assert.ok(/401|403|invalid|unauthorized|key|error|failed|network|could not/i.test(chatText));
  assert.deepEqual(pageErrors, [], "uncaught page errors: " + pageErrors.join("; "));
  await context.close();
});
