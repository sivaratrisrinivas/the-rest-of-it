// The picture and its rules. The model suggests; this code decides.
// Every desk text is shown with textContent.
import { desks, deskByOrigin, WASHINGTON_KNOWN } from "./config.js";

// Fixed layout: a piece can be placed only if it is listed here.
export const LAYOUT = {
  paris: { slot: "paris", label: "Paris" },
  new_haven: { slot: "new_haven", label: "New Haven" },
  washington: { slot: "washington", label: "Washington" },
  rotterdam: { slot: "rotterdam", label: "Rotterdam" },
};

const DESK_NAMES = {
  paris: "Paris",
  new_haven: "New Haven",
  washington: "Washington",
  rotterdam: "Rotterdam",
};

// Origins the visitor allowed or declined during this visit.
const allowedOrigins = new Set();
const declinedOrigins = new Set();
const loadedRecords = new Map();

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
  const norm = normalizeOrigin(origin);
  if (decision === "allow" || decision === "always") {
    allowedOrigins.add(norm);
    declinedOrigins.delete(norm);
  } else if (decision === "decline") {
    declinedOrigins.add(norm);
  }
}
export function allowedDeskOrigins() { return [...allowedOrigins]; }
export function declinedDeskIds() {
  return [...declinedOrigins].map((o) => deskByOrigin(o)?.id).filter(Boolean);
}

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
    declined_desks: declinedDeskIds(),
    desks: Object.fromEntries(Object.entries(desks()).map(([id, d]) => [id, { origin: d.origin, label: d.label }])),
    recent_results: state.log.slice(-5),
  };
}

export function startAgain() {
  state.placed = {};
  state.log = [];
  allowedOrigins.clear();
  declinedOrigins.clear();
  loadedRecords.clear();
  changed();
  return { ok: true };
}

function refuse(reason) {
  state.log.push({ ok: false, reason });
  attempted({ ok: false, reason });
  changed();
  return { ok: false, reason };
}

async function fetchPiece(id, desk) {
  if (loadedRecords.has(id)) return loadedRecords.get(id);
  const response = await fetch(desk.origin + "/piece.json", { cache: "no-store" });
  if (!response.ok) throw new Error("status " + response.status);
  const json = await response.json();
  loadedRecords.set(id, json);
  return json;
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
    piece = await fetchPiece(desk, d);
  } catch {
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
  const isOwnPiece = piece.piece?.id === piece_id;
  state.placed[piece_id] = {
    piece_id,
    desk,
    quote,
    claim_id: about.id,
    says: about.says,
    source: about.source,
    museum_page: piece.museum_page || about.source,
    title: isOwnPiece ? piece.piece.title : undefined,
    image: isOwnPiece && piece.piece.show_image ? d.origin + "/img/piece.jpg" : null,
    show_image: isOwnPiece ? !!piece.piece.show_image : false,
  };
  state.log.push({ ok: true, piece_id, desk });
  attempted({ ok: true, piece_id });
  changed();
  return { ok: true, placed: piece_id, claim: about.says, quote };
}

function joinNames(ids) {
  const names = ids.map((id) => DESK_NAMES[id] || id);
  if (names.length === 0) return "None asked yet";
  if (names.length === 1) return names[0];
  if (names.length === 2) return names[0] + " and " + names[1];
  return names.slice(0, -1).join(", ") + ", and " + names[names.length - 1];
}

function hasClaimAbout(record, pieceId) {
  return !!record && Array.isArray(record.claims) && record.claims.some((c) => Array.isArray(c.about) && c.about.includes(pieceId));
}

function claimAbout(record, pieceId) {
  if (!record || !Array.isArray(record.claims)) return null;
  return record.claims.find((c) => Array.isArray(c.about) && c.about.includes(pieceId)) || null;
}

function parseParisYaleHeightCm(parisRecord) {
  const claim = parisRecord?.claims?.find((c) => c.id === "pa-6" || (Array.isArray(c.about) && c.about.includes("new_haven") && /H\.\s*0\.\s*\d+/.test(c.quote || "")));
  if (!claim) return null;
  const m = String(claim.quote || "").match(/H\.\s*0\.\s*(\d+)/);
  if (!m) return null;
  return { cm: Number(m[1]), quote: claim.quote, source: claim.source };
}

