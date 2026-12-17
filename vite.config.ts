import { loadEnv } from 'vite'
import { defineConfig } from 'vitest/config'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import path from 'node:path'
import { resolveBasePath } from './scripts/base-path.mjs'

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '')
  const apiUrl = (process.env.VITE_API_URL ?? env.VITE_API_URL ?? '').trim()
  const basePath = process.env.VITE_BASE_PATH ?? env.VITE_BASE_PATH

  if (mode === 'production' && !apiUrl) {
    throw new Error(
      'VITE_API_URL is required for a production build. Set it to the backend origin, or to / when the API is served from the same origin.',
    )
  }

  return {
    // GitHub Pages serves the app under /AJ-Platform-Frontend/. S3 + CloudFront
    // serves it from /, so deploy-aws.yml sets VITE_BASE_PATH=/.
    base: resolveBasePath(basePath),
    plugins: [react(), tailwindcss()],
    resolve: {
      alias: {
        '@': path.resolve(import.meta.dirname, './src'),
      },
    },
    test: {
      environment: 'happy-dom',
      setupFiles: ['./src/test/setup.ts'],
      env: {
        VITE_API_URL: 'http://api.test',
      },
    },
  }
})
