# Gate 6 disqualifier and readiness audit

Checked on Thu 24 Dec 2026, 21:46 IST. Raw log: `docs/test-results/gate6-live-audit.txt`.

## Dates (IST)

| Item | When |
|---|---|
| Video recorded, submission text ready | Fri 8 Jan 2027 |
| Target: submitted | Sun 10 Jan 2027 |
| Hard deadline | Mon 11 Jan 2027, 9:30 pm IST |
| Keep all five sites live until at least | Tue 19 Jan 2027, 6:30 am IST |

## Live checks run now

| Check | Result |
|---|---|
| `curl -sI` on all 5 live URLs | 5/5 HTTP/2 200, each sends a strict Content-Security-Policy |
| `check_site.mjs` on all 5 live URLs (no key) | 5/5 PASS. One WARN on the main site, P4: `website_place_piece` has "place" in its name but is not marked irreversible. Placing can be undone with Start again, so this is informational |
| `check_partner.mjs` for each desk from `https://the-rest-of-it.pages.dev` | 4/4 OK |
| Live Watch without AI, desktop 1440×900 | 3 consent cards, Paris, New Haven and Rotterdam placed, calipers 92.9 cm and 93 cm shown, 0 console errors |
| Live Watch without AI, mobile 390×844 | all 3 pieces placed, 0 px horizontal overflow |
| "Who says so?" table | 5 rows, same as the planned Section 7 table |
| `git diff -- sites/*/runtime/` | empty |
| `runtime/LICENSE.txt` | present in all 5 sites (Apache-2.0) |
| Secret scan (`sk-`, `gsk_`, `otari-`, `sk-ant-`, key variable assignments, `hf_`, `AIza`) | 0 real keys. Hits are only names in comments, the runtime's `"sk-ant-"` prefix list, and the fake `sk-wrong-bogus-key-12345` in `tests/bad-key.test.mjs` |
| Public repo `https://github.com/sivaratrisrinivas/the-rest-of-it` | HTTP 200, visibility public |

## Banned-word scan

Scanned `README.md`, `docs/submission/`, `docs/agentic_websites.md` and the built HTML for `\bfirst\b`, `\bofficial\b` and `AI discovered this`.

- `README.md`, `docs/submission/*.md`, `docs/agentic_websites.md`: 0 hits.
- Built `index.html` of all five sites: 0 hits.
- Elsewhere in built site files (not shown as page text): the guide's instructions in `sites/main/rest_of_it.network.json` and `rest_of_it.hocon` contain the rule `Never say "first", "official" or "AI discovered".`, plus ordinary uses such as "call the New Haven desk first" and code comments saying "first chat message". These are instructions and comments, not claims. No museum quote on the pages uses these words.
- "unofficial" appears on every desk page banner and on the consent cards, as required.

## Done / Missing / At-Risk

| Status | Item | Notes |
|---|---|---|
| Done | Five live sites, Stage 1 checks | 5/5 PASS, 4/4 partner OK, live today |
| Done | Runtime unchanged, licences | runtime diff empty; MIT for our code, Apache-2.0 runtime licence kept |
| Done | Slim README | links all 5 sites, two-step try, local run, tests, docs |
| Done | Devpost draft, 7 sections | `docs/submission/devpost.md` |
| Done | Video script and shot list | `docs/submission/video-script.md`, 232 spoken words |
| Done | Screenshots and architecture diagram | `docs/submission/assets/01` to `06` |
| Done | Directory row | `docs/agentic_websites.md`, not submitted |
| Missing | Demo video on YouTube | Srinivas records and narrates in his own voice, 90–105 s |
| Missing | 5-person, 5-second test | Ask 5 people: "What is this page showing you?" Link: https://the-rest-of-it.pages.dev |
| Missing | Otari account email | Required on Devpost if Otari is used. Fill the placeholder in `devpost.md` |
| At-Risk | Local no-key test suite | Latest run: 13/15 passed. The failing tests drive the AI path with a local mock model and timed out waiting for the consent card. Cause found: the tests wait for `#ns-input` to be enabled, but that input is enabled even before a key is applied, so on a slow run the click happens before the key is saved. Not changed, because Gate 6 does not touch code or tests |
| At-Risk | Q&A drawer shows raw tool JSON | Seen in the local hostile-desk run: the drawer printed raw tool-result JSON over the painting. Check the live AI flow before filming, and close the drawer for the hostile shot |
| At-Risk | Otari default balance | Earlier Gate 5 check with the Otari key got HTTP 402 `Insufficient funds ($0.00)`. Judges who use the default Otari router with a key may hit the same error. Watch without AI works with no key |
| At-Risk | Sites must stay live | Keep all five Cloudflare Pages projects up until at least Tue 19 Jan 2027, 6:30 am IST |

## Disqualifier checklist

| Rule | Status |
|---|---|
| Working public site with agent network JSON, runtime and interface | Done, live |
| Visitor key goes only to the chosen AI provider | Done by design; conformance P6 passed |
| Video under 2 minutes, shows the project in a browser, entrant's own voice, public on YouTube | Script ready; video not recorded |
| No third-party trademarks or copyrighted music in the video | Script says no music or logos |
| Screenshots | Ready |
| Deadline Mon 11 Jan 2027, 9:30 pm IST | On track if submitted Sun 10 Jan 2027 |

## Actions for Srinivas

1. Run the 5-second people test with 5 people.
2. Check the live AI flow with your own key, and see whether the Q&A drawer shows raw JSON.
3. Record the 90–105 s video in your own voice and upload it to YouTube so it is publicly visible.
4. Fill in your Otari account email in the Devpost draft.
5. Submit a rough draft early, and the final by Sun 10 Jan 2027 (IST).
6. Decide whether to fix the flaky local AI-path tests and the raw JSON in the drawer before recording.
