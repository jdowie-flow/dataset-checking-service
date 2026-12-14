import { defineConfig } from 'vitest/config'

export default defineConfig({
  test: {
    include: ['src/**/*.test.ts', 'test/integration/**/*.test.ts'],
    // Remove when the first test lands: after that, finding no tests should fail.
    passWithNoTests: true,
  },
})
