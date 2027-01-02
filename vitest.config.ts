import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vitest/config'

const rootDir = path.dirname(fileURLToPath(import.meta.url))
const pkg = JSON.parse(fs.readFileSync(path.join(rootDir, 'package.json'), 'utf8')) as {
  version: string
}

// Keep the Vitest cache out of the OneDrive-synced workspace on Windows.
// Non-Windows environments (CI) use the default cache location.
const isWindows = process.platform === 'win32'

export default defineConfig({
  ...(isWindows ? { cacheDir: 'C:/temp/shaking-head-news-vite/vitest-cache' } : {}),
  define: {
    __APP_VERSION__: JSON.stringify(pkg.version),
  },
  plugins: [react()],
  test: {
    environment: 'jsdom',
    globals: true,
    setupFiles: './tests/setup.ts',
    environmentOptions: {
      jsdom: {
        url: 'http://localhost:3000',
      },
    },
    include: ['tests/**/*.{test,spec}.{ts,tsx}'],
    exclude: ['node_modules', 'tests/e2e/**', 'tests/worker/**'],
    coverage: {
      provider: 'v8',
      reporter: ['text', 'json', 'html'],
      exclude: [
        'node_modules/',
        'tests/',
        '**/*.config.{js,ts,cjs,mjs}',
        '**/types/**',
        '**/*.d.ts',
      ],
    },
    pool: 'forks',
    isolate: true,
    reporters: ['default'],
  },
  resolve: {
    alias: {
      '@': rootDir,
    },
  },
})
