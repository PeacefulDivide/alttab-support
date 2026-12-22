import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

process.loadEnvFile(fileURLToPath(new URL("../../.env", import.meta.url)));

const testDatabaseUrl = process.env.TEST_DATABASE_URL;

if (!testDatabaseUrl?.endsWith("_test")) {
  throw new Error("TEST_DATABASE_URL must point to a database ending in _test.");
}

process.env.DATABASE_URL = testDatabaseUrl;
process.env.RATE_LIMITS = "off";

export default defineConfig({
  test: {
    globalSetup: "./test/global-setup.ts",
    fileParallelism: false,
  },
});