function buildWhoSaysSo(records) {
  const declined = new Set(declinedDeskIds());
  const paris = records.paris || null;
  const newHaven = records.new_haven || null;
  const washington = records.washington || null;
  const rotterdam = records.rotterdam || null;

  const linkersFor = (pieceId) => {
    const out = [];
    if (hasClaimAbout(paris, pieceId)) out.push("paris");
    if (hasClaimAbout(newHaven, pieceId)) out.push("new_haven");
    return out;
  };

  const ownStatus = (id, record, saysText, sourceUrl) => {
    if (record) return { text: saysText, source: sourceUrl || record.museum_page || null };
    if (declined.has(id)) return { text: "Not asked", source: null };
    return { text: "Not asked yet", source: null };
  };

  const middleParts = [];
  const pMid = claimAbout(paris, "middle");
  if (pMid) middleParts.push({ text: "Paris says lost", source: pMid.source });
  const nhMid = claimAbout(newHaven, "middle");
  if (nhMid) middleParts.push({ text: "New Haven says missing", source: nhMid.source });

  const rotClaim = claimAbout(rotterdam, "rotterdam");
  const waSource = washington?.museum_page || WASHINGTON_KNOWN.source;

  return [
    {
      piece: "Paris",
      piece_id: "paris",
      who_links: joinNames(linkersFor("paris")),
      own: ownStatus("paris", paris, "Says so", paris?.museum_page),
    },
    {
      piece: "New Haven",
      piece_id: "new_haven",
      who_links: joinNames(linkersFor("new_haven")),
      own: ownStatus("new_haven", newHaven, "Says so", newHaven?.museum_page),
    },
    {
      piece: "Washington",
      piece_id: "washington",
      who_links: joinNames(linkersFor("washington")),
      own: { text: "Says it may have been part of an altarpiece", source: waSource },
    },
    {
      piece: "Rotterdam",
      piece_id: "rotterdam",
      who_links: joinNames(linkersFor("rotterdam")),
      own: ownStatus("rotterdam", rotterdam, "Says it covered the outside of a triptych's wings", rotClaim?.source || rotterdam?.museum_page),
    },
    {
      piece: "Middle",
      piece_id: "middle",
      who_links: middleParts.length ? middleParts.map((p) => p.text).join(", ") : "None asked yet",
      who_parts: middleParts,
      own: { text: "No museum has it", source: null },
    },
  ];
}

/** The two checks and the "Who says so?" table, computed strictly in code from the desk records. */
export async function runChecks() {
  const all = desks();
  const records = {};
  for (const [id, d] of Object.entries(all)) {
    if (!allowedOrigins.has(d.origin)) continue;
    try { records[id] = await fetchPiece(id, d); } catch {}
  }

  const paris = records.paris || null;
  const newHaven = records.new_haven || null;
  const washington = records.washington || null;

  let height_check = null;
  if (paris && newHaven) {
    const parisCm = Number(paris.piece.height_cm);
    const newHavenCm = Number(newHaven.piece.height_cm);
    const leftWingCm = Number((parisCm + newHavenCm).toFixed(1));
    const washingtonCm = Number(washington ? washington.piece.height_cm : WASHINGTON_KNOWN.height_cm);
    const diffCm = Number(Math.abs(washingtonCm - leftWingCm).toFixed(1));
    const pass = diffCm <= 1;
    height_check = {
      pass,
      paris_cm: parisCm,
      new_haven_cm: newHavenCm,
      left_wing_cm: leftWingCm,
      washington_cm: washingtonCm,
      diff_cm: diffCm,
      text: parisCm + " + " + newHavenCm + " = " + leftWingCm + " cm. The other wing is " + washingtonCm + " cm. " + (pass ? "They match." : "They do not match."),
      sources: [
        { label: "Louvre", url: paris.museum_page },
        { label: "Yale", url: newHaven.museum_page },
        { label: "NGA", url: washington?.museum_page || WASHINGTON_KNOWN.source },
      ],
    };
  }

  let conflict_check = null;
  if (paris && newHaven) {
    const parsed = parseParisYaleHeightCm(paris);
    const yaleCm = Number(newHaven.piece.height_cm);
    if (parsed) {
      conflict_check = {
        paris_says_cm: parsed.cm,
        paris_quote: parsed.quote,
        yale_says_cm: yaleCm,
        used_cm: yaleCm,
        text: "Paris says the Yale piece is " + parsed.cm + " cm tall; Yale says " + yaleCm + " cm. We use the holding museum's measurement (" + yaleCm + " cm).",
        sources: [
          { label: "Louvre", url: parsed.source || paris.museum_page },
          { label: "Yale", url: newHaven.museum_page },
        ],
      };
    }
  }

  return {
    height_check,
    conflict_check,
    who_says_so: buildWhoSaysSo(records),
    placed: Object.keys(state.placed),
  };
}
