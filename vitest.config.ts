import { fileURLToPath } from "node:url";
import { playwright } from "@vitest/browser-playwright";
import { defineConfig } from "vitest/config";

export default defineConfig({
  resolve: {
    alias: {
      "@tidaltolabs/paging-engine/content-blocks": fileURLToPath(
        new URL("./packages/paging-engine/src/content-blocks.ts", import.meta.url)
      )
    }
  },
  test: {
    projects: [
      {
        extends: true,
        test: {
          name: "unit",
          include: ["packages/*/tests/**/*.test.ts"],
          exclude: ["**/*.browser.test.ts"]
        }
      },
      {
        extends: true,
        test: {
          name: "browser",
          include: ["packages/*/tests/**/*.browser.test.ts"],
          browser: {
            enabled: true,
            headless: true,
            screenshotDirectory: "test-results/vitest",
            provider: playwright(),
            instances: [{ browser: "chromium" }]
          }
        }
      }
    ],
    coverage: {
      provider: "v8",
      include: ["packages/*/src/**/*.{ts,mjs}"],
      reporter: ["text", "json", "json-summary"],
      thresholds: {
        100: true,
        perFile: true
      }
    }
  }
});
