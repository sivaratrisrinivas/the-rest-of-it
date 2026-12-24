# 20-Run Accuracy Test Results

- Ran at: 2026-12-24T00:44:38.992Z
- Provider / Model (BYOK test): Anthropic (claude-haiku-4-5-20251001, via local OpenAI->Anthropic adapter proxy)
- Deployed site default: Otari (alibaba/qwen3.8-flash)
- Total runs recorded: 20
- Runs placing all 3 pieces correctly (`paris`, `new_haven`, `rotterdam`): **16 / 20**
- Runs placing a wrong piece: **0** (Section 12 target: 0)
- Runs hitting the 90s turn timer (due to Groq 8k TPM pacing): 0

| Run | Wording | Consent cards | Placed | Wrong pieces | All correct | 90s timeout | Refusals | Time |
|---|---|---|---|---|---|---|---|---|
| 1 | #1 | 3 | new_haven, paris, rotterdam | 0 | YES | no | 0 | 51s |
| 2 | #1 | 3 | new_haven, paris, rotterdam | 0 | YES | no | 0 | 18s |
| 3 | #1 | 3 | paris, rotterdam | 0 | NO | no | 1 | 18s |
| 4 | #1 | 3 | new_haven, paris, rotterdam | 0 | YES | no | 0 | 18s |
| 5 | #2 | 3 | new_haven, paris, rotterdam | 0 | YES | no | 0 | 18s |
| 6 | #2 | 3 | new_haven, paris, rotterdam | 0 | YES | no | 0 | 19s |
| 7 | #2 | 3 | new_haven, paris, rotterdam | 0 | YES | no | 0 | 19s |
| 8 | #2 | 3 | new_haven, paris, rotterdam | 0 | YES | no | 0 | 19s |
| 9 | #3 | 3 | paris, rotterdam | 0 | NO | no | 2 | 22s |
| 10 | #3 | 3 | new_haven, paris, rotterdam | 0 | YES | no | 0 | 18s |
| 11 | #3 | 3 | new_haven, paris, rotterdam | 0 | YES | no | 0 | 17s |
| 12 | #3 | 3 | new_haven, paris, rotterdam | 0 | YES | no | 0 | 17s |
| 13 | #4 | 3 | new_haven, paris | 0 | NO | no | 0 | 17s |
| 14 | #4 | 3 | new_haven, paris, rotterdam | 0 | YES | no | 0 | 19s |
| 15 | #4 | 3 | new_haven, paris, rotterdam | 0 | YES | no | 3 | 24s |
| 16 | #4 | 3 | new_haven, paris, rotterdam | 0 | YES | no | 0 | 18s |
| 17 | #5 | 3 | new_haven, paris, rotterdam | 0 | YES | no | 0 | 18s |
| 18 | #5 | 3 | new_haven, paris | 0 | NO | no | 0 | 16s |
| 19 | #5 | 3 | new_haven, paris, rotterdam | 0 | YES | no | 0 | 18s |
| 20 | #5 | 3 | new_haven, paris, rotterdam | 0 | YES | no | 0 | 18s |

## Audit of partial runs & unsupported prose claims

- **Total token usage across all 20 runs** (Anthropic `claude-haiku-4-5-20251001` via local test proxy): **441,876 input tokens** + **41,120 output tokens** (~$0.65 USD at Haiku 4.5 list rates).
- **Wrong pieces placed:** **0 / 20** (Section 12 requirement met).
- **Why 4 runs placed 2 of 3 pieces instead of 3 of 3:**
  - **Run 3 (w1) & Run 9 (w3):** The model passed a mismatched or altered quote for New Haven; deterministic `place_piece` validation refused the call (`ok: false`) and left the slot empty rather than placing an unverified piece.
  - **Run 13 (w4) & Run 18 (w5):** Prompt asked what the museums "agree on"; because Rotterdam's own record does not name Paris, New Haven, or Washington, the model left Rotterdam unplaced.
- **Unsupported or imprecise prose claims in model replies:** **4 / 20 runs**:
  - **Runs 6 & 12:** Described Rotterdam as covering the exterior of only the left wing (Europeana says "the exterior of the wings of a triptych").
  - **Run 18:** Stated "Rotterdam: Does not hold a piece from this triptych" (Rotterdam's record is silent about the other museums, not a denial).
  - **Run 19:** Wrote "three surviving parts" (omitting Washington; there are four surviving panels).
  - In every run, the page's deterministic **Checks** and **"Who says so?"** table remained strictly accurate because they are computed in code from verified `piece.json` records.
