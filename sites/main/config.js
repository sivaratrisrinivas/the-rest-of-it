// Where each desk lives. Gate 1 has the Paris desk only; the other three join in Gate 3.
// Local testing uses different host names so each site is its own origin.
const LOCAL_DESKS = {
  paris: { origin: "https://rest-of-it-paris.pages.dev", network: "desk_paris", label: "Paris desk (unofficial)" },
};

// Desks that the "Ask the other museums" button asks, in order.
export const ASK_ORDER = ["paris"];

export function desks() {
  return LOCAL_DESKS;
}

export function deskByOrigin(origin) {
  for (const [id, d] of Object.entries(LOCAL_DESKS)) if (d.origin === origin) return { id, ...d };
  return null;
}
