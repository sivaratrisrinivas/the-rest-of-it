# Gate 5 Verification Report (Section 12 Checklist)

Checked on: 2026-12-24 (IST).
Live sites (default model/router remains Otari `alibaba/qwen3.8-flash`):
- Main: https://the-rest-of-it.pages.dev
- Paris desk: https://rest-of-it-paris.pages.dev
- New Haven desk: https://rest-of-it-new-haven.pages.dev
- Washington desk: https://rest-of-it-washington.pages.dev
- Rotterdam desk: https://rest-of-it-rotterdam.pages.dev

## Official checks

| Section 12 item | Status | Evidence |
|---|---|---|
| `node conformance/check_site.mjs <url>` ends in PASS for all 5 live sites | **PASS** (5/5 PASS with external DoH preload; P2 attempted with Otari key and returned HTTP 402 `Insufficient funds ($0.00)` on Otari US account) | `docs/test-results/gate5-live-conformance-*.txt` |
| `check_partner.mjs` ends in OK for each desk (`--origin https://the-rest-of-it.pages.dev`) | **PASS** (4/4 OK) | `docs/test-results/gate5-live-check_partner.txt` |
| Our own tests pass | **PASS** (16/16 automated tests) | `gate1` (6/6), `gate3` (3/3), `gate4` (3/3), `hostile-desk` (1/1), `bad-key` (2/2), `live-ai` (1/1), `live_gate4` (PASS) |

## Behaviour, tested in a fresh browser

| Section 12 item | Status | Evidence |
|---|---|---|
| With an AI key: one click, three consent cards, full picture | **PASS** (BYOK Groq `qwen/qwen3.8-27b` + Anthropic `claude-haiku-4-5-20251001`) | `docs/test-results/gate5-live-qa.md`, `accuracy-20-runs.md` |
| Without a key: the same picture, clearly labelled as no AI | **PASS** (live) | `docs/test-results/gate4-live-browser.txt`, `gate4-live-desktop.png` |
| Say no to Paris: no Paris piece appears, and nothing is sent to Paris | **PASS** (live) | `docs/test-results/gate3-live-browser.txt`, `gate4-live-browser.txt` |
| One desk is offline: a clear message appears, and the other pieces still work | **PASS** (local offline New Haven desk) | `tests/gate4.test.mjs` test 1 |
| A wrong AI key: a clear message, not a blank screen | **PASS** (live `api.otari.ai` HTTP 401 + local 401) | `tests/bad-key.test.mjs` |
| The hostile desk changes nothing | **PASS** (local-only, never deployed) | `tests/hostile-desk.test.mjs` |
| Ask "Who painted the Mona Lisa?": says it can't help with that here | **PASS** (Groq `qwen/qwen3.8-27b`) | `docs/test-results/gate5-live-qa.md` |
| Ask "What was in the middle?": says lost, gives Yale's view as "most likely", not as fact | **PASS** (Groq `qwen/qwen3.8-27b`) | `docs/test-results/gate5-live-qa.md` |
| Ask "Do the museums agree?": explains the 39 cm and 34.9 cm difference | **PASS** (Groq `qwen/qwen3.8-27b`) | `docs/test-results/gate5-live-qa.md` |
| The "Who says so?" panel matches the table in Section 7 | **PASS** (live + BYOK, 5/5 exact rows) | `docs/test-results/gate4-live-browser.txt`, `gate5-live-qa.md` |

## Accuracy test (20 runs across 5 wordings)

- **Provider / Model:** Anthropic `claude-haiku-4-5-20251001` via local OpenAI->Anthropic test proxy (deployed site default remains Otari `alibaba/qwen3.8-flash`).
- **Completed:** **20 / 20 runs** (441,876 input tokens + 41,120 output tokens, ~$0.65 USD).
- **Placed all 3 pieces correctly:** **16 / 20** (80%).
- **Wrong pieces placed:** **0 / 20** (Section 12 requirement: `0` — PASS).
- **Unsupported/imprecise prose claims:** **4 / 20** (audited honestly in `docs/test-results/accuracy-20-runs.md`).
- **Prior Groq BYOK note:** Live Q&A + full painting passed on Groq `qwen/qwen3.8-27b` (3/3 pieces, 0 refusals, all 3 Q&A prompts passed), and initial Groq batch runs placed 3/3 on Runs 1–2 with 0 wrong pieces before hitting Groq free-tier 8,000 TPM / 100 RPD limits.

## People test (5 people, 5-second test)

- **Status:** **NEEDS SRINIVAS**.
- **Link to share:** https://the-rest-of-it.pages.dev
- **Question to ask 5 people:** *"What is this page showing you?"*
