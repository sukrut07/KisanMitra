import { defineConfig } from "@playwright/test";
import { randomBytes } from "node:crypto";

process.env.KM_TEST_PASSWORD ||= randomBytes(20).toString("hex");

export default defineConfig({
  testDir: "tests",
  testMatch: "**/*.spec.ts",
  timeout: 90000,
  workers: 1,
  use: { baseURL: "http://127.0.0.1:3019" },
  webServer: [
    {
      command:
        "cd ../backend && PYTHONPATH=. .venv/bin/python tests/e2e_server.py",
      url: "http://127.0.0.1:8019/api/v1/health",
    },
    {
      command: "npm run dev -- --hostname 127.0.0.1 --port 3019",
      env: {
        API_ORIGIN: "http://127.0.0.1:8019",
        NEXT_DIST_DIR: ".next-e2e",
      },
      url: "http://127.0.0.1:3019/en/dashboard",
    },
  ],
});
