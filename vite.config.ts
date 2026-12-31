import { readFileSync } from 'node:fs'
import react from '@vitejs/plugin-react'
import { loadEnv } from 'vite'
import { defineConfig } from 'vitest/config'
import { isSecretKey } from './src/tracking/publicKey.ts'

const { version } = JSON.parse(readFileSync(new URL('./package.json', import.meta.url), 'utf8')) as { version: string }

export default defineConfig(({ mode }) => {
  // Every VITE_ variable is copied into the public website, so check them all.
  for (const [name, value] of Object.entries(loadEnv(mode, import.meta.dirname, 'VITE_'))) {
    if (isSecretKey(value)) throw new Error(`${name} holds a secret Supabase key. Use the publishable key.`)
  }

  return {
    plugins: [react()],
    define: { __APP_VERSION__: JSON.stringify(version) },
    test: {
      environment: 'jsdom',
      include: ['src/**/*.test.{ts,tsx}'],
      setupFiles: ['./src/test/setup.ts'],
      // Keep the tests independent of a developer's .env.local.
      env: { VITE_SUPABASE_URL: '', VITE_SUPABASE_PUBLISHABLE_KEY: '' },
      restoreMocks: true,
      unstubEnvs: true,
      unstubGlobals: true,
    },
  }
})
