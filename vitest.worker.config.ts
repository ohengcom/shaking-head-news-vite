import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { cloudflareTest } from '@cloudflare/vitest-plugin'
import { defineConfig } from 'vitest/config'

const rootDir = path.dirname(fileURLToPath(import.meta.url))
const pkg = JSON.parse(fs.readFileSync(path.join(rootDir, 'package.json'), 'utf8')) as {
  version: string
}
const isWindows = process.platform === 'win32'

export default defineConfig({
  ...(isWindows ? { cacheDir: 'C:/temp/shaking-head-news-vite/vitest-worker-cache' } : {}),
  define: {
    __APP_VERSION__: JSON.stringify(pkg.version),
  },
  plugins: [
    cloudflareTest({
      main: './worker/index.ts',
      miniflare: {
        compatibilityDate: '2026-12-30',
        serviceBindings: {
          SIXTY_S_API: (request: Request) => {
            const { pathname } = new URL(request.url)

            if (pathname === '/v3/60s') {
              return Response.json({
                date: '2026-12-30',
                dayOfWeek: '星期三',
                lunarDate: '丙午年十一月廿二',
                tip: '每半小时做一次 3 分钟温和微休息，护颈又护眼。',
                url: 'https://60s.oheng.com/v3/60s',
                news: [
                  '1、多地推进冬季供暖与电网保供，保障居民温暖过冬',
                  '2. 我国新建高速铁路运营里程持续刷新纪录',
                  '3、国产大飞机航线网络进一步拓展至更多国内枢纽机场',
                  '4. 人工智能与开源硬件生态在工业场景加速落地',
                ],
              })
            }

            return new Response('Not Found', { status: 404 })
          },
        },
      },
    }),
  ],
  test: {
    include: ['tests/worker/**/*.{test,spec}.ts'],
    isolate: true,
    reporters: ['default'],
  },
  resolve: {
    alias: {
      '@': rootDir,
    },
  },
})
