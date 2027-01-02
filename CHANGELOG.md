# Changelog

All notable changes to Shaking Head News will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.0.0/).
Release versions use the date-based `YYYY.M.D` format.

## [Unreleased]

## [2027.1.3] - 2027-01-02 (Best-Practice Hardening, Architecture Refactor & Asset Slimming)

### Security & Reliability

- **Worker `IoContext` Isolation & Throttled Refresh Fix (`worker/brief.ts`, `worker/index.ts`)**: Removed cross-request module-level `inFlight` Promise coalescing (preventing `workerd` cross-request I/O errors and `forceRefresh` shadowing), routed throttled `refresh=1` requests through warm Edge Cache without extending stale TTLs, added structured JSON fallback warnings with a bounded 10s mirror deadline, and guarded `executionCtx.waitUntil`.
- **Full Strict CSP & API Hardening (`public/_headers`, `public/theme-init.js`, `worker/index.ts`)**: Extracted pre-paint theme script into `/theme-init.js`, enforced full `Content-Security-Policy` (`default-src 'self'; script-src 'self'; ...`), added `display-capture=()` to `Permissions-Policy`, and mirrored full security headers on `/api/*`.
- **Rate Limiter, URL Sanitizer & Runtime Guards (`worker/rate-limit.ts`, `worker/rss.ts`, `src/lib/utils.ts`, `src/components/runtime-recovery.tsx`)**: Normalized IPv6 clients to `/64` with 75% batch eviction, hoisted singleton `XMLParser`, rejected malformed/credentialed `//` URLs, prevented reload loops when `sessionStorage` is blocked, fixed Chromium dropped-`onend` voice gating (`voice-guidance.ts`), chained `AudioContext.resume()` before scheduling chimes (`sound-cues.ts`), and handled negative clock skew in `lab-storage.ts`.

### Performance & Engineering

- **Font & Asset Slimming (`src/main.tsx`, `public/icons/`)**: Scoped `@fontsource-variable/noto-sans` to `latin.css` and dropped the ~4.7 MB eager CJK webfont bundle in favor of native OS CJK UI stacks; compressed `ytkxw.png` (`356.6 KB → 86.3 KB`) + added `192×192` maskable icon; replaced default `package.json` imports with compile-time `__APP_VERSION__`.
- **Modular `NeckLabStage` & React 19 Purity (`src/hooks/use-routine-clock.ts`, `lab-top-bar.tsx`, `lab-footer.tsx`, `lab-dialogs.tsx`)**: Extracted pure `useRoutineClock`, memoized header/footer chrome to eliminate 60fps full-tree re-renders, lazy-loaded dialogs and demo players, prioritized Stage 1 preloading, aligned Document PiP styling to Zen Editorial tokens (zero `innerHTML`), split `tsconfig.app.json`/`tsconfig.worker.json`, enabled `@typescript-eslint/no-floating-promises`, hardened GitHub Actions workflows, and synchronized clinical copy to `±45° / 190s`.

## [2027.1.2] - 2027-01-01 (Stage 1 Neck Rotation & Stage 4 Lateral Tilt Photorealistic Studio Demos)

### Added

- **Symmetrical Front-View Studio Demos (`neck-rotation` & `lateral-tilt`)**: Added 24-frame 6×4 `480×270` WebP filmstrips, posters, and frozen peak stills under `public/media/demos/` (~102 KB and ~97 KB each, 0 Worker requests) compiled from silent closed-mouth Veo 3.1 studio clips using the same instructor reference.
- **Transition-Guided Studio Player & Static Settled Companion (`src/components/lab/transition-motion-demo.tsx`)**: Renders smooth mirrored (`left`/`right`) front-view studio guidance with translucent biomechanical HUD overlays during the 4s turn/tilt cue and 3s centering unwind (while reading text stays safely hidden), paired with a calm, strictly static peak-hold studio reference card beside the settled reading card during the 10s holding phase (with mathematical zero-overlap margin gating).

## [2027.1.1] - 2027-01-01 (Photorealistic Studio Form Demos · Breath-Synced WebP Filmstrips)

### Added

