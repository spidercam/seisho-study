import { defineConfig } from "@playwright/test";
import config from "./playwright.config";

if (process.env.CI) throw new Error("Use the production export in CI");

export default defineConfig({
  ...config,
  // Reuse the developer's running server. Never serve a stale out/ here.
  webServer: undefined,
  use: { ...config.use, baseURL: "http://127.0.0.1:3847" },
  testIgnore: "**/kougo.spec.ts",
});
