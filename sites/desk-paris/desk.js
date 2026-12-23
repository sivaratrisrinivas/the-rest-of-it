// Fills the desk page from its own piece.json. Every piece of desk text is set with
// textContent, never as HTML.
const data = await fetch(new URL("./piece.json", import.meta.url)).then((r) => r.json());
const $ = (id) => document.getElementById(id);

if (!data.piece.show_image) {
  const outline = document.createElement("div");
  outline.className = "outline";
  outline.textContent = "Image switched off. See the piece on the museum's page.";
  $("piece-image").replaceWith(outline);
}
$("piece-credit").textContent = "Image: " + data.piece.image_credit + " (" + data.piece.image_rights + ")";

const facts = [
  ["Museum number", data.piece.museum_number],
  ["Height x width", data.piece.height_cm + " x " + data.piece.width_cm + " cm"],
];
for (const [label, value] of facts) {
  const dt = document.createElement("dt");
  dt.textContent = label;
  const dd = document.createElement("dd");
  dd.textContent = value;
  $("piece-facts").append(dt, dd);
}

for (const claim of data.claims) {
  const li = document.createElement("li");
  const says = document.createElement("p");
  says.textContent = claim.says;
  const quote = document.createElement("blockquote");
  quote.lang = claim.language;
  quote.textContent = "“" + claim.quote + "”";
  const link = document.createElement("a");
  link.href = claim.source;
  link.rel = "noopener";
  link.textContent = "Source";
  li.append(says, quote, link);
  $("claims").append(li);
}
