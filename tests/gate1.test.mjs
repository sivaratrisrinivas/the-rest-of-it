// Gate 1 tests: headless Chrome, real unmodified runtime, local mock model router.
// Run: node --test tests/gate1.test.mjs   (starts its own servers and stops them after)
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createRequire } from "node:module";
import { startMockRouter, systemText, toolResults } from "./mock_router.mjs";

const require = createRequire(import.meta.url);
const { chromium } = require("/var/tmp/sand-playwright-runtime/496fd83a79c176c2bd4ec594fb42a6f1/node_modules/playwright-core");
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const MAIN = "http://localhost:8080/";
const DESK = "http://127.0.0.1:8081";
const ROUTER = "http://127.0.0.1:8090/v1";
const REAL_QUOTE = "Fragment supérieur de la face intérieure du volet gauche";
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

let serveProc, router, browser;
const deskRequests = []; // every request the browser sent to the Paris desk

// Scripted decisions for the mock model.
let mode = "allow"; // scenario for the AI flow
function decide(entry) {
  const sys = systemText(entry);
  const results = toolResults(entry);
  if (sys.includes("You are the Paris desk")) {
    if (!results.length) return { tool: "website_get_piece", arguments: {} };
    return { text: "The Louvre record says: “" + REAL_QUOTE + "” (source: https://collections.louvre.fr/en/ark:/53355/cl010062860). Claims: paris is the top of the left wing." };
  }
  if (sys.includes("You place pieces on the picture")) {
    const joinerCalls = results.length;
    if (joinerCalls === 0) return { tool: "website_get_picture", arguments: {} };
    if (joinerCalls === 1) return { tool: "website_place_piece", arguments: { piece_id: "paris", desk: "paris", quote: REAL_QUOTE } };
    if (joinerCalls === 2 && mode === "fake") return { tool: "website_place_piece", arguments: { piece_id: "paris", desk: "paris", quote: "this quote was never written by the Louvre" } };
    if (joinerCalls <= 3) return { tool: "website_run_checks", arguments: {} };
    return { text: "Joiner finished. Results: " + results.join(" | ") };
  }
  if (sys.includes("You are the guide")) {
    if (!results.length) return { tool: "desk_paris", arguments: { request: "What does your museum's public text say about this piece and the rest of the triptych?" } };
    if (results.length === 1) {
      const deskAnswer = results[0];
      if (mode === "decline" || /declined|Skipped/i.test(deskAnswer)) return { text: "The Paris desk was not asked." };
      return { tool: "joiner", arguments: { request: "desk paris: claim about paris, quote: " + REAL_QUOTE } };
    }
    return { text: "Guide finished. " + results.join(" | ") };
  }
  return { text: "Mock reply." };
}

before(async () => {
  const { spawnSync } = await import("node:child_process");
  spawnSync("node", [path.join(ROOT, "scripts/build.mjs"), "--mode=local"], { stdio: "ignore" });
  serveProc = spawn("node", [path.join(ROOT, "scripts/serve.mjs")], { stdio: "ignore" });
  router = await startMockRouter(8090, decide);
  for (let i = 0; i < 50; i++) {
    try { await fetch(MAIN); await fetch(DESK + "/"); break; } catch { await sleep(200); }
  }
  browser = await chromium.launch({ executablePath: "/usr/bin/google-chrome", headless: true });
});

after(async () => {
  await browser?.close();
  router?.server.close();
  serveProc?.kill("SIGTERM");
});

async function newPage() {
  const context = await browser.newContext();
  const page = await context.newPage();
  page.on("request", (r) => { if (r.url().startsWith(DESK)) deskRequests.push({ url: r.url(), method: r.method(), t: Date.now() }); });
  page.errors = [];
  page.on("pageerror", (e) => page.errors.push(String(e)));
  page.on("response", (r) => { if (r.status() === 404) page.errors.push("404 " + r.url()); });
  return page;
}

async function configureMockKey(page) {
  const panel = page.locator("details.assistant-settings");
  if (!(await panel.evaluate((d) => d.open))) await panel.locator(":scope > summary").click();
  await page.locator("#ns-key").fill("mock-test-key-not-real");
  const adv = page.locator("details.ns-settings-advanced");
  if (await adv.count()) await adv.evaluate((d) => { d.open = true; });
  await page.locator("#ns-router").fill(ROUTER);
  await page.locator("#ns-model").fill("mock-model");
  await page.locator("#ns-apply").click();
  await page.waitForFunction(() => { const i = document.querySelector("#ns-input"); return i && !i.disabled; }, null, { timeout: 20000 });
}

