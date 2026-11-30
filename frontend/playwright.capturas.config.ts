import { defineConfig } from "@playwright/test";
import base from "./playwright.config";

const desktop = { width: 1440, height: 900 };
const recording = { width: 1280, height: 800 };

export default defineConfig({
  testDir: base.testDir,
  testMatch: "readme.capturas.ts",
  use: { ...base.use, deviceScaleFactor: 1 },
  webServer: base.webServer,
  workers: 1,
  projects: [
    { name: "escritorio-light", use: { viewport: desktop, colorScheme: "light" } },
    { name: "escritorio-dark", use: { viewport: desktop, colorScheme: "dark" } },
    { name: "movil-dark", use: { viewport: { width: 390, height: 844 }, colorScheme: "dark" } },
    {
      name: "gif-light",
      use: {
        viewport: recording,
        colorScheme: "light",
        video: { mode: "on", size: recording },
      },
    },
  ],
});
