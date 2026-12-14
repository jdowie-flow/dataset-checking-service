import { defineConfig } from 'vitest/config'

export default defineConfig({
  test: {
    include: ['src/**/*.test.ts', 'test/integration/**/*.test.ts'],
    coverage: {
      provider: 'v8',
      // List every source file, so one with no tests shows as 0% and is not left out.
      include: ['src/**/*.ts'],
      reporter: ['text'],
      // Only the checker has a threshold. It is pure logic, so gaps there are real gaps.
      thresholds: {
        'src/checker/**': { statements: 95, branches: 95, functions: 95, lines: 95 },
      },
    },
  },
})
