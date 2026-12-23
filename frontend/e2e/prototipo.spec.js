import { expect, test } from "@playwright/test";
import { DEMO, login, logout, register } from "./helpers";

test("la pantalla de acceso avisa que es un prototipo y muestra las cuentas de prueba", async ({
  page,
}) => {
  await page.goto("/acceso");
  const aviso = page.getByRole("complementary", { name: "Prototipo con API simulada" });
  await expect(aviso).toContainText(DEMO.email);
  await expect(aviso).toContainText(DEMO.password);
});

test("los datos persisten al recargar y se pueden restablecer", async ({ page }) => {
  const cuenta = { nombre: "Rocío Test", email: "rocio@test.com", password: "Clave123!" };
  await register(page, cuenta);

  await page.getByRole("link", { name: "Ejercicios" }).click();
  await page.getByLabel("Nombre del nuevo grupo muscular").fill("Trapecios");
  await page.getByRole("button", { name: "Agregar" }).click();
  await expect(page.getByText("Se creó el grupo Trapecios.")).toBeVisible();

  // La sesión y los datos sobreviven a una recarga completa.
  await page.reload();
  await expect(page.getByRole("button", { name: /Cerrar sesión/ })).toBeVisible();
  await expect(page.getByRole("listitem").filter({ hasText: "Trapecios" })).toBeVisible();

  // Restablecer vuelve a los datos iniciales: la cuenta creada deja de existir.
  await logout(page);
  page.once("dialog", (dialog) => dialog.accept());
  await page.getByRole("button", { name: "Restablecer datos de ejemplo" }).click();
  await expect(page.getByRole("status")).toContainText("Datos restablecidos");

  await page.getByPlaceholder("Correo electrónico").fill(cuenta.email);
  await page.getByPlaceholder("Contraseña").fill(cuenta.password);
  await page.getByRole("button", { name: "Iniciar sesión" }).last().click();
  await expect(page.getByText(/Credenciales invalidas/)).toBeVisible();
});

test("la demo registra la próxima sesión del plan y sube el cumplimiento", async ({ page }) => {
  await login(page, DEMO);

  const plan = page.getByRole("region", { name: "Plan en curso" });
  const porcentajeInicial = Number(
    (await plan.locator(".plan-percentage").innerText()).replace("%", ""),
  );

  await plan.getByRole("link", { name: "Registrar" }).click();
  const form = page.getByRole("form", { name: "Formulario de entrenamiento" });
  await expect(form.getByLabel("Repeticiones 1", { exact: true })).not.toHaveValue("");
  await form.getByLabel("Peso 1", { exact: true }).fill("60");
  await form.getByRole("button", { name: "Finalizar entrenamiento" }).click();
  await expect(page.getByText(/Se registró/)).toBeVisible();

  await page.getByRole("link", { name: "Dashboard" }).click();
  await expect(plan.locator(".plan-percentage")).not.toHaveText(`${porcentajeInicial}%`);
});