- **Photorealistic Studio Motion Demo Engine (`src/lib/motion-demos.ts`, `src/components/lab/motion-demo-player.tsx`)**: Compiled 24-frame (6×4, `480×270` 16:9, ~101–117 KB each) WebP filmstrips, posters, and `✓ Right` / `✗ Avoid` studio thumbnails under `public/media/demos/` (0 Worker requests, `Cache-Control: public, max-age=31536000, immutable`). Renders via a deterministic breath-synced `<canvas>` player that scrubs forward on exhale, locks at peak form during hold, reverses smoothly on inhale, snaps to 2 key frames under `prefers-reduced-motion`, preloads lazily only once a break starts, and falls back gracefully offline.
- **Unit Test Coverage (`tests/unit/motion-demos.test.ts`)**: Deterministic coverage for filmstrip manifest invariants, exhale/inhale frame monotonicity, peak hold locking, reduced-motion key-frame snapping, and out-of-range clamping.

### Changed

- **Stage 2 (`ChinTuckDemoPlayer`) & Stage 3 / 4 (`ScapularRetractionDemoPlayer`)**: Replaced vector stick-figure silhouettes with photorealistic studio motion guides paired with calibrated translucent biomechanical HUD overlays (ear–shoulder plumb line, eye-level rail, thoracic midline, anti-shrug cues) and photorealistic right-panel `✓ Right` vs `✗ Avoid` form cards.

## [2026.12.31] - 2026-12-31 (Desktop Neck Lab v2.1 · Voice, Animations, ±45° Tilt & Zero-Camera Footer)

### Added

- **Bilingual Web Speech Voice Guidance (`src/lib/voice-guidance.ts`)**: Calm, zero-asset zh/en spoken coaching with natural/neural voice ranking, body-sensation wording, Settings sample test button, header/footer voice toggles, and rAF speech-end clock gating (never cuts off mid-sentence, bounded by safety deadlines).
- **Biomechanical Form Animation Players**: Synchronized SVG animation players for Stage 2 (`ChinTuckDemoPlayer`, side-profile horizontal retraction with ear-shoulder plumb line & eye-level rail) and Stage 3 / swappable Stage 4 (`ScapularRetractionDemoPlayer`, posterior view inward-downward glide & posture check).
- **Full-Width Editorial Footer & Zero-Camera Privacy Verification Dialog**: Dedicated `lab-footer` bar with prominent `Zero Camera` privacy shield and verifiable `Permissions-Policy: camera=(), microphone=(), geolocation=()` / `CSP: frame-ancestors 'none'` dialog.

### Changed

- **±45° 4-Item Side-Tilt Default & 190s Pacing**: Updated default reading mode to `classic_tilt` at `±45°` (adjustable `10°–45°`, 4-item compact tilted card, zero-clip rotated bounding-box geometry up to `45°`, static snap with zero CSS rotation transition while reading text is visible), bumped preferences key to `shn_cf_lab_prefs_v3`, and aligned routine pacing to `190s`.
- **Self-Hosted Variable Fonts & Paper Typography**: Switched from `@fontsource/manrope` to `@fontsource-variable/noto-sans`, `@fontsource-variable/noto-sans-sc`, and `@fontsource/ibm-plex-mono` with layered warm paper elevation tokens (`shn-paper-canvas`, `shn-editorial-sheet`, `shn-num`, `shn-trim-text`, `shn-kbd`) and `text-scale: scale`.

## [2026.12.30] - 2026-12-30 (Desktop Neck Lab v2 · Cloudflare Free Plan Scale Rebuild)

### Added

- **Desktop Neck Lab v2 (`/`)**: Full-viewport `100dvh` Zen Editorial fixed-reference 3-minute neck & eye micro-break studio (`prep` → gentle left/right neck turns → Chin Tuck & scapular retraction with breathing halo → swappable stage 4 release drill → 20s true eyes-off-screen far gaze → local Feel Check), multi-item settled reading cards, `0° Level` vs `10°–20° Classic Tilt` static comparison mode (with zero transform animation while reading text is visible), `F` fullscreen mode, zero-asset Web Audio chimes, and Document PiP floating reminder companion (with 25m / 30m selector and active-break countdown pause).
- **Bilingual Science Guide (`/guide`)**: Complete zh/en 7-exercise reference library, 4 intentionally excluded high-risk movements, 5 red-flag warnings (`#red-flags`), OSHA/AOA desk ergonomics checklist, and 20 deduplicated strict-HTTPS official clinical references.
- **High-Capacity Bilingual Brief API (`GET /api/brief?lang=zh|en`) & Health Check (`GET /api/healthz`)**: Serves Chinese daily 60s brief via `SIXTY_S_API` Service Binding with automatic `jsDelivr` / `GitHub Raw` static mirror fallbacks, and English BBC Top Stories RSS with silent NPR Top News RSS fallback through HTTPS SSRF validation and bounded streaming XML parsing.

