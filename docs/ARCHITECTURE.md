# Architecture

## Runtime Model

- **Client**: Vite 8 SPA with React 19, React Router 7 Data Router, and Tailwind CSS 4 (Zen Editorial Paper/Ink tokens)
- **Static Delivery**: Cloudflare Workers Static Assets (built via `@cloudflare/vite-plugin@2` into `.cloudflare/output`) with `notFoundHandling: 'single-page-application'` and `runWorkerFirst: ['/api/*']` — **zero Worker requests** for `/`, `/guide`, `/about`, and all static assets
- **Edge API**: Ultra-lean Hono Worker (`worker/index.ts`) exposing only `GET /api/brief?lang=zh|en` and `GET /api/healthz`
- **Upstream Briefs**:
  - `zh`: Self-hosted `60s` Worker via Cloudflare Service Binding (`SIXTY_S_API`) with optional external URL override and silent static mirror fallback (`jsDelivr` → `GitHub Raw`, Shanghai date offsets `0/-1/-2`)
  - `en`: BBC Top Stories RSS with silent fallback to NPR Top News RSS through `worker/safe-fetch.ts` (HTTPS-only SSRF validation) and bounded `1 MiB` streaming XML parsing (`worker/rss.ts`)
- **User State**: 100% browser `localStorage` (`src/lib/lab-storage.ts`) — lab preferences, 40-entry Feel Check comfort log, language/theme preferences, and client-side brief cache. Zero authentication, zero KV, zero Durable Objects, zero ads.

## Three-Tier Brief Caching (Cloudflare Free Plan Scaling)

1. **Browser `localStorage` Cache** (`src/lib/brief-client.ts`):
   - `zh` 60s brief is cached per Shanghai calendar day (up to 6 hours)
   - `en` BBC/NPR brief is cached for 30 minutes
   - Repeat page loads, fullscreen toggles, and multiple 3-minute micro-breaks per day trigger **0 Worker requests**
2. **Browser HTTP Cache** (`Cache-Control`):
   - Primary upstream responses emit `public, max-age=900, s-maxage=1800, stale-while-revalidate=3600`
   - Healthy mirror fallbacks (`jsdelivr`, `github-raw`, `npr-rss`) emit `public, max-age=300, s-maxage=600, stale-while-revalidate=1800`
3. **Cloudflare Edge Cache API + Isolate Memory Cache**:
   - Keyed by real request origin (`https://<host>/api/brief?lang=zh|en`) and written asynchronously via `ctx.waitUntil`
   - Isolate LRU cache stores plain serialized values with a 1-hour stale-while-error grace window (strictly isolated per `workerd` `IoContext`, with zero cross-request shared I/O Promises)

## Project Layout

- `cloudflare.config.ts`: Typed Cloudflare CLI (`cf`) Worker, route, binding, and asset configuration
- `src/data/authority-exercises.ts`: Verified bilingual 7-drill clinical dataset & 20 HTTPS citations
- `src/lib/routine-engine.ts`: Pure 190-second deterministic state machine & rotated zero-clip geometry
- `src/lib/motion-demos.ts`: Photorealistic 6×4 WebP filmstrip manifest & phased stage-first preloader (4 core drills, ~457 KB total)
- `src/hooks/use-routine-clock.ts`: React 19 StrictMode-pure RAF clock hook isolating 60fps timing from chrome subtrees
- `src/lib/lab-storage.ts` & `src/lib/brief-client.ts`: Local preferences, Feel Check log, and client brief cache
- `src/lib/sound-cues.ts` & `src/lib/pip-companion.ts`: Zero-asset Web Audio chimes & Zen Editorial Document PiP timer
- `src/components/lab/`: `NeckLabStage`, `LabTopBar`, `LabFooter`, `LabDialogs` (lazy), `MotionDemoPlayer`, `TransitionMotionDemo`, `ChinTuckDemoPlayer`, `ScapularRetractionDemoPlayer`, `PostureFigureSvg`, `SourceCitationDialog`
- `src/components/guide/` & `src/components/about/`: `/guide` and `/about` views
- `worker/`: `index.ts`, `brief.ts`, `rss.ts`, `safe-fetch.ts`, `rate-limit.ts`
- `tests/unit/`, `tests/worker/`, `tests/e2e/`: Unit, real `workerd`, and Playwright smoke tests
