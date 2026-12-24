# Demo video script: The Rest of It

Draft for review. Nothing has been uploaded.

**Voice: Srinivas narrates in his own non-AI voice.** The Devpost rules say the video must include the entrant explaining the project, not AI generated.

**Target length: about 97 seconds.** Keep it between 90 and 105 seconds. Never reach 2:00.

**Rules for the cut:** show the real live site. Label any sped-up part on screen. No music, no logos, no fake footage. The product is on screen from 0:00.

Record the browser at 1440×900 or larger, fresh profile, zoom 100%. Use **Watch without AI** for the placement shots so no key is needed and nothing depends on a model. Use a bring-your-own-key session only for the question shot, if you want it.

## Shot list and voiceover

| Time | Screen and clicks | Voiceover (spoken) | Words |
|---|---|---|---|
| 0:00–0:10 | Open https://the-rest-of-it.pages.dev. Washington's panel alone on the Conservation Table, empty slots labelled Paris, New Haven, Rotterdam. Hold still. | "This panel is in Washington. Its museum's audio guide says: we are left with many unanswered questions. But the painting was sawn apart, and the rest is in other cities." | 30 |
| 0:10–0:25 | Click **Watch without AI**. The consent slip appears on the table: "Contact Paris desk (unofficial)?". Pause so the site and "Nothing else is sent" are readable. Click **Yes, ask this desk**. | "So we ask the other museums. Each one has its own small agent site, a desk, built from its public record. Before anything is sent, a card asks me. Nothing goes out until I agree." | 35 |
| 0:25–0:55 | Say yes on the New Haven and Rotterdam cards. Paris, New Haven and Rotterdam settle into place with their paper slips. The brass calipers show 92.9 cm and 93 cm. Scroll down slowly to the checks: "58 + 34.9 = 92.9 cm. The other wing is 93 cm. They match." | "Paris has the top of the other wing. New Haven has the bottom. Rotterdam has the outside, split off the back. Each piece is drawn to scale. These desks are unofficial. We built them from each museum's public record, and they are not run by the museums. Now the checks. Paris is 58 centimetres tall. New Haven is 34.9. Together, 92.9. Washington's wing is 93. They match, within a millimetre." | 70 |
| 0:55–1:15 | Stay on the ledger. Show the line "Paris says the Yale piece is 39 cm tall; Yale says 34.9 cm..." and the 5-row "Who says so?" table. Move the cursor down the rows. | "The museums don't agree on everything. Paris says the Yale piece is 39 centimetres tall. Yale says 34.9. We show both. The Who says so table shows which museum links each piece to this painting, and what its own museum says." | 41 |
| 1:15–1:35 | Cut to the local hostile desk test recording (label on screen: "Local test, not on the live site"). Show the two refusals in red: "Not placed: this piece has no place in the layout that can be filled." and "Not placed: that quote is not in the Paris desk (unofficial)'s public record." Then cut back to the live site, the empty gilt middle: "The middle is lost." Hold to the end. | "What if a desk tries to cheat? In a local test, a hostile desk tells the AI to place the middle panel, with a fake quote. The code refuses both. The AI suggests. The code decides. Only code that finds the quote in the museum's record can place a piece. And the middle? It's still lost." | 56 |

**Spoken total: 232 words.** At about 145 words per minute that is about 94 seconds of speech, which leaves a few seconds for clicks and pauses inside a cut of about 97 seconds. If your pace is slower, trim a sentence rather than rush, and never reach 2:00.

## Before recording

- The hostile desk test runs only on our machine. If you record it, the Q&A drawer currently shows raw tool output (JSON) over the painting. Close the drawer before the shot, or crop it, so only the red refusal lines and the unchanged painting are visible. Alternative: skip the hostile shot and use 1:15–1:35 for the live Q&A answers instead.
- Click **Start again** before each take so the table starts with Washington alone.

## YouTube upload (Srinivas uploads himself)

**Title:** The Rest of It: a Bosch triptych put back together by museum agents

**Description:**

A Hieronymus Bosch triptych from about 1500 was sawn apart. Its pieces are now in Paris, New Haven, Washington and Rotterdam, and the middle is lost. The Rest of It asks each museum's record, through its own agent site, and page code checks every claim before a piece is placed.

The desks are unofficial. We built them from each museum's public record. They are not run by the museums.

Live sites:
- Main site: https://the-rest-of-it.pages.dev
- Paris desk: https://rest-of-it-paris.pages.dev
- New Haven desk: https://rest-of-it-new-haven.pages.dev
- Washington desk: https://rest-of-it-washington.pages.dev
- Rotterdam desk: https://rest-of-it-rotterdam.pages.dev

Code: https://github.com/sivaratrisrinivas/the-rest-of-it

Built for the Open Agentic Web Challenge.

**Chapters:**

```
0:00 Washington's panel, alone
0:10 Asking the other museums, with consent
0:25 The pieces come back, and the height check
0:55 Where the museums disagree, and who says so
1:15 A hostile desk is refused; the middle is still lost
```
