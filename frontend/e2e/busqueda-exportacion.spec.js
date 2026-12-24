import { readFile } from "node:fs/promises";
import { expect, test } from "@playwright/test";
import { ADMIN, DEMO, login } from "./helpers";

/**
 * Búsquedas resueltas en la base y exportación, sobre los datos de demostración
 * (docs/datos-de-prueba.md).
 */
async function exportar(page, opcion) {
  await page.getByRole("button", { name: "Exportar" }).click();
  const [download] = await Promise.all([
    page.waitForEvent("download"),
    page.getByRole("button", { name: opcion }).click(),
  ]);
  return {
    name: download.suggestedFilename(),
    text: await readFile(await download.path(), "utf8"),
  };
}

test("Ejercicios: busca sin acentos, respeta la privacidad y exporta lo filtrado", async ({
  page,
}) => {
  await login(page, DEMO);
  await page.getByRole("link", { name: "Ejercicios" }).click();
  const lista = page.getByRole("list", { name: "Ejercicios" });

  await page.getByPlaceholder("Buscar ejercicio").fill("bulgara");
  await expect(lista.getByRole("listitem")).toHaveCount(1);
  await expect(lista).toContainText("Sentadilla búlgara");

  // "Remo en polea baja" es privado de Lucía: la demo no lo encuentra.
  await page.getByPlaceholder("Buscar ejercicio").fill("remo");
  await expect(lista).toContainText("Remo con barra");
  await expect(lista).not.toContainText("Remo en polea baja");

  const csv = await exportar(page, "Exportar resultados en CSV");
  expect(csv.name).toMatch(/^powerup-ejercicios-\d{4}-\d{2}-\d{2}\.csv$/);
  expect(csv.text).toContain("Remo con barra");
  expect(csv.text).not.toContain("Sentadilla");

  const pdf = await exportar(page, "Exportar todo en PDF");
  expect(pdf.name).toMatch(/\.pdf$/);
  expect(pdf.text.startsWith("%PDF")).toBe(true);
});

test("Usuarios: el admin busca, filtra por rol y exporta", async ({ page }) => {
  await login(page, ADMIN);
  await page.getByRole("link", { name: "Usuarios" }).click();
  await expect(page.getByText(/^1\d cuentas$/)).toBeVisible();

  await page.getByLabel("Buscar usuario").fill("gomez");
  await expect(page.getByText("1 cuentas")).toBeVisible();
  await expect(page.getByRole("cell", { name: "Martín Gómez", exact: true })).toBeVisible();

  await page.getByLabel("Buscar usuario").fill("");
  await page.getByLabel("Filtrar rol").selectOption("admin");
  await expect(page.getByText("2 cuentas")).toBeVisible();

  const csv = await exportar(page, "Exportar resultados en CSV");
  expect(csv.text.split("\r\n").filter(Boolean)).toHaveLength(3);
  expect(csv.text).toContain("coordinacion@example.com");
});

test("Historial: la búsqueda va a la base y la exportación trae todas las páginas", async ({
  page,
}) => {
  await login(page, DEMO);
  await page.getByRole("link", { name: "Historial" }).click();
  await expect(page.getByText(/^3\d sesiones$/)).toBeVisible();

  await page.getByLabel("Buscar entrenamiento").fill("brazos");
  await expect(page.getByText("2 sesiones")).toBeVisible();

  const csv = await exportar(page, "Exportar todo en CSV");
  // Más de 30 entrenamientos: más de 3 páginas de 10, todas en el archivo.
  expect(csv.text.split("\r\n").filter(Boolean).length).toBeGreaterThan(31);
});
