# Roadmap

## Completed — Desktop Neck Lab v2 (`2026.12.30`)

- Full alignment with the Google Cloud edition's **Desktop Neck Lab v2** direction (`/`, `/guide`, `/about`, bilingual `/api/brief`)
- Cloudflare Free Plan scale optimization: `0` Worker requests for static pages, 3-tier brief caching (`localStorage` + HTTP + Edge Cache API), `SIXTY_S_API` Service Binding + static mirror & BBC/NPR RSS fallbacks
- Complete retirement of legacy Auth, Durable Objects, KV, Pro flags, AdSense, and ICP footer

## Future Ideas (Optional & Zero-Bloat)

- Optional static JSON publishing via Cron Trigger + R2 custom domain if traffic approaches >100k DAU
- Additional curated bilingual public brief feeds (opt-in inside Briefs drawer)
- Offline PWA service worker caching for air-gapped desk breaks
