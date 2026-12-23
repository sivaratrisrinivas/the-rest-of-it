// The picture and its rules. The model suggests; this code decides.
// Every desk text is shown with textContent.
import { desks, deskByOrigin } from "./config.js";

// Fixed layout: a piece can be placed only if it is listed here.
export const LAYOUT = {
  paris: { slot: "paris", label: "Paris" },
  new_haven: { slot: "new_haven", label: "New Haven" },
  washington: { slot: "washington", label: "Washington" },
  rotterdam: { slot: "rotterdam", label: "Rotterdam" },
};

// Origins the visitor allowed during this visit. Filled by site.js (AI mode) and by
// our own consent card (no-AI mode).
const allowedOrigins = new Set();

// The runtime's consent card gives the partner as host[:port] without a scheme
// ("127.0.0.1:8081"); our own card gives a full origin. Store full origins.
function normalizeOrigin(value) {
  const text = String(value || "");
  for (const d of Object.values(desks())) {
    if (d.origin === text) return d.origin;
    try { if (new URL(d.origin).host === text) return d.origin; } catch {}
  }
  return text;
}

export function recordConsent(origin, decision) {
  if (decision === "allow" || decision === "always") allowedOrigins.add(normalizeOrigin(origin));
}
export function allowedDeskOrigins() { return [...allowedOrigins]; }

const state = { placed: {}, log: [] };
const listeners = new Set();
export function onChange(fn) { listeners.add(fn); }
function changed() { for (const fn of listeners) fn(getPicture()); }
// Every placement attempt, refused or not, so the page can show refusals in plain words.
const attempts = new Set();
export function onAttempt(fn) { attempts.add(fn); }
function attempted(result) { for (const fn of attempts) fn(result); }

export function getPicture() {
  return {
    shown: ["washington", ...Object.keys(state.placed)],
    placed: JSON.parse(JSON.stringify(state.placed)),
    allowed_desks: [...allowedOrigins].map((o) => deskByOrigin(o)?.id || o),
    desks: Object.fromEntries(Object.entries(desks()).map(([id, d]) => [id, { origin: d.origin, label: d.label }])),
    recent_results: state.log.slice(-5),
  };
}

export function startAgain() {
  state.placed = {};
  state.log = [];
  allowedOrigins.clear();
  changed();
  return { ok: true };
}

function refuse(reason) {
  state.log.push({ ok: false, reason });
  attempted({ ok: false, reason });
  changed();
  return { ok: false, reason };
}

async function fetchPiece(desk) {
  const response = await fetch(desk.origin + "/piece.json", { cache: "no-store" });
  if (!response.ok) throw new Error("status " + response.status);
  return response.json();
}

/**
 * Place one piece. All four checks run before anything changes.
 * 1. the visitor allowed contact with that desk during this visit
 * 2. the desk's piece.json has a claim with exactly this quote
 * 3. that claim is about this piece
 * 4. the piece has a known position in the fixed layout
 */
export async function placePiece({ piece_id, desk, quote }) {
  const all = desks();
  const d = all[desk];
  if (!d) return refuse("Unknown desk: " + String(desk) + ".");
  // Check 1
  if (!allowedOrigins.has(d.origin)) {
    return refuse("Not placed: you did not allow contact with the " + d.label + " during this visit.");
  }
  // Check 2
  let piece;
  try {
    piece = await fetchPiece(d);
  } catch (error) {
    return refuse("Not placed: the " + d.label + " record could not be read.");
  }
  const claims = Array.isArray(piece.claims) ? piece.claims : [];
  const matches = claims.filter((c) => typeof c.quote === "string" && c.quote === quote);
  if (!matches.length) {
    return refuse("Not placed: that quote is not in the " + d.label + "'s public record.");
  }
  // Check 3
  const about = matches.find((c) => Array.isArray(c.about) && c.about.includes(piece_id));
  if (!about) {
    return refuse("Not placed: that quote from the " + d.label + " is not about this piece.");
  }
  // Check 4
  if (!Object.hasOwn(LAYOUT, piece_id) || piece_id === "washington") {
    return refuse("Not placed: this piece has no place in the layout that can be filled.");
  }
  state.placed[piece_id] = {
    piece_id,
    desk,
    quote,
    claim_id: about.id,
    says: about.says,
    source: about.source,
    title: piece.piece?.id === piece_id ? piece.piece.title : undefined,
    image: piece.piece?.id === piece_id && piece.piece.show_image ? d.origin + "/img/piece.jpg" : null,
    show_image: piece.piece?.id === piece_id ? !!piece.piece.show_image : false,
  };
  state.log.push({ ok: true, piece_id, desk });
  attempted({ ok: true, piece_id });
  changed();
  return { ok: true, placed: piece_id, claim: about.says, quote };
}

/** The two checks from the brief, computed in code from the desk records. */
export async function runChecks() {
  const out = { height_check: null, conflict_check: null };
  const all = desks();
  const read = async (id) => {
    if (!all[id] || !allowedOrigins.has(all[id].origin)) return null;
    try { return await fetchPiece(all[id]); } catch { return null; }
  };
  const paris = await read("paris");
  // Gate 1 has only the Paris desk, so sizes held by other museums are not read yet.
  if (paris) {
    out.paris_piece = { height_cm: paris.piece.height_cm, width_cm: paris.piece.width_cm };
    const sizeClaim = paris.claims.find((c) => c.id === "pa-6");
    if (sizeClaim) out.conflict_check = { paris_says_about_yale: sizeClaim.quote, note: "Yale's own size is read from the New Haven desk in Gate 3." };
  }
  out.placed = Object.keys(state.placed);
  return out;
}