### Changed

- **Cloudflare CLI (`cf`) & `@cloudflare/vite-plugin` v2 Full Migration**: Migrated from `wrangler.jsonc` / `wrangler` to official Cloudflare CLI (`cf@^1.4.0`), typed `cloudflare.config.ts`, and `@cloudflare/vite-plugin@^2.0.0` (`.cloudflare/output` prebuilt deployment); updated CI/CD workflows to `npx cf deploy --prebuilt`.
- **Cloudflare Free Plan Scale Architecture**: Narrowed `assets.runWorkerFirst` to `['/api/*']` so `/`, `/guide`, `/about`, and all assets consume **0 Worker requests** (free & unlimited); added 3-tier brief caching (browser `localStorage` daily/TTL cache + HTTP `Cache-Control` + real-origin Cloudflare Edge Cache API + isolate single-flight cache), `CF-Connecting-IP` refresh rate limiting, 30s per-lang refresh cooldown, `workersDev: false`, and tuned `observability.headSamplingRate` to `0.25`.
- **Lean Runtime & CI/Deploy Simplification**: Dropped `better-auth`, `framer-motion`, `zustand`, `zod`, `wrangler`, and unused Radix primitives; simplified `.github/workflows/deploy-cloudflare-workers.yml` to require only `CLOUDFLARE_API_TOKEN` and `CLOUDFLARE_ACCOUNT_ID`.

### Removed

- Retired Wrangler (`wrangler.jsonc`, `worker-configuration.d.ts`), Better Auth OAuth, `UserCoordination` SQLite Durable Object (`exports.durableObject({ state: 'deleted' })` tombstone), `APP_SETTINGS_KV` binding, Pro preview gating, legacy hot-list/RSS/OPML/stats routes, Google AdSense, `/ads.txt`, and footer ICP line.

## [2026.12.27] - 2026-12-27

### Added

- **Full Self-Hosted `vikiboss/60s` Worker & Service Binding**: Added `.github/workflows/deploy-60s-worker.yml` to build and deploy the standalone full `vikiboss/60s` (`60s`) Worker from a fork (`ohengcom/60s`) onto Cloudflare Workers and bound it to `shaking-head-news-vite` via Cloudflare Service Binding (`SIXTY_S_API`), eliminating dependency on the rate-limited/challenged `60s.viki.moe` public demo host while keeping upstream updates one click away.
- **Configurable Upstream Override (`HOT_LIST_API_BASE_URL`)**: Added `lib/api/sixty-s-client.ts` so self-hosters running an external 60s API instance (v3 or legacy v2) can override the upstream base URL without modifying code.
- **Hot-List Unit Tests & Worker Service-Binding Fixtures**: Added `tests/unit/lib/hot-list.test.ts` and wired deterministic `SIXTY_S_API` fixtures into `vitest.worker.config.ts`.

### Changed

- **Hot-List & AI News v3 Client Upgrade**: Upgraded `lib/api/hot-list.ts` and `lib/api/daily-news.ts` to `/v3` endpoints (`zhihu`, `douyin`, `weibo`, `bili`, `baidu/hot`, `toutiao`, `history`, `quark`, `it-news`, `ai-news?all=true`, `60s`) with `limit=30`, backward-compatible `/v2` envelope parsing, non-empty cache guards, and forced refresh propagation (`forceUpdate=true`).
- **Preset Channels Refresh**: Replaced the upstream-retired Xiaohongshu (`rednote`) hot-list source with live IT Home (`it-news` / IT之家) and fixed `SettingsPanel` enabled source counting and keyboard reordering when legacy/hidden source IDs exist.
- **Documentation & Version Alignment**: Bumped package and documentation versions to `2026.12.27`, updated `docs/TESTING.md`, `docs/SETUP.md`, `docs/CURRENT_TEST_PLAN.md`, `docs/ARCHITECTURE.md`, `docs/DEPLOYMENT.md`, and `docs/CLOUDFLARE_DEPLOYMENT.md`, and marked `docs/CLOUDFLARE_AUDIT_REMEDIATION.md` as a historical `2026-10-27` archive.

