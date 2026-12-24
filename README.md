# The Rest of It

Old paintings were cut up like a family photo split across four houses. Hieronymus Bosch's triptych from around 1500 now sits in four cities: Paris, New Haven, Washington, and Rotterdam. The middle panel is lost. Every museum already published its own clues, yet their pages cannot talk to each other.

The Rest of It puts all four public records back on one table in your browser. Five small static sites ask each other for the missing pieces, and nothing leaves your browser until you click yes on a consent card. The AI reads the messy notes and suggests where each piece goes. Plain code checks every quote word for word, checks the measurements, and decides what lands on screen.

The four city desks are unofficial. I built them from each museum's public record. They are not run by the museums.

**Demo video (1:46):** [Watch on YouTube](https://youtu.be/ReJSLLO_JBs)

![The Rest of It reunited Bosch triptych on the Conservation Table with brass height calipers and museum inventory slips](docs/submission/assets/03-reunited-triptych.png)

## Live sites

- Main site: https://the-rest-of-it.pages.dev
- Paris desk: https://rest-of-it-paris.pages.dev
- New Haven desk: https://rest-of-it-new-haven.pages.dev
- Washington desk: https://rest-of-it-washington.pages.dev
- Rotterdam desk: https://rest-of-it-rotterdam.pages.dev

## Try it in two steps

1. **No AI key:** open the main site and click **Watch without AI**. Say yes on the three consent cards. Paris, New Haven, and Rotterdam slide into place to scale, along with the height check, the 39 cm vs 34.9 cm conflict check, and the "Who says so?" table.
2. **With an AI key:** open **AI key & settings** at the bottom of the page, add your key (Otari is the default; any OpenAI-compatible router works), and click **Ask the other museums**. Then ask your own questions, like "What was in the middle?" or "Do the museums agree?".

Your key goes straight from your browser to the AI provider you picked. There is no server and no database.

## How it works

![Architecture diagram: visitor browser, main site with guide/joiner and consent gate, four independent city desks, and direct BYOK AI provider](docs/submission/assets/06-architecture.png)

## Run locally

Needs Node.js 22 or newer.

```shell
node scripts/build.mjs --mode=local
node scripts/serve.mjs
```

Main site runs on `http://localhost:8080`. Desks run on `http://127.0.0.1:8081` (Paris), `:8082` (New Haven), `:8083` (Washington), and `:8084` (Rotterdam).

Run tests one file at a time with headless Chrome (`playwright-core`, path set via `PW_CORE`):

```shell
node --test --test-concurrency=1 tests/gate1.test.mjs tests/gate3.test.mjs tests/gate4.test.mjs tests/hostile-desk.test.mjs tests/bad-key.test.mjs
```

`tests/live-ai.test.mjs` calls a live model and needs an API key in the environment. When done locally, rebuild for production with `node scripts/build.mjs --mode=prod`.

## Docs

- Sources and fact checks: [docs/sources.md](docs/sources.md)
- Test results and 20-run accuracy suite: [docs/test-results/](docs/test-results/)
- Submission package (Devpost draft, script, screenshots, architecture, audit): [docs/submission/](docs/submission/)
- Directory row for Cognizant's starter list: [docs/agentic_websites.md](docs/agentic_websites.md)

## License

My code is MIT ([LICENSE](LICENSE)). The browser runtime in each site's `runtime/` folder is copied unchanged from Cognizant's [Open Agentic Web starter kit](https://github.com/cognizant-ai-labs/agentic-web) under Apache-2.0 (`runtime/LICENSE.txt`). Image credits and public-domain rights are listed in [docs/sources.md](docs/sources.md).
