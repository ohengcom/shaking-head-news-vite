# Current Test Plan

## Required Gates

1. Verify Worker APIs still satisfy the browser clients.
2. Verify auth callbacks resolve through `/api/auth/*`.
3. Verify RSS CRUD persists to per-user SQLite Durable Objects (`USER_COORDINATION`) and enforces Pro-tier authorization (`403` for non-Pro members, `401` for guests).
4. Verify preset hot lists and AI/IT news resolve through the `SIXTY_S_API` Service Binding (or `HOT_LIST_API_BASE_URL` override) with `/v3` parsing.
5. Verify SPA routes work with Cloudflare asset fallback.
6. Verify `npm run build` emits both Worker (`dist/shaking_head_news_vite`, `dist/sixty_s_api`) and client (`dist/client`) outputs.
7. Verify the home route can serve inline home feed snapshots after Cache API warmup.
8. Verify ICP footer text, favicon metadata, and visible continuous rotation behavior.
