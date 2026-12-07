import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    coverage: {
      provider: 'v8',
      include: ['src/**/*.ts'],
      exclude: ['src/**/*.test.ts', 'src/testing/**'],
      reporter: ['text'],
      // Money maths: every branch is tested, and CI fails if one stops being (plan Phase 2).
      thresholds: { branches: 100, functions: 100, lines: 100, statements: 100 },
    },
  },
});
