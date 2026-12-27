# Shaking Head News

A tiny news reader that nudges you to break fixed reading posture with gentle page
rotation.

边看新闻，边用轻微页面旋转打断固定阅读姿势。

[![CI](https://github.com/ohengcom/shaking-head-news-vite/actions/workflows/ci.yml/badge.svg)](https://github.com/ohengcom/shaking-head-news-vite/actions/workflows/ci.yml)
[![License](https://img.shields.io/badge/license-MPL--2.0-blue.svg)](LICENSE)
[![Runtime](https://img.shields.io/badge/runtime-Cloudflare%20Workers-f38020)](https://workers.cloudflare.com/)
[![Frontend](https://img.shields.io/badge/frontend-Vite%20%2B%20React-646cff)](https://vite.dev/)
[![Version](https://img.shields.io/badge/version-2026.12.27-2563eb)](CHANGELOG.md)

[Live Demo](https://sn.oheng.com) · [Self-host](#self-host-in-5-minutes) ·
[Roadmap](ROADMAP.md) · [Contributing](CONTRIBUTING.md)

![Shaking Head News home screen](docs/assets/home-screenshot.png)

## Why It Exists

Shaking Head News turns a common habit, reading news while sitting still, into a
low-friction posture break:

- the reading area tilts or rotates gently at configurable intervals
- daily brief, IT news, hot lists, and custom RSS feeds live in one place
- OPML import/export makes it practical for self-hosted personal feeds
- settings, RSS sources, and reading stats live in per-user SQLite Durable Objects (with Cloudflare KV fallback/import)

It is not a medical or treatment tool. The product language is intentionally scoped to
posture breaks, gentle movement prompts, and reducing long stretches of fixed-position
reading.

## Feature Highlights

- Daily brief and IT news aggregation
- Cached home feed data can be inlined into the initial Cloudflare HTML response for faster first paint
- High-fidelity skeleton placeholder loading before feed data is hydrated
- Custom RSS sources and OPML import/export in the self-hosted Pro preview mode, with SSRF protection against internal/reserved networks
- Floating rotation quick bar with one-click pause, angle leveling, and `Space` keyboard shortcut
- Configurable rotation mode, interval, visible minimum angle, font size, and layout density
- Reading activity stats and reminder prompts
- Chinese and English UI with self-hosted typography (`@fontsource/manrope`)
- Light/dark/system themes
- PWA web app manifest, robots.txt, sitemap.xml, and static asset security headers (`_headers`)
- Cloudflare-native API runtime with Hono, KV, Cache API, and Worker-first home HTML handling
- React Router 7 Data Router route modules with lazy page loading and route-level error handling
- Vitest unit tests, Playwright E2E tests, Knip unused-code scanning, and CI

The Pro mode in this repository is a self-hosted feature preview. It does not include
billing. Deployers can wire it to their own entitlement system, keep the preview toggle,
or remove the gated features.

## Tech Stack

- Frontend: Vite 8, React 19, React Router 7 Data Router
- Edge API: Cloudflare Workers + Hono
- Auth: Better Auth
- Storage: Cloudflare Durable Objects (SQLite) + Cloudflare KV
- State: Zustand
- UI: Tailwind CSS 4, Radix UI, Framer Motion (LazyMotion), lucide-react
- Validation: Zod
- Tests: Vitest + Playwright
- Deployment: Wrangler + GitHub Actions

## Self-host In 5 Minutes

Prerequisites:

- Node.js 22+
- npm 11.11+
- A Cloudflare account with Wrangler authenticated

```bash
npm install
cp .env.example .env.local
```

Generate a local auth secret:

```bash
openssl rand -hex 32
```

Set the minimum local variables:

```env
BETTER_AUTH_URL=http://localhost:3001
BETTER_AUTH_SECRET=<your-generated-secret>
```

Create KV namespaces for production and preview:

```bash
npx wrangler kv namespace create APP_SETTINGS_KV
npx wrangler kv namespace create APP_SETTINGS_KV --preview
```

Copy the generated `id` and `preview_id` into `wrangler.jsonc`, then refresh Worker
types:

```bash
npm run types:worker
```

Run locally:

```bash
npm run dev
```

Deploy:

```bash
npx wrangler whoami
npm run check
npm run deploy
```

For OAuth providers, add the relevant IDs to `.env.local` and store private values with
`wrangler secret put` before deploying.

## Project Layout

- `src/main.tsx`: browser entry
- `src/app/App.tsx`: SPA shell and React Router Data Router route config
- `src/styles/globals.css`: shared styles
- `worker/index.ts`: Cloudflare Worker routes, home HTML feed snapshot injection, and API cache handling
- `.github/workflows/deploy-60s-worker.yml`: builds and deploys the standalone full `vikiboss/60s` (`60s`) Worker bound via Cloudflare Service Binding (`SIXTY_S_API`)
- `components/`: shared UI and feature components
- `lib/actions/`: Worker-side business logic
- `lib/api/*-client.ts`: browser fetch wrappers for Worker APIs
- `lib/i18n.ts`, `lib/router.ts`, `lib/link.tsx`: local browser runtime helpers
- `wrangler.jsonc`: Worker, assets, KV, routing, and observability config
- `worker-configuration.d.ts`: generated Worker binding types

Runtime: `Vite SPA + Cloudflare Worker`.

## Common Commands

- `npm run dev`: start local development
- `npm run check`: lint, type-check, unit tests, Worker tests, and production build
- `npm run test:workers`: run Cloudflare Vitest pool tests for the Worker
- `npm run test:e2e:smoke`: run Chromium smoke tests
- `npm run lint:unused`: scan unused files, dependencies, unresolved imports, and duplicates
- `npm run types:worker`: regenerate Worker binding types
- `npm run deploy`: build and deploy with Wrangler
- `npm run clean`: remove local build and test output

## Docs

- [Setup](docs/SETUP.md)
- [Architecture](docs/ARCHITECTURE.md)
- [Testing](docs/TESTING.md)
- [Quick Test Checklist](docs/QUICK_TEST_CHECKLIST.md)
- [Current Test Plan](docs/CURRENT_TEST_PLAN.md)
- [Deployment](docs/DEPLOYMENT.md)
- [Cloudflare Deployment](docs/CLOUDFLARE_DEPLOYMENT.md)
- [Monitoring Quick Start](docs/MONITORING_QUICK_START.md)
- [Known Issues](docs/KNOWN_ISSUES.md)
- [Security Policy](SECURITY.md)

## Good First Issues

Useful contribution areas:

- Add more RSS parser edge-case fixtures
- Improve OPML import validation and error messages
- Add an accessibility pass for reduced motion and keyboard navigation
- Document more Cloudflare deployment variants
- Add screenshots for RSS management, settings, and stats pages
- Expand Playwright coverage for language switching and RSS flows

See [CONTRIBUTING.md](CONTRIBUTING.md) and [ROADMAP.md](ROADMAP.md).

## Credits

- News API source: [vikiboss/60s](https://github.com/vikiboss/60s)

## License

MPL-2.0
