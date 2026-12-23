// Page buttons and drawing. Desk text is only ever written with textContent.
import { ActionBridgeClient } from "./runtime/action-transport.js";
import { desks, ASK_ORDER } from "./config.js";
import { getPicture, placePiece, runChecks, startAgain, recordConsent, onChange, onAttempt } from "./picture.js";

const $ = (id) => document.getElementById(id);
const status = (text) => { $("picture-status").textContent = text; };

function showRefusal(reason) {
  const li = document.createElement("li");
  li.textContent = reason;
  $("refusals").append(li);
}

function draw(picture) {
  for (const slot of document.querySelectorAll(".slot")) {
    const id = slot.dataset.slot;
    if (id === "washington") continue;
    const placed = picture.placed[id];
    slot.classList.toggle("placed", !!placed);
    slot.querySelectorAll("img, .placed-note").forEach((n) => n.remove());
    if (!placed) continue;
    if (placed.image && placed.show_image) {
      const img = document.createElement("img");
      img.src = placed.image;
      img.alt = (placed.title || id) + ", placed from the " + placed.desk + " desk";
      slot.prepend(img);
    } else {
      const note = document.createElement("span");
      note.className = "placed-note";
      note.textContent = placed.says || id;
      slot.prepend(note);
    }
  }
  const names = Object.keys(picture.placed);
  status(names.length ? "Placed: " + names.join(", ") + "." : "Only the Washington panel is shown.");
}
onChange(draw);
// Show every refusal, including ones caused by the assistant's place_piece calls.
onAttempt((result) => { if (!result.ok) showRefusal(result.reason); });

async function showChecks() {
  const result = await runChecks();
  const list = $("checks-list");
  list.replaceChildren();
  const li = document.createElement("li");
  li.textContent = result.placed.length
    ? "Placed pieces: " + result.placed.join(", ") + ". The height and conflict checks need the New Haven and Washington desks (Gate 3)."
    : "The checks run once the pieces are placed.";
  list.append(li);
}

// Our own consent card for the no-AI mode.
function askOwnConsent(desk) {
  const dialog = $("own-consent");
  $("own-consent-title").textContent = "Contact " + desk.label + "?";
  $("own-consent-site").textContent = "Site: " + desk.origin;
  $("own-consent-ask").textContent = "What will be asked: this desk's public museum record (get_piece). Nothing else is sent.";
  return new Promise((resolve) => {
    const done = (yes) => {
      $("own-consent-yes").removeEventListener("click", onYes);
      $("own-consent-no").removeEventListener("click", onNo);
      dialog.removeEventListener("cancel", onNo);
      dialog.close();
      resolve(yes);
    };
    const onYes = () => done(true);
    const onNo = (e) => { e?.preventDefault?.(); done(false); };
    $("own-consent-yes").addEventListener("click", onYes);
    $("own-consent-no").addEventListener("click", onNo);
    dialog.addEventListener("cancel", onNo);
    dialog.showModal();
    $("own-consent-title").focus();
  });
}

// Read get_piece through the starter's action bridge. Returns {piece, path}.
async function readDeskThroughBridge(desk) {
  const client = new ActionBridgeClient(desk.origin + "/bridge/action-bridge.html", desk.label);
  try {
    await client.connect();
    const catalog = await client.request("catalog");
    if (!Array.isArray(catalog) || !catalog.some((a) => a.name === "get_piece")) throw new Error("get_piece not shared");
    const piece = await client.request("execute", { name: "get_piece", args: {}, requestId: "noai-" + Date.now(), slyData: {} });
    return { piece, path: "bridge" };
  } finally {
    client.dispose();
  }
}

async function readDeskDirect(desk) {
  const response = await fetch(desk.origin + "/piece.json", { cache: "no-store" });
  if (!response.ok) throw new Error("piece.json answered " + response.status);
  return { piece: await response.json(), path: "direct" };
}

export const noAiLog = [];

async function watchWithoutAI() {
  $("no-ai-label").hidden = false;
  document.body.dataset.mode = "no-ai";
  for (const id of ASK_ORDER) {
    const desk = { id, ...desks()[id] };
    const yes = await askOwnConsent(desk);
    if (!yes) {
      recordConsent(desk.origin, "decline");
      const slot = document.querySelector('.slot[data-slot="' + id + '"] .slot-label');
      if (slot) slot.textContent = "Not asked";
      status("You chose not to ask the " + desk.label + ".");
      continue;
    }
    recordConsent(desk.origin, "allow");
    let got;
    try {
      got = await readDeskThroughBridge(desk);
    } catch (error) {
      try {
        got = await readDeskDirect(desk);
        got.bridgeError = String(error.message || error);
      } catch (e2) {
        status("The " + desk.label + " could not be reached.");
        noAiLog.push({ desk: id, path: "failed" });
        continue;
      }
    }
    noAiLog.push({ desk: id, path: got.path, bridgeError: got.bridgeError });
    document.body.dataset.noAiPath = got.path;
    // Code picks the claims. Each placement goes through the same place_piece checks.
    const claims = Array.isArray(got.piece?.claims) ? got.piece.claims : [];
    for (const claim of claims) {
      for (const pieceId of Array.isArray(claim.about) ? claim.about : []) {
        // Only this desk's own piece is placed in Gate 2. Claims about other pieces
        // (the lost middle, Washington, pieces whose desks come in Gate 3) are kept
        // for the "Who says so?" panel, not placed and not shown as refusals.
        if (pieceId !== got.piece?.piece?.id) continue;
        if (getPicture().placed[pieceId]) continue;
        const result = await placePiece({ piece_id: pieceId, desk: id, quote: claim.quote });
        // Refusals are shown by the onAttempt listener.
      }
    }
  }
  await showChecks();
}

function askWithAI() {
  const input = document.querySelector("#ns-input");
  if (!input || input.disabled) {
    status("Add your AI key in AI model settings to ask with the assistant, or use \"Watch it without AI\".");
    document.querySelector(".assistant-settings")?.setAttribute("open", "");
    return;
  }
  input.value = "Ask the other museums about this painting.";
  input.dispatchEvent(new Event("input", { bubbles: true }));
  document.querySelector("#ns-send")?.click();
}

$("img-washington").src = "img/washington.jpg";
$("watch-no-ai").addEventListener("click", () => { $("refusals").replaceChildren(); watchWithoutAI(); });
$("ask-desks").addEventListener("click", askWithAI);
$("start-again").addEventListener("click", () => {
  startAgain();
  $("refusals").replaceChildren();
  $("no-ai-label").hidden = true;
  delete document.body.dataset.mode;
  for (const slot of document.querySelectorAll(".slot-label")) slot.dataset.original ??= slot.textContent;
});

// For tests and debugging: the same checks, callable from the page.
window.restOfIt = { placePiece, getPicture, startAgain, recordConsent, noAiLog };
