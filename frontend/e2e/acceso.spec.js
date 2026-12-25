import { expect, test } from "@playwright/test";
import { lastEmail, login, unique } from "./helpers";

/**
 * Alta con código por correo, cuenta sin verificar y recuperación de contraseña, contra
 * la API real. Los correos se leen con GET /api/test/last-email (solo en modo test).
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

test("recupera la contraseña con el link que llega por correo", async ({ page }) => {
  const email = `${unique("recupero").replace(" ", "-")}@example.com`;

  // Cuenta propia de este test, para no cambiar la contraseña de las de demostración.
  await page.goto("/acceso");
  await page.getByRole("button", { name: "Registrarse" }).first().click();
  await page.getByPlaceholder("Nombre").fill("Recupero");
  await page.getByPlaceholder("Correo electrónico").fill(email);
  await page.getByPlaceholder("Contraseña", { exact: true }).fill("Vieja123!");
  await page.getByPlaceholder("Confirmar contraseña").fill("Vieja123!");
  await page.getByRole("button", { name: "Registrarse" }).last().click();
  await expect(page.getByRole("heading", { name: "Verificá tu cuenta" })).toBeVisible();

  await page.goto("/acceso");
  await page.getByRole("link", { name: "¿Olvidaste tu contraseña?" }).click();
  await page.getByLabel("Correo electrónico").fill(email);
  await page.getByRole("button", { name: "Enviar link" }).click();
  await expect(page.getByRole("status")).toContainText("te enviamos un link");

  const correo = await lastEmail(page, email);
  const link = /(http\S+\/restablecer\?token=[a-f0-9]+)/.exec(correo.text)[1];
  await page.goto(new URL(link).pathname + new URL(link).search);
  await page.getByLabel("Contraseña nueva").fill("Nueva123!");
  await page.getByLabel("Confirmar contraseña").fill("Nueva123!");
  await page.getByRole("button", { name: "Guardar contraseña" }).click();
  await expect(page.getByRole("status")).toContainText("Contraseña actualizada");

  // Restablecer también confirma el correo: ya puede entrar con la nueva.
  await login(page, { email, password: "Nueva123!" });

  // El link sirve una sola vez.
  await page.goto(new URL(link).pathname + new URL(link).search);
  await page.getByLabel("Contraseña nueva").fill("Otra1234!");
  await page.getByLabel("Confirmar contraseña").fill("Otra1234!");
  await page.getByRole("button", { name: "Guardar contraseña" }).click();
  await expect(page.getByRole("alert")).toContainText("venció o ya se usó");
});
