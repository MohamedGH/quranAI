import { defineConfig, mergeConfig } from "vitest/config";
import viteConfig from "./vite.config.js";

export default mergeConfig(
  viteConfig,
  defineConfig({
    test: {
      include: ["firebase-tests/**/*.rules.test.js"],
      environment: "node",
      testTimeout: 30_000,
      hookTimeout: 30_000,
      pool: "forks",
      maxWorkers: 1,
    },
  })
);
