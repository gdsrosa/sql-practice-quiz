import { defineConfig } from 'vitest/config'

// Kept apart from the main tests because these need Docker.
export default defineConfig({
  test: { include: ['supabase/tests/**/*.db.test.ts'] },
})
