import { defineConfig } from 'vitest/config';

// Creating a database and running the migrations takes a few seconds the first time.
export default defineConfig({ test: { testTimeout: 30_000, hookTimeout: 60_000 } });
