# The Rest of It

Pick a painting that was sawn apart, and the museums' websites put it back together.

A Hieronymus Bosch triptych from about 1500 is now split between museums in Paris, New Haven, Washington and Rotterdam. The middle panel is lost. This project gives each museum's public record its own small agent site, a "desk". The main site asks the desks, and only after the visitor agrees on a consent card for each one. Page code checks every claim before a piece is placed: the model suggests, the code decides.

The desks are unofficial. They are built from each museum's public record and are not run by the museums.

## Live sites

- Main site: https://the-rest-of-it.pages.dev
- Paris desk: https://rest-of-it-paris.pages.dev
- New Haven desk: https://rest-of-it-new-haven.pages.dev
- Washington desk: https://rest-of-it-washington.pages.dev
- Rotterdam desk: https://rest-of-it-rotterdam.pages.dev

No AI key? Use **Watch it without AI** on the main site.

## Run locally

Needs Node.js 22 or newer.

```shell
node scripts/build.mjs --mode=local
node scripts/serve.mjs
```

Main site: http://localhost:8080; desks: http://127.0.0.1:8081 (Paris), :8082 (New Haven), :8083 (Washington), :8084 (Rotterdam).

## Docs

Sources and fact checks: [docs/sources.md](docs/sources.md). Test results: [docs/test-results/](docs/test-results/).

## Licence

Our code is MIT ([LICENSE](LICENSE)). The browser runtime in each site's `runtime/` folder comes unchanged from the [agentic-web starter kit](https://github.com/cognizant-ai-labs/agentic-web) and keeps its own licence in `runtime/LICENSE.txt` (Apache-2.0). Image credits and rights are listed in [docs/sources.md](docs/sources.md).
