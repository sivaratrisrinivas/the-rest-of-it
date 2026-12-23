// Main site actions. Only joiner is given the picture tools (see rest_of_it.hocon).
import { getPicture, placePiece, runChecks } from "./picture.js";

export async function registerActions(actions) {
  actions.register({
    name: "get_picture",
    description: "Read which pieces are on the picture now, which desks the visitor allowed, and the latest placement results. Changes nothing.",
    effect: "read",
    inputSchema: { type: "object", properties: {}, additionalProperties: false },
    execute: () => getPicture(),
  });
  actions.register({
    name: "place_piece",
    description: "Place one piece on the picture. Give piece_id, the desk that said it, and the exact quote copied from that desk's answer. The page checks consent, the quote, the claim and the position, and refuses with ok false and a reason if any check fails. The visitor can undo it with Start again.",
    effect: "write",
    inputSchema: {
      type: "object",
      additionalProperties: false,
      required: ["piece_id", "desk", "quote"],
      properties: {
        piece_id: { type: "string", enum: ["paris", "new_haven", "washington", "rotterdam", "middle"], description: "The piece to place." },
        desk: { type: "string", enum: ["paris", "new_haven", "washington", "rotterdam"], description: "The desk whose answer holds the quote." },
        quote: { type: "string", minLength: 1, maxLength: 300, description: "The exact quote from the desk's claim, unchanged." },
      },
    },
    execute: (args) => placePiece(args),
  });
  actions.register({
    name: "run_checks",
    description: "Run the size checks on the placed pieces and return the result. Changes nothing.",
    effect: "read",
    inputSchema: { type: "object", properties: {}, additionalProperties: false },
    execute: () => runChecks(),
  });
}
