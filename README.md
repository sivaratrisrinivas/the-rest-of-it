# The Rest of It

A Hieronymus Bosch triptych from about 1500 was sawn apart and is now split across museums in Paris, New Haven, Washington and Rotterdam. The middle panel is lost. Each museum gets a small agent site, a "desk", built from its public record. The main site asks the desks, and only after the visitor agrees on a consent card for each one. Page code checks every claim before a piece is placed: the model suggests, the code decides.

The desks are unofficial. We built them from each museum's public record. They are not run by the museums.

![The Rest of It — reunited Bosch triptych on the Conservation Table with brass height calipers and museum inventory slips](docs/submission/assets/03-reunited-triptych.png)

## Live sites

- Main site: https://the-rest-of-it.pages.dev
- Paris desk: https://rest-of-it-paris.pages.dev
- New Haven desk: https://rest-of-it-new-haven.pages.dev
- Washington desk: https://rest-of-it-washington.pages.dev
- Rotterdam desk: https://rest-of-it-rotterdam.pages.dev

## Try it in two steps

1. **No key:** open the main site and click **Watch without AI**. Say yes on the three consent cards. Paris, New Haven and Rotterdam slide into place, and the checks and the "Who says so?" table appear below.
2. **With an AI key:** open **AI key & settings** at the bottom of the page, add your key (Otari is the default; any OpenAI-compatible router works), then click **Ask the other museums**. After that you can ask your own questions, such as "What was in the middle?" or "Do the museums agree?".

Your key goes only to the AI provider you picked, straight from your browser.

## How it works

![Architecture diagram: visitor browser, main site with guide/joiner and consent gate, four independent city desks, and direct BYOK AI provider](docs/submission/assets/06-architecture.png)

## Run locally

Needs Node.js 22 or newer.

```shell
node scripts/build.mjs --mode=local
node scripts/serve.mjs
```

Main site: http://localhost:8080. Desks: http://127.0.0.1:8081 (Paris), :8082 (New Haven), :8083 (Washington), :8084 (Rotterdam).

Tests (headless Chrome; uses `playwright-core`, path set by `PW_CORE`):

```shell
node --test --test-concurrency=1 tests/gate1.test.mjs tests/gate3.test.mjs tests/gate4.test.mjs tests/hostile-desk.test.mjs tests/bad-key.test.mjs
```

Run the files one at a time. In parallel they rebuild the same folders and collide. `tests/live-ai.test.mjs` calls a real model and needs a key in the environment.

When you are done, rebuild for the live sites: `node scripts/build.mjs --mode=prod`.

## Docs

- Sources and fact checks: [docs/sources.md](docs/sources.md)
- Test results, including the 20-run accuracy test: [docs/test-results/](docs/test-results/)
- Submission drafts (Devpost text, video script, screenshots, architecture diagram, audit): [docs/submission/](docs/submission/)
- Directory row for the starter's list: [docs/agentic_websites.md](docs/agentic_websites.md)

## Licence

Our code is MIT ([LICENSE](LICENSE)). The browser runtime in each site's `runtime/` folder comes unchanged from the [agentic-web starter kit](https://github.com/cognizant-ai-labs/agentic-web) and keeps its own licence in `runtime/LICENSE.txt` (Apache-2.0). Image credits and rights are listed in [docs/sources.md](docs/sources.md).