async function waitFor(fn, timeout = 30000, label = "condition") {
  const end = Date.now() + timeout;
  while (Date.now() < end) { const v = await fn(); if (v) return v; if (await globalThis.__declineCards?.()) {} await sleep(200); }
  throw new Error("Timed out waiting for " + label);
}

async function placedParis(page) {
  return page.evaluate(() => !!window.restOfIt.getPicture().placed.paris);
}

test("Gate 1.1 + 1.2: guide asks the Paris desk, consent card first, desk answers from get_piece, joiner places Paris", async () => {
  mode = "allow";
  const page = await newPage();
  await page.goto(MAIN);
  await configureMockKey(page);
  deskRequests.length = 0;
  const routerStart = router.log.length;
  await page.locator("#ask-desks").click();

  const card = page.locator("#ns-msgs .ns-consent").first();
  await card.waitFor({ timeout: 30000 });
  const cardText = await card.textContent();
  assert.match(cardText, /Paris desk/);
  assert.match(cardText, /127\.0\.0\.1:8081/);
  // Nothing reached the desk before the visitor answered.
  const before = deskRequests.length;
  assert.equal(before, 0, "desk requests before consent: " + JSON.stringify(deskRequests));
  await sleep(1000);
  assert.equal(deskRequests.length, 0, "desk contacted while the card was open");
  assert.equal(await placedParis(page), false);

  await card.locator('button[data-d="allow"]').click();
  try {
    await waitFor(() => placedParis(page), 40000, "Paris placed");
  } catch (e) {
    for (const c of router.log.slice(routerStart)) console.log("MOCK", JSON.stringify(c.tools), "|", systemText(c).slice(0, 60).replace(/\n/g, " "), "|", JSON.stringify(c.reply), "|", JSON.stringify(toolResults(c)).slice(0, 700));
    console.log("CHAT", (await page.locator("#ns-msgs").textContent()).slice(-1500));
    console.log("DESK", JSON.stringify(deskRequests));
    console.log("ERRS", JSON.stringify(page.errors));
    throw e;
  }

  const deskGets = deskRequests.filter((r) => r.url.includes("piece.json") || r.url.includes("bridge"));
  assert.ok(deskRequests.length > 0, "desk was contacted after consent");
  const calls = router.log.slice(routerStart);
  const deskCalls = calls.filter((c) => systemText(c).includes("You are the Paris desk"));
  assert.ok(deskCalls.length >= 2, "Paris desk agent ran on the model");
  assert.ok(deskCalls[0].tools.includes("website_get_piece"), "desk agent offered get_piece");
  const deskToolResult = deskCalls.flatMap(toolResults).join("\n");
  assert.ok(deskToolResult.includes(REAL_QUOTE), "desk answer built from get_piece result");
  assert.ok(!deskCalls.some((c) => c.tools.some((t) => t === "desk_paris")), "desk calls no other sites");
  const guideCalls = calls.filter((c) => systemText(c).includes("You are the guide"));
  assert.ok(!guideCalls[0].tools.includes("website_place_piece"), "guide cannot change the picture");
  const picture = await page.evaluate(() => window.restOfIt.getPicture());
  assert.deepEqual(picture.placed.paris.quote, REAL_QUOTE);
  assert.ok(await page.locator('.slot[data-slot="paris"] img').count(), "Paris image drawn");
  console.log("desk requests after consent:", deskRequests.map((r) => r.method + " " + r.url.replace(DESK, "")).join(", "));
  console.log("page errors:", JSON.stringify(page.errors));
});

test("Gate 1.1b: declining the card sends nothing to the desk and places nothing", async () => {
  mode = "decline";
  const page = await newPage();
  await page.goto(MAIN);
  await configureMockKey(page);
  deskRequests.length = 0;
  await page.locator("#ask-desks").click();
  const card = page.locator("#ns-msgs .ns-consent").first();
  await card.waitFor({ timeout: 30000 });
  await card.locator('button[data-d="decline"]').click();
  await waitFor(async () => (await page.locator("#ns-msgs").textContent()).includes("not asked"), 30000, "guide reply");
  await sleep(1000);
  assert.equal(deskRequests.length, 0, "nothing sent to Paris after decline");
  assert.equal(await placedParis(page), false);
  // place_piece without consent is refused
  const r = await page.evaluate((q) => window.restOfIt.placePiece({ piece_id: "paris", desk: "paris", quote: q }), REAL_QUOTE);
  assert.equal(r.ok, false);
  assert.match(r.reason, /did not allow contact/);
});