## [2026.12.26] - 2026-12-26

### Added

- **Per-User SQLite Durable Objects (`UserCoordination`)**: Refactored coordination storage to colocate each user's settings, custom RSS sources, daily statistics, and per-user rate limits inside a single `user:<encodedUserId>` SQLite Durable Object, with batched `readMany` queries for 30-day statistics summaries and a bounded 16-shard pool for ephemeral Better Auth tokens.
- **Worker Runtime DO Tests**: Added `tests/worker/user-coordination.worker.test.ts` validating exact string round-trips, multi-step counters, rate limiting, batched SQLite reads, and one-time legacy KV imports inside `workerd`.
- **Responsive Mobile Navigation & Accessibility**: Added a mobile header navigation menu, skip-to-content link, `aria-current="page"` navigation states, accessible table headers/captions in feature comparisons, `#terms` and `#privacy` sections on `/about`, and a modal confirmation dialog for RSS source deletion.

### Fixed

- **Durable Object Serialization & Rate Limiting**: Fixed double-JSON stringification in `UserCoordination` `set`/`get`/`increment`/`rateLimit` that previously corrupted OAuth state lookups and produced `NaN` counters on consecutive rate-limit checks, and guarded lazy KV imports against concurrent RPC writes.
- **Pro Entitlement Consistency**: Switched `hasProSubscription()` to read through `readUserDoc()` instead of eventual-consistent KV, eliminating `403` mismatches immediately after toggling Pro.
- **Free Plan Quota Protection**: Removed steady-state KV mirror writes on every document update (preserving the 1,000 writes/day KV Free plan limit), added `kv_imports` tracking to eliminate repeated KV misses, and disabled guest rotation telemetry requests.
- **Rotation Telemetry Queue & bfcache**: Capped single-step and batch rotation durations below the 3,600s server limit to prevent retry queue deadlocks, and replaced `beforeunload` beacons with `fetchLater()` / `visibilitychange` `keepalive` delivery.
- **Home Refresh & Client Settings Cache**: Connected `RefreshButton` on the home feed directly to `/api/feed/home?refresh=1` without full page reloads, wired `settings-cache` invalidation/priming across settings and language updates, fixed `ThemeToggle` on dark system themes, and fixed negative-UTC date label shifts in `StatsChart`.
- **SSRF & Input Hardening**: Enforced `assertSafeExternalUrl` during OPML imports, added runtime Zod input validation on `POST /api/rss`, expanded IPv4/IPv6 reserved range checks and redirect-limit enforcement in `safeFetch`, required verified email claims before cross-provider account linking, and rejected `Sec-Fetch-Site: same-site` cross-subdomain state mutations.

### Changed

- **Pro-Only Custom RSS**: Scoped custom RSS management and home custom feed tabs exclusively to the Pro tier across backend APIs (`403 Forbidden`), feature flags, and UI prompts, while preserving user-configured feed names on aggregated items.
- **Dependencies & UI Primitives**: Upgraded Vite 8.4, Wrangler 4.177, Vitest 5.1, `@cloudflare/vitest-plugin` 1.13, `@cloudflare/vite-plugin` 1.72, Better Auth 1.7.32, Hono 4.13.28, Framer Motion 15, Radix UI primitives, Tailwind CSS 4.3.5, and ESLint 10.17 (0 `npm audit` vulnerabilities), and modernized all `components/ui/*` primitives to React 19 direct `ref` props and `data-slot` attributes.
- **Deployment Workflow**: Updated `deploy-cloudflare-workers.yml` to sync all configured Worker runtime variables and secrets atomically via `wrangler secret bulk`.

## [2026.10.27] - 2026-10-27

### Added

- **Workers Observability & Distributed Tracing**: Enabled `observability.traces` in `wrangler.jsonc`
  with sample rate tuning and structured JSON logging in Worker runtime error handlers.
- **Background Execution via `ctx.waitUntil`**: Injected `ExecutionContext` into `RequestContext` so
  edge cache writes and background tasks execute via `ctx.waitUntil` without delaying HTTP responses.
