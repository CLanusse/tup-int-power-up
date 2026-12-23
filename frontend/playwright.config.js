import { fileURLToPath } from "node:url";
import { defineConfig, devices } from "@playwright/test";

/**
 * Tests end-to-end: levantan la API real sobre la base de tests (app_database_test,
 * migrada y con seeders) y el frontend con Vite. Requiere PostgreSQL disponible
 * (docker compose up -d database).
 *
 * No ejecutar en paralelo con los tests de integración del backend: comparten la base.
 */
const API_PORT = 4000;
const WEB_PORT = 5174;

export default defineConfig({
  testDir: "./e2e",
  workers: 1,
  timeout: 45_000,
  retries: process.env.CI ? 1 : 0,
  reporter: [["list"], ["html", { open: "never" }]],
  use: {
    baseURL: `http://127.0.0.1:${WEB_PORT}`,
    trace: "on-first-retry",
    locale: "es-AR",
    timezoneId: "America/Argentina/Buenos_Aires",
  },
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"] } }],
  webServer: [
    {
      command: "npm run start:e2e",
      cwd: fileURLToPath(new URL("../backend/", import.meta.url)),
      url: `http://127.0.0.1:${API_PORT}/api/health`,
      reuseExistingServer: false,
      timeout: 120_000,
    },
    {
      command: `npx vite --host 127.0.0.1 --port ${WEB_PORT} --strictPort`,
      url: `http://127.0.0.1:${WEB_PORT}`,
      // Sin clave de reCAPTCHA: los e2e no pueden resolver el captcha, aunque el .env local la tenga.
      env: { VITE_API_URL: `http://127.0.0.1:${API_PORT}/api`, VITE_RECAPTCHA_SITE_KEY: "" },
      reuseExistingServer: false,
      timeout: 60_000,
    },
  ],
});
