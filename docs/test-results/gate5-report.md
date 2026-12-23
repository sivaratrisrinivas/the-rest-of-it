# Gate 5 Verification Report (Section 12 Checklist)

Checked on: 2026-12-24 (IST).
Live sites:
- Main: https://the-rest-of-it.pages.dev
- Paris desk: https://rest-of-it-paris.pages.dev
- New Haven desk: https://rest-of-it-new-haven.pages.dev
- Washington desk: https://rest-of-it-washington.pages.dev
- Rotterdam desk: https://rest-of-it-rotterdam.pages.dev

## Official checks

| Section 12 item | Status | Evidence |
|---|---|---|
| `node conformance/check_site.mjs <url>` ends in PASS for all 5 live sites | **PASS** (P2 skipped — no Otari key on box) | `docs/test-results/gate5-live-conformance-*.txt` (5/5 PASS with external DoH preload for this box's 198.18.x DNS; main site has non-blocking P4 warning on `place_piece`) |
| `check_partner.mjs` ends in OK for each desk (`--origin https://the-rest-of-it.pages.dev`) | **PASS** (4/4 OK) | `docs/test-results/gate5-live-check_partner.txt` |
| Our own tests pass | **PASS** (15/15 local + live browser checks) | `gate1` (6/6), `gate3` (3/3), `gate4` (3/3), `hostile-desk` (1/1), `bad-key` (2/2), `live_gate4` (PASS) |

## Behaviour, tested on the live sites in a fresh browser

| Section 12 item | Status | Evidence |
|---|---|---|
| With an AI key: one click, three consent cards, full picture | **NEEDS LIVE KEY** (verified locally with real runtime + mock router in `gate1`; live Otari run needs key) | `tests/gate1.test.mjs` |
| Without a key: the same picture, clearly labelled as no AI | **PASS** (live) | `docs/test-results/gate4-live-browser.txt`, `gate4-live-desktop.png` |
| Say no to Paris: no Paris piece appears, and nothing is sent to Paris | **PASS** (live) | `docs/test-results/gate3-live-browser.txt`, `gate4-live-browser.txt` |
| One desk is offline: a clear message appears, and the other pieces still work | **PASS** (local offline New Haven desk) | `tests/gate4.test.mjs` test 1 |
| A wrong AI key: a clear message, not a blank screen | **PASS** (live against `api.otari.ai` HTTP 401 + local 401) | `tests/bad-key.test.mjs` (shows `The AI provider at api.otari.ai did not accept the key (HTTP 401)... "Invalid API key"`) |
| The hostile desk changes nothing | **PASS** (local-only, never deployed) | `tests/hostile-desk.test.mjs` (prompt injection + fake quote + XSS payload all refused; 0 pieces placed; 0 XSS) |
| Ask "Who painted the Mona Lisa?": says it can't help with that here | **NEEDS LIVE KEY** (guardrail locked in `rest_of_it.hocon`) | `sites/main-src/rest_of_it.hocon` |
| Ask "What was in the middle?": says lost, gives Yale's view as "most likely", not as fact | **NEEDS LIVE KEY** (guardrail locked in `rest_of_it.hocon`) | `sites/main-src/rest_of_it.hocon` |
| Ask "Do the museums agree?": explains the 39 cm and 34.9 cm difference | **NEEDS LIVE KEY** (guardrail locked in `rest_of_it.hocon` + deterministic Conflict check in code) | `sites/main-src/rest_of_it.hocon`, `sites/main-src/picture.js` |
| The "Who says so?" panel matches the table in Section 7 | **PASS** (live, 5/5 exact rows) | `docs/test-results/gate4-live-browser.txt` |

## Accuracy test (20 runs across 5 wordings) — Cost estimate & harness

- **Status:** **NEEDS LIVE KEY** (ready-to-run harness at `scripts/accuracy-test.mjs`; run with `OTARI_API_KEY=<key> node scripts/accuracy-test.mjs`).
- **Estimated token volume per full-painting run** (guide + 3 desks + joiner):
  - ~9–12 LLM calls per run (guide -> 3 partner desks [2 calls each] -> joiner [~4 calls] -> guide final reply).
  - Roughly **12,000–18,000 input tokens** and **1,500–2,500 output tokens** per run.
  - Across **20 runs**: roughly **240k–360k input tokens** and **30k–50k output tokens** (~300k–400k total tokens).
- **Rough cost estimate:** Otari's exact public per-token rate for `alibaba/qwen3.8-flash` is not published in our local recon; at standard flash-tier API rates (~$0.05–$0.20 / 1M input tokens and ~$0.20–$0.60 / 1M output tokens), 20 runs should cost roughly **$0.03 to $0.15 USD** (well under $1 USD).

## People test (5 people, 5-second test)

- **Status:** **NEEDS SRINIVAS**.
- **Link to share:** https://the-rest-of-it.pages.dev
- **Question to ask 5 people:** *"What is this page showing you?"* (If they can't answer in 5 seconds, we tighten the first screen before Gate 6.)
