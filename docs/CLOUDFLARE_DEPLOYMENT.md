# Cloudflare Deployment Guide (`cf` CLI + `@cloudflare/vite-plugin` v2)

## Target Platform

- **CLI & Config**: Official Cloudflare CLI (`cf`) with typed [cloudflare.config.ts](../cloudflare.config.ts) (fully migrated off Wrangler)
- **Build & Runtime**: Vite 8 + `@cloudflare/vite-plugin@2` writing structured Build Output to `.cloudflare/output` (and auto-generated types in `.cloudflare/types/`)
- **Primary Route**: `sn.oheng.com/*` (`zone: 'oheng.com'`, `workersDev: false`)
- **Bindings**: Only `ASSETS` (Static Assets) and `SIXTY_S_API` (Worker Service Binding to standalone `60s` Worker). No KV namespaces and no Durable Objects required.

## Free Plan Capacity Budget

| Resource                                             | Cloudflare Free Plan Limit | How Desktop Neck Lab v2 Stays Inside It                                                                                                                |
| ---------------------------------------------------- | -------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Static Assets (`/`, `/guide`, `/about`, `/assets/*`) | Free & Unlimited           | `assets.runWorkerFirst` only intercepts `['/api/*']`; page loads consume **0 Worker requests**                                                         |
| Worker Requests                                      | 100,000 / day              | 3-tier brief caching (`localStorage` + HTTP `max-age` + Edge Cache API) keeps steady-state usage to **≤ 1 request / user / day** (~80,000–100,000 DAU) |
| CPU Time                                             | 10 ms / request            | Edge cache hits finish in `< 1 ms` CPU; zero Auth/DO/KV overhead; bounded `256 KiB` JSON / `1 MiB` RSS streaming reads                                 |
| Subrequests                                          | 50 / request               | At most 1–2 upstream fetches per cold PoP cache miss, deduplicated via single-flight `inFlight` Map                                                    |
| Workers Logs                                         | 200,000 / day              | `observability.enabled: true` with `headSamplingRate: 0.25` and `traces.headSamplingRate: 0.1`                                                         |

## Retired Legacy Bindings

The v2 refactor retired the legacy `UserCoordination` SQLite Durable Object (deleted via declarative `exports.durableObject({ state: 'deleted' })` tombstone during the initial v2 rollout) and unbound `APP_SETTINGS_KV`, leaving zero Durable Objects and zero KV usage in production.

## Optional Runtime Variables

No secrets are required to deploy. Self-hosters who do not deploy the bound `60s` Worker can optionally configure:

- `SIXTY_S_WORKER_ENABLED=false` — skip `SIXTY_S_API` and use `jsDelivr` / `GitHub Raw` static mirrors directly
- `SIXTY_S_WORKER_BASE_URL` (or `HOT_LIST_API_BASE_URL`) + `SIXTY_S_WORKER_API_KEY` — point Chinese 60s fetches to an external HTTPS 60s API instance

## Deploy Commands

```bash
npx cf auth whoami
npm run check
npm run deploy:dry-run
npx cf deploy --prebuilt --force
```

GitHub Actions (`.github/workflows/deploy-cloudflare-workers.yml`) builds with Vite, validates with `npx cf deploy --prebuilt --dry-run`, and deploys on pushes to `main` via `npx cf deploy --prebuilt --force` using only `CLOUDFLARE_API_TOKEN` and `CLOUDFLARE_ACCOUNT_ID`. The companion `.github/workflows/deploy-60s-worker.yml` refreshes the bound `60s` Worker weekly.