- **Defense-in-Depth Security Headers on Worker Routes**: Attached `X-Content-Type-Options: nosniff`,
  `Referrer-Policy`, `X-Frame-Options: SAMEORIGIN`, and `Permissions-Policy` to Worker-rendered HTML
  and API responses (`run_worker_first`), complementing the static asset headers in `_headers`.
- **SSRF Protection**: Added `safeFetch` in `lib/utils/safe-fetch.ts` to strictly validate and
  follow user-supplied RSS feed URLs, blocking private/reserved IPv4/IPv6 networks, cloud
  metadata addresses, non-standard ports, and embedded credentials before opening outbound connections.
- **Self-Hosted Typography**: Bundled `@fontsource/manrope` locally and eliminated remote Google Fonts
  connections, providing offline-capable typography and fast first paint in restricted networks with
  graceful Chinese system font fallbacks.
- **Rotation Quick Bar**: Added a floating quick-control capsule (`RotationQuickBar`) with pause/resume,
  level-angle reset, and a global keyboard shortcut (`Space`) that ignores form inputs and modal dialogs.
- **Skeleton Loading**: Added Radix-styled `Skeleton` and `NewsListSkeleton` components to render
  high-fidelity placeholder animations before home feed data is hydrated.
- **Edge Caching for Hot Lists**: Connected upstream hot lists (`60s.viki.moe`) to the Cloudflare Cache API
  (10-minute TTL) alongside isolate-level caching to protect external APIs from redundant requests.
- **Web App Manifest & Crawlers**: Added `manifest.webmanifest` for mobile PWA home-screen installations,
  `robots.txt`, and `sitemap.xml`.
- **Security Headers for Static Assets**: Added `public/_headers` specifying `nosniff`, `Referrer-Policy`,
  and `Permissions-Policy`, plus immutable long-term caching for hashed `/assets/*`.

### Fixed

- **Auth Session Reliability**: Configured `cookieCache` (`maxAge: 300`) in Better Auth to mitigate
  Cloudflare KV eventual consistency propagation delays across edge colos and reduce KV session read spikes.
- **RSS Data Safety**: Invalid stored RSS sources are now skipped individually instead of
  collapsing the whole list, and read-modify-write flows use a strict storage read so a
  transient KV failure can no longer persist an empty list over stored sources.
- **Rate Limiting**: Rate-limited API calls now return `429` via `RateLimitError` instead of
  a generic `500`/`400`, and settings API errors keep their real status codes.

### Changed

- **Dependencies**: Refreshed all dependencies to current releases, including
  React 19.3, Vite 8.3, Wrangler 4.131, Better Auth 1.7 (whose secondary storage
  contract now includes `getAndDelete`/`increment`), Zod 4.6, Hono 4.13,
  Framer Motion 13, and `@cloudflare/workers-types` 5. TypeScript 7 and Vitest 5
  are intentionally deferred: `typescript-eslint` currently supports TypeScript
  `<6.1.0`, and `@cloudflare/vitest-pool-workers` peers Vitest `^4.1.0`.
- **Free Tier Sustainability**: Rotation reporting and stats reads use an in-memory rate
  limiter instead of KV-backed counters, halving KV writes for the hottest paths.
- **Subrequest Budget**: `getSummaryStats` reads a single 30-day window instead of three
  ranges; custom RSS fetches are capped at 30 enabled sources with one attempt each; hot
  list upstreams are cached for 5 minutes and all upstream fetches carry timeouts.
- **OPML Import**: Uploads above 512 KB are rejected with `413` before parsing.
- **Frontend**: `LazyMotion` now wraps the app root with strict mode, settings drag-reorder
  uses native HTML5 drag-and-drop, and an inline pre-paint script applies the persisted
  theme to remove the dark-mode flash.
- **Tooling**: Vitest cache directories are Windows-conditional (CI keeps its default),
  Worker tests run as a dedicated CI job on pull requests, and the unused `IMAGES` binding
  was removed from `wrangler.jsonc`.

### Removed

- **Dead Code**: Removed the unused trending pipeline, `refreshNews`, `refreshRSSFeed`,
  `checkDailyGoal`, several unused error/validation helpers, duplicate default settings,
  and the conflicting `.commitlintrc` config.

## [2026.7.3] - 2026-07-03

### Changed

