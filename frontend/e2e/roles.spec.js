import { expect, test } from "@playwright/test";
import { ADMIN, DEMO, login, logout, unique } from "./helpers";

test("el admin publica un ejercicio global que los usuarios ven pero no pueden editar", async ({
  page,
}) => {
  const nombre = unique("Press Pallof");

  await login(page, ADMIN);
  await expect(page.getByText("Admin", { exact: true })).toBeVisible();

  await page.getByRole("link", { name: "Ejercicios" }).click();
  await page.getByRole("button", { name: "Nuevo ejercicio" }).click();
  const form = page.getByRole("form", { name: "Formulario de ejercicio" });
  await form.getByLabel("Nombre").fill(nombre);
  await form.getByLabel(/Publicar en el catálogo global/).check();
  await form.getByLabel("Abdomen").check();
  await form.getByRole("button", { name: "Crear ejercicio" }).click();
  await expect(page.getByText(`Se creó ${nombre}.`)).toBeVisible();

  await logout(page);
  await login(page, DEMO);
  await page.getByRole("link", { name: "Ejercicios" }).click();
  await page.getByPlaceholder("Buscar ejercicio").fill(nombre);
  const item = page.getByRole("button", { name: new RegExp(`^${nombre}`) });
  await expect(item).toContainText("PowerUp");
  await item.click();
  await expect(page.getByRole("button", { name: "Editar" })).toHaveCount(0);
});

test("solo el admin accede a la gestión de usuarios", async ({ page }) => {
  await login(page, DEMO);
  await expect(page.getByRole("link", { name: "Usuarios" })).toHaveCount(0);
  await page.goto("/admin/usuarios");
  await expect(page).toHaveURL(/\/$/);

  await logout(page);
  await login(page, ADMIN);
  await page.getByRole("link", { name: "Usuarios" }).click();
  // El listado está paginado: se busca cada cuenta para encontrarla.
  await page.getByLabel("Buscar usuario").fill("demo@powerup");
  const fila = page.getByRole("row", { name: /demo@powerup\.com/ });
  await expect(fila).toContainText("Usuario");
  await page.getByLabel("Buscar usuario").fill("admin@powerup");
  await expect(page.getByRole("row", { name: /\(vos\)/ }).getByRole("button")).toHaveCount(0);
});

test("la cuenta demo muestra su historial, plan y métricas", async ({ page }) => {
  await login(page, DEMO);

  await expect(page.getByRole("region", { name: "Plan en curso" })).toContainText(
    "Hipertrofia base 4 semanas",
  );

  await page.getByRole("link", { name: "Historial" }).click();
  await expect(page.getByText(/^3\d sesiones$/)).toBeVisible();
  await page.getByLabel("Buscar entrenamiento").fill("semana 1 - full");
  await expect(page.getByRole("link", { name: /^Demo - Semana 1 - Full body/ })).toBeVisible();

  await page.getByRole("link", { name: "Planes" }).click();
  await expect(page.getByText(/% cumplido/)).toBeVisible();

  await page.getByRole("link", { name: "Mi progreso" }).click();
  await expect(page.getByRole("heading", { name: "Volumen por grupo muscular" })).toBeVisible();
  await expect(page.locator("canvas").first()).toBeVisible();
});
