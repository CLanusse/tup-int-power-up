import react from "@vitejs/plugin-react";
import { configDefaults, defineConfig } from "vitest/config";

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  test: {
    environment: "jsdom",
    setupFiles: ["./src/test/setup.js"],
    exclude: [...configDefaults.exclude, "e2e/**"],
    css: false,
    // Los tests que tipean formularios largos superan los 5 s por defecto cuando la máquina
    // (o el runner de CI) está cargada.
    testTimeout: 15_000,
    // Los tests no muestran el widget de reCAPTCHA aunque el .env local tenga la clave.
    env: { VITE_RECAPTCHA_SITE_KEY: "" },
    coverage: {
      provider: "v8",
      reporter: ["text", "html"],
      include: ["src/**/*.{js,jsx}"],
      exclude: ["src/main.jsx", "src/test/**", "src/**/*.test.{js,jsx}"],
    },
  },
});