- **Dependencies**: Updated the active React, Vite, Cloudflare, Hono, Radix, Vitest, Wrangler, and supporting packages to current compatible releases.
- **Routing**: Migrated the SPA entry from `BrowserRouter` route rendering to React Router 7 Data Router with lazy route modules and a route-level error boundary.
- **Testing**: Stabilized the Vitest jsdom environment with explicit storage mocks and moved the Vitest cache under `C:/temp/shaking-head-news-vite/vitest-cache`.

### Fixed

- **Security**: Resolved npm audit findings by upgrading vulnerable Hono and Vite ranges.
- **OPML Import**: Replaced regex-based OPML outline parsing with `fast-xml-parser`, added nested-outline support, and skipped duplicate URLs within the same import.
- **Unit Tests**: Fixed storage-related jsdom failures in settings and stats component tests.

## [2026.6.2] - 2026-06-02

### Added

- **Home First Paint**: Added Cloudflare Worker-first home HTML handling that can inline cached home feed data into the initial document.
- **Metadata**: Added favicon, shortcut icon, and Apple touch icon metadata using the existing app icon.

### Changed

- **Footer Compliance**: Updated the ICP display text to `沪ICP备2022000575号` while keeping the MIIT link unchanged.
- **Rotation Visibility**: Continuous random rotation now enforces an 8-degree minimum target angle and an 8-degree minimum delta between consecutive angles.
- **Cloudflare Caching**: Cached the public home feed endpoint with Cloudflare Cache API and reused valid snapshots before falling back to browser API loading.
- **Build Output**: Scoped custom Vite vendor chunking to the client build so Worker server dependencies stay in a deployable bundle.

### Fixed

- **Cloudflare Deploy**: Fixed Worker deployment validation failures caused by Worker-side vendor chunk splitting.
- **Home Load Latency**: Reduced first-load home feed delay by avoiding the initial browser `/api/feed/home` request when the HTML already contains a matching inline snapshot.

## [2026.6.1] - 2026-06-01

### Changed

- **Cloudflare Runtime**: Removed global Worker environment bridging in favor of request-scoped context access for bindings and auth configuration
- **Tooling**: Added Cloudflare Workers Vitest coverage to the standard validation flow and fixed Knip unused-dependency checks for Worker test modules
- **Build Output**: Split React, UI, and vendor chunks with Rolldown to keep the initial client entry below the default Vite warning threshold
- **Compatibility**: Updated the Worker compatibility date to `2026-06-01` and regenerated Worker binding types

### Fixed

- **RSS Safety**: Added timeout and bounded streaming reads for custom RSS feeds to avoid buffering unbounded upstream responses

## [2.3.2] - 2026-05-09

### Changed

- **Project Packaging**: Reworked README, contribution docs, roadmap, issue templates, and social metadata to improve first-time evaluation
- **Product Language**: Replaced health-outcome wording with posture-break and gentle-reminder language
- **Runtime Surface**: Cleaned the project surface so the active stack is presented as Vite SPA + Cloudflare Worker only
- **Environment Variables**: Removed public-variable fallback aliases and standardized on `VITE_*` for client-exposed build config
- **Tooling**: Added `npm run check`, `npm run lint:unused`, `npm run test:e2e:smoke`, and `npm run clean`
- **CI/CD**: Updated GitHub Actions to the current npm version, added Knip scanning, upgraded action majors, added Dependabot coverage for GitHub Actions, and fixed the Cloudflare deployment workflow to use the active Vite build path
- **Metadata**: Pointed package homepage metadata to the live Cloudflare deployment

### Removed

- **Framework Residue**: Removed stale client directives, platform ignore files, fallback environment names, and framework-specific runtime recovery checks
- **Unused Dependencies**: Removed direct packages that were only supporting deleted code paths

### Added

- **Preview Assets**: Added production-generated README screenshot and Open Graph image for repository and social previews
- **Security Policy**: Added a vulnerability reporting policy for maintainers and self-hosters

### Fixed

- **Reduced Motion**: Kept the app shell test target stable when reduced-motion mode disables animation wrappers

## [2.3.1] - 2026-03-05

### Changed

- **Version Bump**: Updated package version from `2.3.0` to `2.3.1`
- **README Refresh**: Updated project status, local development guidance, and command usage notes

### Removed

- **Redundant Test File**: Removed machine-specific duplicate test file `tests/unit/actions/stats.test-CNSHNSLI01.ts`
- **Temporary Artifacts**: Removed local debug screenshots (`tmp-*.png`) and regenerated ignored build/test output directories

