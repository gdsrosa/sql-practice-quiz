import { readFileSync } from 'node:fs'
import react from '@vitejs/plugin-react'
import { loadEnv } from 'vite'
import { defineConfig } from 'vitest/config'
import { isSecretKey } from './src/tracking/publicKey.ts'

const { version } = JSON.parse(readFileSync(new URL('./package.json', import.meta.url), 'utf8')) as { version: string }
// On GitHub, add the commit so events show exactly which release they came from, such as 0.1.0+1a2b3c4.
const commit = process.env.GITHUB_SHA?.slice(0, 7)
const appVersion = commit ? `${version}+${commit}` : version

export default defineConfig(({ mode }) => {
  // Every VITE_ variable is copied into the public website, so check them all.
  const env = loadEnv(mode, import.meta.dirname, 'VITE_')
  for (const [name, value] of Object.entries(env)) {
    if (isSecretKey(value)) throw new Error(`${name} holds a secret Supabase key. Use the publishable key.`)
  }
  // Without these the site would work but silently lose every event, so a deployment must not go ahead.
  if (process.env.REQUIRE_SUPABASE === 'true') {
    for (const name of ['VITE_SUPABASE_URL', 'VITE_SUPABASE_PUBLISHABLE_KEY']) {
      if (!env[name]) throw new Error(`${name} is not set. Add it as a repository variable on GitHub.`)
    }
  }

  return {
    // Relative paths, so the site works under any repository name on GitHub Pages.
    base: './',
    plugins: [react()],
    define: { __APP_VERSION__: JSON.stringify(appVersion) },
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
