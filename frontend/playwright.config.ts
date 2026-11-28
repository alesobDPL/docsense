import { defineConfig } from "@playwright/test";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const frontend = fileURLToPath(new URL(".", import.meta.url));
const root = fileURLToPath(new URL("..", import.meta.url));
const backendURL = "http://127.0.0.1:8000";
const frontendURL = "http://127.0.0.1:3000";
const externalURL = process.env.E2E_BASE_URL;
const viewports = {
  escritorio: { width: 1440, height: 900 },
  tableta: { width: 1024, height: 768 },
  movil: { width: 390, height: 844 },
};
const themes = ["light", "dark"] as const;

export default defineConfig({
  testDir: "./e2e",
  snapshotPathTemplate: "{testDir}/__screenshots__/{platform}/{projectName}/{testFilePath}/{arg}{ext}",
  expect: { toHaveScreenshot: { maxDiffPixelRatio: 0.01, animations: "disabled", caret: "hide" } },
  ...(process.env.CI && {
    retries: 1, workers: 2, forbidOnly: true,
    reporter: [["list"], ["html", { open: "never" }]] as const,
  }),
  use: { browserName: "chromium", baseURL: externalURL || frontendURL },
  projects: Object.entries(viewports).flatMap(([name, viewport]) =>
    themes.map(colorScheme => ({
      name: `${name}-${colorScheme}`,
      use: { viewport, colorScheme },
      testIgnore: name === "escritorio" ? [] : ["**/flujos.spec.ts"],
      grepInvert: colorScheme === "dark" ? /@solo-claro/ : undefined,
    }))),
  webServer: externalURL ? undefined : [
    {
      command: `"${process.env.E2E_PYTHON || "python"}" -m uvicorn backend.main:app --host 127.0.0.1 --port 8000`,
      cwd: root,
      env: {
        DEMO_MODE: "1", FAKE_LLM: "1", OPENAI_API_KEY: "", VSTORE_BACKEND: "chroma",
        DATA_DIR: join(tmpdir(), `docsense-e2e-${process.pid}`),
      },
      url: backendURL + "/healthz",
      reuseExistingServer: !process.env.CI,
      timeout: 180_000,
    },
    {
      command: "npm run build && npm start",
      cwd: frontend,
      env: { BACKEND_URL: backendURL, PORT: "3000" },
      url: frontendURL,
      reuseExistingServer: !process.env.CI,
      timeout: 300_000,
    },
  ],
});