## [2.3.0 (vite edition)] - 2026-02-25

### Changed

- **Runtime**: Adopted the Vite SPA + Cloudflare Worker runtime model
- **Auth**: Standardized authentication on Better Auth under `/api/auth/*`
- **Build Paths**: Standardized production output under the Cloudflare Workers build path
- **Environment Docs**: Updated `.env.example` to match currently used variables (auth, ads, analytics, monitoring)
- **Project Docs**: Rebuilt core documentation under `docs/` (setup, architecture, deployment, testing, monitoring, known issues)

### Fixed

- **Stale Labels**: Updated About page tech stack label to `Better Auth`
- **Testing Guide Script**: Updated auth env var names in `scripts/start-testing.ps1`

## [2.2.0] - 2026-01-26

### Added

- **Ad Settings**: Pro users can now toggle advertising banners in the settings page (persisted via localStorage)
- **Ad layout**: Implemented sticky, vertically centered sidebars for better ad visibility and user experience

### Changed

- **Rate Limiting**: Relaxed strict rate limits (Std: 300/min, Relaxed: 1000/min) to prevent false positives for active users
- **Layout**: Increased desktop layout spacing (gap-24) to improve visual separation between content and sidebars
- **Cleanup**: Removed redundant machine-specific configuration files and documentation

### Fixed

- **RSS Parsing**: Added strict type safety to V2EX RSS feed parsing to prevent `l.match` crashes
- **AdSense**: Fixed CSP errors and script loading issues by determining Pro status server-side
- **AdSense**: Fixed ad banners persisting after being disabled in settings by hydrating initial Pro status

### Removed

- Redundant duplicate configuration files (`*-CNSHNSLI01*`)

## [2.1.1] - 2026-01-13

### Changed

- **Repository Migration**: Migrated repository from `024812` to `ohengcom` organization
- **Pro Feature**: Pro status now stored in Cloudflare KV-backed settings storage instead of localStorage
- **Pro Unlock**: Added one-click Pro unlock button in settings for testing

### Fixed

- **Pro Status Sync**: Fixed Pro status not updating across shared page surfaces (Header, RSS page, Stats page)
- **BlurredStats**: Fixed stats page showing guest content for Pro users by passing server tier to component
- **SessionProvider**: Added SessionProvider to fix useSession hook errors

## [2.1.0] - 2025-12-01

### Changed

- **Tech Stack Upgrade**: Upgraded to React 19.2.0 and Tailwind CSS 4.1.17
- **Rotation Enhancement**: Increased minimum rotation angle from 5-10 degrees to 8-25 degrees for improved shaking effect visibility

### Fixed

- **Build Configuration**: Removed ignored deployment settings
- **Node Version**: Updated to Node.js 22.x for deployment consistency

## [2.0.0] - 2025-11-13

### Major Rewrite

Complete rewrite from a browser extension to a hosted web application.

### Added

- **Modern Tech Stack**: React 19, TypeScript
- **User Authentication**: OAuth-based sign-in
- **Cloud Sync**: Settings sync via persistent cloud-backed storage
- **RSS Management**: Add, manage, and export custom RSS feeds
- **Statistics Dashboard**: Track rotation activity with charts
- **Health Reminders**: Browser notifications for neck health
- **Internationalization**: Full Chinese and English support
- **Theme Support**: Light, dark, and system theme modes
- **Responsive Design**: Mobile-first, works on all devices
- **Performance**: Optimized assets and code splitting
- **Security**: Rate limiting, input validation, CSP headers
- **Testing**: Unit tests (Vitest), E2E tests (Playwright)
- **CI/CD**: GitHub Actions workflow
- **Monitoring**: Logging and analytics integration

### Changed

- Migrated from browser extension to web application
- Replaced Pinia with Zustand for state management
- Improved UI with Tailwind CSS 4 and Shadcn/ui
- Enhanced accessibility features

### Removed

- Browser extension functionality (now web-only)
- Local-only storage (now supports cloud sync)

## [1.x.x] - Previous Versions

See the original [WAI project](https://github.com/dukeluo/wai) for version 1.x changelog.

---

## Credits

This project is based on the excellent [WAI](https://github.com/dukeluo/wai) project by [@dukeluo](https://github.com/dukeluo).
