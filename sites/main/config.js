// Where each desk lives. Filled by scripts/build.mjs for --mode=local or --mode=prod.
const DESKS = {
  paris: { origin: "https://rest-of-it-paris.pages.dev", network: "desk_paris", label: "Paris desk (unofficial)" },
  new_haven: { origin: "https://rest-of-it-new-haven.pages.dev", network: "desk_new_haven", label: "New Haven desk (unofficial)" },
  washington: { origin: "https://rest-of-it-washington.pages.dev", network: "desk_washington", label: "Washington desk (unofficial)" },
  rotterdam: { origin: "https://rest-of-it-rotterdam.pages.dev", network: "desk_rotterdam", label: "Rotterdam desk (unofficial)" },
};

// Desks asked by "Ask the other museums" and "Watch it without AI" (3 partner calls,
// leaving 1 spare under the 4-call limit; Washington is already on screen).
export const ASK_ORDER = ["paris", "new_haven", "rotterdam"];

export const WASHINGTON_KNOWN = {
  id: "washington",
  title: "Death and the Miser",
  museum: "National Gallery of Art, Washington",
  museum_number: "1952.5.33",
  height_cm: 93,
  width_cm: 31,
  source: "https://www.nga.gov/artworks/41645-death-and-miser",
  quote: "It may have been part of an altarpiece",
};

export function desks() {
  return DESKS;
}

export function deskByOrigin(origin) {
  for (const [id, d] of Object.entries(DESKS)) if (d.origin === origin) return { id, ...d };
  return null;
}
