import { defineConfig } from 'vitest/config'

/**
 * Solo tests unitarios de funciones puras, bajo src.
 * Los E2E de Playwright viven en tests/e2e (npm run test:e2e).
 */
export default defineConfig({
  test: {
    include: ['src/**/*.test.ts'],
  },
})
