// Fills the desk page from its own piece.json. Every piece of desk text is set with
// textContent, never as HTML.
const data = await fetch(new URL("./piece.json", import.meta.url)).then((r) => r.json());
const $ = (id) => document.getElementById(id);

const imgEl = $("piece-image");
if (!data.piece.show_image) {
  const outline = document.createElement("div");
  outline.className = "outline";
  outline.append("Image switched off. ");
  const link = document.createElement("a");
  link.href = data.museum_page || data.piece.image_source || "#";
  link.rel = "noopener";
  link.textContent = "See the piece on the museum's page";
  outline.append(link, ".");
  imgEl.replaceWith(outline);
} else if (data.piece.id === "rotterdam") {
  imgEl.classList.add("octagon-clip");
}
$("piece-credit").textContent = "Image: " + data.piece.image_credit + " (" + data.piece.image_rights + ")";

const facts = [
  ["Size", data.piece.height_cm + " x " + data.piece.width_cm + " cm"],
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
  // Text strip: the quote itself links to its source, so no repeated "Source" lines.
  const link = document.createElement("a");
  link.href = claim.source;
  link.rel = "noopener";
  link.className = "quote-link";
  link.append(quote);
  li.append(says, link);
  $("claims").append(li);
}
