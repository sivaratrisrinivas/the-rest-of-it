// The one read this desk shares with other agent sites: get_piece.
// It returns the same public piece.json the desk page shows.
async function readPiece() {
  const response = await fetch(new URL("../piece.json", import.meta.url));
  if (!response.ok) throw new Error("piece.json answered " + response.status);
  return response.json();
}

export async function registerActions(actions) {
  actions.register({
    name: "get_piece",
    description: "Read this desk's museum record: the piece (title, museum number, size), the claims the museum's public text makes, each with its exact quote and source, and what the text does not mention. Changes nothing. Call it before answering about the piece.",
    effect: "read",
    availability: "bridge",
    callerOrigins: ["*"],
    inputSchema: { type: "object", properties: {}, additionalProperties: false },
    execute: readPiece,
  });
}
