import { expect } from "@playwright/test";

export const DEMO = { email: "demo@powerup.com", password: "Demo1234!" };
export const ADMIN = { email: "admin@powerup.com", password: "Admin1234!" };

// API de los e2e (npm run start:e2e): en modo test expone el último correo enviado.
export const API_URL = "http://127.0.0.1:4000/api";

/** Lee el último correo que la API "envió" a esa dirección (transporte memory). */
export async function lastEmail(page, to) {
  const response = await page.request.get(`${API_URL}/test/last-email`, { params: { to } });
  expect(response.ok()).toBeTruthy();
  return (await response.json()).email;
}

export function unique(prefix) {
  return `${prefix} ${Date.now().toString(36)}`;
}

export async function login(page, { email, password }) {
  await page.goto("/acceso");
  await page.getByPlaceholder("Correo electrónico").fill(email);
  await page.getByPlaceholder("Contraseña").fill(password);
  await page.getByRole("button", { name: "Iniciar sesión" }).last().click();
  await expect(page.getByRole("button", { name: /Cerrar sesión/ })).toBeVisible();
}

export async function register(page, { nombre, email, password }) {
  await page.goto("/acceso");
  await page.getByRole("button", { name: "Registrarse" }).first().click();
  await page.getByPlaceholder("Nombre").fill(nombre);
  await page.getByPlaceholder("Correo electrónico").fill(email);
  await page.getByPlaceholder("Contraseña", { exact: true }).fill(password);
  await page.getByPlaceholder("Confirmar contraseña").fill(password);
  await page.getByRole("button", { name: "Registrarse" }).last().click();

  // La cuenta queda pendiente hasta ingresar el código que llega por correo.
  await expect(page.getByRole("heading", { name: "Verificá tu cuenta" })).toBeVisible();
  const correo = await lastEmail(page, email.toLowerCase());
  const codigo = /\b(\d{6})\b/.exec(correo.text)[1];
  await page.getByLabel("Código de verificación").fill(codigo);
  await page.getByRole("button", { name: "Verificar" }).click();
  await expect(page.getByRole("heading", { name: `Hola, ${nombre.split(" ")[0]}` })).toBeVisible();
}

export async function logout(page) {
  await page.getByRole("button", { name: /Cerrar sesión/ }).click();
  await expect(page).toHaveURL(/\/acceso/);
}
