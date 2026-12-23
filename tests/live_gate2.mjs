// Live check of Gate 2: "Watch it without AI" on the deployed main site, reading the
// deployed Paris desk over the cross-origin HTTPS bridge.
// Run: node tests/live_gate2.mjs
import { createRequire } from "node:module";
import { writeFile } from "node:fs/promises";
const require = createRequire(import.meta.url);
const { chromium } = require("/var/tmp/sand-playwright-runtime/496fd83a79c176c2bd4ec594fb42a6f1/node_modules/playwright-core");

const MAIN = "https://the-rest-of-it.pages.dev/";
const DESK = "https://rest-of-it-paris.pages.dev";
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const lines = [];
const log = (s) => { lines.push(s); console.log(s); };

const browser = await chromium.launch({ executablePath: "/usr/bin/google-chrome", headless: true });
const page = await (await browser.newContext()).newPage();
const deskReqs = [];
const errors = [];
page.on("request", (r) => { if (r.url().startsWith(DESK)) deskReqs.push(r.method() + " " + r.url()); });
page.on("response", (r) => { if (r.status() >= 400) errors.push(r.status() + " " + r.url()); });
page.on("pageerror", (e) => errors.push("pageerror " + e.message));
page.on("console", (m) => { if (m.type() === "error") errors.push("console " + m.text()); });

let ok = true;
const check = (cond, msg) => { log((cond ? "PASS " : "FAIL ") + msg); if (!cond) ok = false; };

log("Live check, " + new Date().toString());
const resp = await page.goto(MAIN, { waitUntil: "load" });
check(resp.status() === 200, "main site loads (HTTP " + resp.status() + ")");
await page.waitForFunction(() => !!window.restOfIt);
const wash = await page.evaluate(() => { const i = document.getElementById("img-washington"); return { src: i.currentSrc, w: i.naturalWidth, h: i.naturalHeight }; });
check(wash.w > 0, "Washington panel image loaded: " + JSON.stringify(wash));
check((await page.locator('.slot[data-slot="washington"] img').isVisible()), "Washington panel is visible");
check(deskReqs.length === 0, "no request to the Paris desk on load");

await page.locator("#watch-no-ai").click();
await page.locator("#own-consent").waitFor({ state: "visible", timeout: 10000 });
const card = (await page.locator("#own-consent").textContent()).replace(/\s+/g, " ").trim();
log("consent card: " + card);
check(card.includes("Paris desk") && card.includes(DESK) && card.includes("get_piece"), "our consent card names the Paris desk, its site and get_piece");
const label = (await page.locator("#no-ai-label").textContent()).trim();
check(await page.locator("#no-ai-label").isVisible() && label === "No AI in this mode. Code is placing the pieces. Add a key to ask your own questions.", "no-AI label shown: " + label);
await sleep(1000);
check(deskReqs.length === 0, "nothing sent to Paris before Yes (" + deskReqs.length + " requests)");

await page.locator("#own-consent-yes").click();
const end = Date.now() + 30000;
let placed = false;
while (Date.now() < end) { placed = await page.evaluate(() => !!window.restOfIt.getPicture().placed.paris); if (placed) break; await sleep(250); }
check(placed, "Paris piece placed");
const path = await page.evaluate(() => document.body.dataset.noAiPath);
const noAiLog = await page.evaluate(() => window.restOfIt.noAiLog);
check(path === "bridge", "read path: " + path + " " + JSON.stringify(noAiLog));
check(deskReqs.some((u) => u.includes("/bridge/action-bridge")), "bridge loaded from the live Paris desk");
const picture = await page.evaluate(() => window.restOfIt.getPicture());
log("picture: " + JSON.stringify(picture.placed));
check(picture.placed.paris?.desk === "paris", "placed from the Paris desk with quote: " + picture.placed.paris?.quote);
check(await page.locator('.slot[data-slot="paris"] img').isVisible(), "Paris image drawn in its slot");
log("Paris desk requests: " + deskReqs.join(" | "));
await sleep(1000);
check(errors.length === 0, "zero console errors / failed requests: " + JSON.stringify(errors));
await page.screenshot({ path: "docs/test-results/gate2-live-no-ai.png", fullPage: true });
log(ok ? "RESULT: PASS" : "RESULT: FAIL");
await writeFile("docs/test-results/gate2-live-browser.txt", lines.join("\n") + "\n");
await browser.close();
process.exit(ok ? 0 : 1);
