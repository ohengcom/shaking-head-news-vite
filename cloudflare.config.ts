import { bindings, defineConfig, triggers } from 'cf/config'

export default defineConfig({
  worker: {
    name: 'shaking-head-news-vite',
    compatibilityDate: '2026-12-30',
    entrypoint: './worker/index.ts',
    workersDev: false,
    observability: {
      enabled: true,
      headSamplingRate: 0.25,
      traces: {
        enabled: true,
        headSamplingRate: 0.1,
      },
    },
    assets: {
      notFoundHandling: 'single-page-application',
      runWorkerFirst: ['/api/*'],
    },
    triggers: [
      triggers.fetch({
        pattern: 'sn.oheng.com/*',
        zone: 'oheng.com',
      }),
    ],
    env: {
      SIXTY_S_API: bindings.worker({
        worker: '60s',
      }),
      ASSETS: bindings.assets(),
    },
  },
})
