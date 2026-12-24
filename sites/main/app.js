// Page buttons and drawing. Desk text is only ever written with textContent.
import { ActionBridgeClient } from "./runtime/action-transport.js";
import { desks, ASK_ORDER } from "./config.js";
import { getPicture, placePiece, runChecks, startAgain, recordConsent, onChange, onAttempt } from "./picture.js";

const $ = (id) => document.getElementById(id);
const INITIAL_STATUS = "Only the Washington panel is shown.";
const status = (text) => {
  $("picture-status").textContent = text;
  // Text strip: the resting status repeats what the picture already shows; keep it for
  // screen readers and show it only when it says something new.
  $("picture-status").classList.toggle("quiet", text === INITIAL_STATUS);
};

function setLoading(text) {
  const el = $("loading-note");
  if (!text) {
    el.hidden = true;
    el.textContent = "";
  } else {
    el.textContent = text;
    el.hidden = false;
  }
}

function showRefusal(reason) {
  const li = document.createElement("li");
  li.textContent = reason;
  $("refusals").append(li);
  const evidence = $("evidence");
  if (evidence) evidence.hidden = false;
  updateStartAgain();
}

const animatedSlots = new Set();

// Tactile pass: each placed piece gets its archival inventory slip.
function updateSlip(id, placed, arrived) {
  const slip = document.querySelector('.inv-slip[data-slip="' + id + '"]');
  if (!slip) return;
  const wasHidden = slip.hidden;
  slip.hidden = !placed;
  if (placed && wasHidden && arrived) {
    slip.classList.remove("slip-arrive");
    void slip.offsetWidth;
    slip.classList.add("slip-arrive");
  }
  if (!placed) slip.classList.remove("slip-arrive");
}

function draw(picture) {
  for (const slot of document.querySelectorAll(".slot")) {
    const id = slot.dataset.slot;
    if (id === "washington" || id === "middle") continue;
    const placed = picture.placed[id];
    const wasPlaced = slot.classList.contains("placed");
    slot.classList.toggle("placed", !!placed);
    slot.classList.toggle("outline-fallback", !!(placed && (!placed.image || !placed.show_image)));
    slot.querySelectorAll("img, .placed-fallback").forEach((n) => n.remove());
    updateSlip(id, !!placed, !wasPlaced);
    if (!placed) {
      slot.classList.remove("just-placed");
      animatedSlots.delete(id);
      continue;
    }
    if (!wasPlaced && !animatedSlots.has(id)) {
      slot.classList.add("just-placed");
      animatedSlots.add(id);
    }
    if (placed.image && placed.show_image) {
      const img = document.createElement("img");
      img.src = placed.image;
      img.alt = (placed.title || id) + ", placed from the " + placed.desk + " desk";
      slot.prepend(img);
    } else {
      const box = document.createElement("div");
      box.className = "placed-fallback";
      box.append((placed.title || id) + " · ");
      const link = document.createElement("a");
      link.href = placed.museum_page || placed.source || "#";
      link.rel = "noopener";
      link.textContent = "See on museum site";
      box.append(link);
      slot.prepend(box);
    }
  }
  // Left wing settles as one framed panel when either half arrives.
  const leftWing = document.querySelector(".framed-wing");
  if (leftWing) {
    const halfNew = ["paris", "new_haven"].some((id) => {
      const s = document.querySelector('.slot[data-slot="' + id + '"]');
      return s && s.classList.contains("just-placed");
    });
    leftWing.classList.toggle("just-placed", halfNew);
  }
  refreshSlotLabels();
  const names = Object.keys(picture.placed);
  const cities = names.map((id) => CITY_NAMES[id] || id);
  status(names.length ? "Placed: " + cities.join(", ") + "." : "Only the Washington panel is shown.");
  updateStartAgain();
}

const CITY_NAMES = { paris: "Paris", new_haven: "New Haven", washington: "Washington", rotterdam: "Rotterdam" };

// UI pass: "Start again" shows only once something has happened (a piece placed, a run
// started, or a refusal shown), so Screen 1 has no dead controls.
let runStarted = false;
function updateStartAgain() {
  const button = $("start-again");
  const happened = runStarted
    || Object.keys(getPicture().placed).length > 0
    || $("refusals").children.length > 0
    || [...document.querySelectorAll(".slot-label")].some((l) => l.dataset.original && l.textContent !== l.dataset.original);
  button.hidden = !happened;
}
// Text strip: empty slots stay blank, like the reference layout. A label is shown only
// when it says something new ("Not asked", "Could not reach desk").
function refreshSlotLabels() {
  for (const label of document.querySelectorAll(".slot-label")) {
    const isDefault = !!label.dataset.original && label.textContent.trim() === label.dataset.original;
    label.classList.remove("quiet");
  }
}
onChange(draw);
// Show every refusal, including ones caused by the assistant's place_piece calls.
onAttempt((result) => {
  if (!result.ok) showRefusal(result.reason);
  else showChecks();
});

function appendSources(parent, sources) {
  if (!Array.isArray(sources) || !sources.length) return;
  const span = document.createElement("span");
  span.className = "check-sources";
  span.append("(");
  sources.forEach((s, i) => {
    if (i > 0) span.append(", ");
    const a = document.createElement("a");
    a.href = s.url;
    a.rel = "noopener";
    a.textContent = s.label;
    span.append(a);
  });
  span.append(")");
  parent.append(span);
}

