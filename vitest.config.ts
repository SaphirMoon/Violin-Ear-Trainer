import { defineConfig } from 'vitest/config'

export default defineConfig({
  test: {
    include: ['src/**/*.test.ts', 'src/**/*.test.tsx'],
    environment: 'node',
    coverage: {
      provider: 'v8',
      include: ['src/**/*.ts'],
      exclude: ['src/**/*.test.ts', 'src/**/*.d.ts'],
      reporter: ['text', 'html'],
      // NFR-06: exercise logic must stay at >= 80% coverage.
      thresholds: {
        'src/training/**': { lines: 80, functions: 80, branches: 80, statements: 80 },
      },
    },
  },
})
