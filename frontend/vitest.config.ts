import path from "path";
import { defineConfig } from "vitest/config";

export default defineConfig({
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "./src"),
    },
  },
  test: {
    environment: "jsdom",
    include: ["src/**/*.test.ts"],
    pool: "threads",
    maxWorkers: 1,
    minWorkers: 1,
    restoreMocks: true,
  },
});
