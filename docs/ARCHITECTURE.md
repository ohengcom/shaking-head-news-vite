# Architecture

## Runtime Model

- Client: Vite SPA rendered in the browser with React Router 7 Data Router
- API: Cloudflare Worker powered by Hono
- Upstream Hot Lists & AI/IT News: Private self-hosted `sixty-s-api` Worker (`workers/sixty-s-api/`) called via Cloudflare Service Binding (`SIXTY_S_API`), with optional `HOT_LIST_API_BASE_URL` override
- Persistence: Per-user SQLite Durable Objects (`USER_COORDINATION`) with lazy legacy KV (`APP_SETTINGS_KV`) import and fallback
- Auth: Better Auth mounted at `/api/auth/*` (using bounded Durable Object shards for secondary storage)
- Observability: Cloudflare Workers observability enabled in `wrangler.jsonc`

## Request Flow

1. Cloudflare routes `/` through the Worker first via `assets.run_worker_first`.
2. The Worker fetches the SPA HTML from the `ASSETS` binding.
3. If a valid home feed snapshot exists in Cache API, the Worker injects it as `window.__HOME_FEED__` before returning HTML.
4. React Router Data Router handles client-side navigation, lazy route modules, protected route wrappers, and route-level error boundaries after hydration.
5. API calls go to Worker endpoints under `/api/*`.
6. Worker routes delegate to shared logic in `lib/actions/*`.
7. Persistent settings, stats, and Pro-only custom RSS state are colocated in each user's `UserCoordination` SQLite Durable Object, collapsing 30-day statistics reads into a single batched RPC query and consuming zero daily KV write quota in steady state.

## Home Feed Cache

The public home feed is exposed at `/api/feed/home?locale=zh|en`. The Worker stores successful responses in Cloudflare Cache API for one hour with stale-while-revalidate metadata. The browser first checks the inline `window.__HOME_FEED__` snapshot for the active locale and only calls the API when the snapshot is missing, stale for the requested locale, or invalid.

Cache API is edge-local, so a cold region can return static HTML while the Worker warms the feed cache in the background.

## Project Layout

- `src/`: active browser runtime, routes, providers, and Vite entrypoints
- `src/app/App.tsx`: SPA shell plus the React Router Data Router configuration
- `src/styles/globals.css`: active shared stylesheet for the SPA
- `worker/`: Cloudflare Worker entry and HTTP routing
- `workers/sixty-s-api/`: private auxiliary Cloudflare Worker serving `/v3/*` hot-list and AI/IT news feeds over Service Binding (`SIXTY_S_API`)
- `worker-configuration.d.ts`: generated Worker binding types from `wrangler types`
- `components/`: shared UI and feature components used by the SPA
- `lib/actions/`: Worker-side business logic
- `lib/api/*-client.ts`: browser fetch wrappers for Worker APIs
- `lib/server/`: request-context and Worker environment helpers
- `lib/i18n.ts`: local i18n bridge for the active runtime
- `lib/router.ts`: local router helpers built on top of React Router
- `lib/link.tsx`: local link wrapper used by shared components

## Routing

The browser entry creates a single `createBrowserRouter` instance outside the React tree and
renders it with `RouterProvider`. Page routes are lazy-loaded through route modules, while the
shared app shell keeps layout, providers, and posture-rotation behavior centralized.

Settings, stats, and RSS routes still use the local `RequireAuth` wrapper so the product's current
client-side sign-in flow stays unchanged.

## Design Intent

This repository has a single production runtime: `Vite + React Router + Cloudflare Worker`.
Shared code depends on local runtime modules directly so the deployment target stays obvious to
contributors.

## Worker Types

Worker bindings are generated with:

```bash
npm run types:worker
```

Regenerate this file after changing `wrangler.jsonc` or `.env.example`.