function renderWhoSaysSo(rows) {
  const tbody = $("who-body");
  tbody.replaceChildren();
  for (const row of rows) {
    const tr = document.createElement("tr");
    tr.dataset.piece = row.piece_id;

    const thPiece = document.createElement("th");
    thPiece.scope = "row";
    thPiece.textContent = row.piece;

    const tdWho = document.createElement("td");
    if (Array.isArray(row.who_parts) && row.who_parts.length) {
      row.who_parts.forEach((part, i) => {
        if (i > 0) tdWho.append(", ");
        if (part.source) {
          const a = document.createElement("a");
          a.href = part.source;
          a.rel = "noopener";
          a.textContent = part.text;
          tdWho.append(a);
        } else {
          tdWho.append(part.text);
        }
      });
    } else {
      tdWho.textContent = row.who_links;
    }

    const tdOwn = document.createElement("td");
    if (row.own?.source) {
      const a = document.createElement("a");
      a.href = row.own.source;
      a.rel = "noopener";
      a.textContent = row.own.text;
      tdOwn.append(a);
    } else {
      tdOwn.textContent = row.own?.text || "";
    }

    tr.append(thPiece, tdWho, tdOwn);
    tbody.append(tr);
  }
}

export async function showChecks() {
  const result = await runChecks();
  const list = $("checks-list");
  list.replaceChildren();
  if (result.height_check) {
    const li = document.createElement("li");
    li.dataset.check = "height";
    li.append(document.createTextNode(result.height_check.text));
    appendSources(li, result.height_check.sources);
    list.append(li);
  }
  if (result.conflict_check) {
    const li = document.createElement("li");
    li.dataset.check = "conflict";
    li.append(document.createTextNode(result.conflict_check.text));
    appendSources(li, result.conflict_check.sources);
    list.append(li);
  }
  if (!result.height_check && !result.conflict_check) {
    const li = document.createElement("li");
    li.textContent = result.placed.length
      ? "Placed pieces: " + result.placed.map((id) => CITY_NAMES[id] || id).join(", ") + ". Allow both Paris and New Haven to run the height and conflict checks."
      : "The height and conflict checks run once Paris and New Haven are placed.";
    list.append(li);
  }
  if (Array.isArray(result.who_says_so)) renderWhoSaysSo(result.who_says_so);
  // Text strip: the checks and "Who says so?" stay hidden until a desk piece is placed
  // or a refusal is shown.
  const evidence = $("evidence");
  if (evidence) evidence.hidden = !(result.placed.length || $("refusals").children.length);
  refreshSlotLabels();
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
      if (dialog.open) dialog.close();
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
let runningNoAi = false;

async function watchWithoutAI() {
  if (runningNoAi) return;
  runningNoAi = true;
  const trigger = document.activeElement;
  $("watch-no-ai").disabled = true;
  $("no-ai-label").hidden = false;
  document.body.dataset.mode = "no-ai";
  noAiLog.length = 0;
  try {
    for (const id of ASK_ORDER) {
      const desk = { id, ...desks()[id] };
      const yes = await askOwnConsent(desk);
      if (!yes) {
        recordConsent(desk.origin, "decline");
        const label = document.querySelector('.slot[data-slot="' + id + '"] .slot-label');
        if (label) label.textContent = "Not asked";
        status("You chose not to ask the " + desk.label + ".");
        continue;
      }
      recordConsent(desk.origin, "allow");
      setLoading("Asking " + desk.label + "…");
      let got;
      try {
        got = await readDeskThroughBridge(desk);
      } catch (error) {
        try {
          got = await readDeskDirect(desk);
          got.bridgeError = String(error.message || error);
        } catch {
          const msg = "Could not reach the " + desk.label + ". The other desks can still answer.";
          status(msg);
          showRefusal(msg);
          const label = document.querySelector('.slot[data-slot="' + id + '"] .slot-label');
          if (label) label.textContent = "Could not reach desk";
          noAiLog.push({ desk: id, path: "failed" });
          continue;
        }
      } finally {
        setLoading("");
      }
      noAiLog.push({ desk: id, path: got.path, bridgeError: got.bridgeError });
      document.body.dataset.noAiPath = got.path;
      const claims = Array.isArray(got.piece?.claims) ? got.piece.claims : [];
      for (const claim of claims) {
        for (const pieceId of Array.isArray(claim.about) ? claim.about : []) {
          if (pieceId !== got.piece?.piece?.id) continue;
          if (getPicture().placed[pieceId]) continue;
          await placePiece({ piece_id: pieceId, desk: id, quote: claim.quote });
        }
      }
    }
    await showChecks();
  } finally {
    setLoading("");
    runningNoAi = false;
    $("watch-no-ai").disabled = false;
    if (trigger && typeof trigger.focus === "function" && document.contains(trigger)) trigger.focus();
  }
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
$("watch-no-ai").addEventListener("click", () => { runStarted = true; updateStartAgain(); $("refusals").replaceChildren(); watchWithoutAI(); });
$("ask-desks").addEventListener("click", () => { runStarted = true; updateStartAgain(); askWithAI(); });
$("start-again").addEventListener("click", () => {
  startAgain();
  noAiLog.length = 0;
  setLoading("");
  $("refusals").replaceChildren();
  $("no-ai-label").hidden = true;
  delete document.body.dataset.mode;
  runStarted = false;
  for (const label of document.querySelectorAll(".slot-label")) {
    if (label.dataset.original) label.textContent = label.dataset.original;
  }
  showChecks();
  updateStartAgain();
  const again = $("start-again");
  if (again.hidden && (document.activeElement === document.body || document.activeElement === again)) $("ask-desks").focus();
});

showChecks();
updateStartAgain();

// For tests and debugging: the same checks, callable from the page.
window.restOfIt = { placePiece, getPicture, runChecks, startAgain, recordConsent, noAiLog };
