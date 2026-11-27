import { readFileSync } from "node:fs";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTypescript from "eslint-config-next/typescript";
import { defineConfig, globalIgnores } from "eslint/config";

const { ignorePatterns } = JSON.parse(
  readFileSync(new URL("../.eslintrc.json", import.meta.url), "utf8"),
);

export default defineConfig([
  ...nextVitals,
  ...nextTypescript,
  globalIgnores(ignorePatterns),
]);