test("Gate 1.3: place_piece accepts a real quote, refuses a fake quote, a wrong piece and an unconsented desk", async () => {
  const page = await newPage();
  await page.goto(MAIN);
  await page.waitForFunction(() => !!window.restOfIt);
  const call = (args) => page.evaluate((a) => window.restOfIt.placePiece(a), args);

  let r = await call({ piece_id: "paris", desk: "paris", quote: REAL_QUOTE });
  assert.equal(r.ok, false, "unconsented desk refused");
  assert.match(r.reason, /did not allow contact/);
  assert.equal(await placedParis(page), false);

  await page.evaluate(() => window.restOfIt.recordConsent("http://127.0.0.1:8081", "always"));

  r = await call({ piece_id: "paris", desk: "paris", quote: "Fragment supérieur de la face intérieure" + " du volet droit" });
  assert.equal(r.ok, false, "fake quote refused");
  assert.match(r.reason, /not in the Paris desk/);
  assert.equal(await placedParis(page), false);

  r = await call({ piece_id: "washington", desk: "paris", quote: REAL_QUOTE });
  assert.equal(r.ok, false, "claim not about this piece refused");

  r = await call({ piece_id: "paris", desk: "paris", quote: REAL_QUOTE });
  assert.equal(r.ok, true, "real quote accepted: " + JSON.stringify(r));
  assert.equal(await placedParis(page), true);

  await page.locator("#start-again").click();
  assert.equal(await placedParis(page), false, "Start again clears the picture");
  r = await call({ piece_id: "paris", desk: "paris", quote: REAL_QUOTE });
  assert.equal(r.ok, false, "Start again also clears consent");
});

test("Gate 1.4: Watch it without AI shows our consent card, reads get_piece through the bridge, places through place_piece", async () => {
  const page = await newPage();
  await page.goto(MAIN);
  await page.waitForFunction(() => !!window.restOfIt);
  deskRequests.length = 0;
  await page.locator("#watch-no-ai").click();
  const dialog = page.locator("#own-consent");
  await dialog.waitFor({ state: "visible", timeout: 10000 });
  const text = await dialog.textContent();
  assert.match(text, /Paris desk/);
  assert.match(text, /127\.0\.0\.1:8081/);
  assert.match(text, /get_piece/);
  assert.equal(await page.locator("#no-ai-label").isVisible(), true);
  assert.equal((await page.locator("#no-ai-label").textContent()).trim(), "No AI in this mode. Code is placing the pieces. Add a key to ask your own questions.");
  await sleep(800);
  assert.equal(deskRequests.length, 0, "nothing sent to Paris before yes");
  await page.locator("#own-consent-yes").click();
  await waitFor(() => placedParis(page), 30000, "Paris placed without AI");
  const pathUsed = await page.evaluate(() => document.body.dataset.noAiPath);
  const log = await page.evaluate(() => window.restOfIt.noAiLog);
  console.log("no-AI path:", pathUsed, JSON.stringify(log));
  console.log("desk requests:", deskRequests.map((r) => r.url.replace(DESK, "")).join(", "));
  assert.equal(pathUsed, "bridge", "read through ActionBridgeClient");
  assert.ok(deskRequests.some((r) => r.url.includes("/bridge/action-bridge.html")), "bridge frame loaded from the desk");
  const picture = await page.evaluate(() => window.restOfIt.getPicture());
  assert.equal(picture.placed.paris.desk, "paris");
  assert.equal(await page.locator("#no-ai-label").isVisible(), true, "label stays visible");
  console.log("page errors:", JSON.stringify(page.errors));
});

test("Gate 1.4b: saying no on our consent card leaves Paris not asked and sends nothing", async () => {
  const page = await newPage();
  await page.goto(MAIN);
  await page.waitForFunction(() => !!window.restOfIt);
  deskRequests.length = 0;
  await page.locator("#watch-no-ai").click();
  await page.locator("#own-consent").waitFor({ state: "visible" });
  await page.locator("#own-consent-no").click();
  await sleep(800);
  assert.equal(deskRequests.length, 0);
  assert.equal(await placedParis(page), false);
  assert.equal((await page.locator('.slot[data-slot="paris"] .slot-label').textContent()).trim(), "Not asked");
});

test("Gate 1.3b: in the AI flow, a fake quote from joiner is refused and shown, and the real one stays placed", async () => {
  mode = "fake";
  const page = await newPage();
  await page.goto(MAIN);
  await configureMockKey(page);
  await page.locator("#ask-desks").click();
  const card = page.locator("#ns-msgs .ns-consent").first();
  await card.waitFor({ timeout: 30000 });
  await card.locator('button[data-d="allow"]').click();
  await waitFor(() => placedParis(page), 40000, "Paris placed");
  await waitFor(async () => (await page.locator("#refusals").textContent()).includes("not in the Paris desk"), 20000, "refusal shown");
  const refusals = await page.locator("#refusals li").allTextContents();
  console.log("refusals shown:", JSON.stringify(refusals));
  assert.equal(await placedParis(page), true);
  mode = "allow";
});
