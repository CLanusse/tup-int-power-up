import { expect, test } from "@playwright/test";
import { lastEmail } from "./helpers";

/**
 * Cuenta sin verificar: pide el código que llega por correo, contra la API real.
 * Los correos se leen con GET /api/test/last-email (solo en modo test).
 */
test("una cuenta sin verificar pide el código antes de entrar", async ({ page }) => {
  // Agustín es una de las cuentas de demostración sin verificar (docs/datos-de-prueba.md).
  await page.goto("/acceso");
  await page.getByPlaceholder("Correo electrónico").fill("agustin.benitez@example.com");
  await page.getByPlaceholder("Contraseña").fill("Powerup1234!");
  await page.getByRole("button", { name: "Iniciar sesión" }).last().click();

  await expect(page.getByText(/Tu cuenta todavía no está verificada/)).toBeVisible();
  await page.getByRole("button", { name: "Enviarme un código" }).click();
  await expect(page.getByRole("status")).toContainText("te enviamos un código nuevo");

  const correo = await lastEmail(page, "agustin.benitez@example.com");
  const codigo = /(\d{6})/.exec(correo.text)[1];
  await page.getByLabel("Código de verificación").fill(codigo);
  await page.getByRole("button", { name: "Verificar" }).click();

  await expect(page.getByRole("heading", { name: /Hola, Agustín/ })).toBeVisible();
});
