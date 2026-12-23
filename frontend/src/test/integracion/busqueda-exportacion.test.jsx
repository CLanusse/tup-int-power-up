import { screen, waitFor, within } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { describe, expect, it } from "vitest";
import { admin, usuario } from "../handlers";
import { renderizarApp } from "../renderizarApp";
import { server } from "../server";

/**
 * Administración de usuarios: alta, edición y baja. Las pruebas de búsqueda,
 * orden y exportación de las tablas se suman en las tarjetas de listados.
 */
describe("Usuarios: alta, edición y baja", () => {
  const cuentas = [
    { ...admin, workoutCount: 0 },
    { ...usuario, workoutCount: 12 },
    {
      id: 3,
      nombre: "Agustín Benítez",
      email: "agustin@test.com",
      rol: "usuario",
      workoutCount: 0,
      createdAt: "2026-11-28T12:00:00.000Z",
    },
  ];

  function comoAdmin() {
    server.use(http.get("*/api/auth/perfil", () => HttpResponse.json({ user: admin })));
  }

  it("crea una cuenta nueva", async () => {
    comoAdmin();
    let creada;
    server.use(
      http.get("*/api/users", () => HttpResponse.json({ users: cuentas })),
      http.post("*/api/users", async ({ request }) => {
        creada = await request.json();
        return HttpResponse.json({ user: { id: 9, ...creada } }, { status: 201 });
      }),
    );
    const { user } = renderizarApp("/admin/usuarios", { user: admin });

    await screen.findByText("3 cuentas");
    await user.click(screen.getByRole("button", { name: "Nuevo usuario" }));
    const form = screen.getByRole("form", { name: "Formulario de usuario" });
    await user.type(within(form).getByLabelText("Nombre"), "Camila Díaz");
    await user.type(within(form).getByLabelText("Correo"), "camila@test.com");
    await user.type(within(form).getByLabelText("Contraseña"), "Clave123!");
    await user.click(within(form).getByRole("button", { name: "Crear usuario" }));

    expect(await screen.findByRole("status")).toHaveTextContent(
      "Se creó la cuenta de Camila Díaz.",
    );
    expect(creada).toEqual({
      nombre: "Camila Díaz",
      email: "camila@test.com",
      password: "Clave123!",
      rol: "usuario",
    });
  });

  it("edita y elimina otra cuenta; la propia no tiene acciones", async () => {
    comoAdmin();
    let editada;
    let eliminada;
    server.use(
      http.get("*/api/users", () => HttpResponse.json({ users: cuentas })),
      http.put("*/api/users/:id", async ({ params, request }) => {
        editada = { id: Number(params.id), ...(await request.json()) };
        return HttpResponse.json({ user: { ...usuario, ...editada } });
      }),
      http.delete("*/api/users/:id", ({ params }) => {
        eliminada = Number(params.id);
        return HttpResponse.json({ message: "Usuario eliminado exitosamente" });
      }),
    );
    window.confirm = () => true;
    const { user } = renderizarApp("/admin/usuarios", { user: admin });

    await screen.findByText("3 cuentas");
    expect(within(screen.getByText("(vos)").closest("tr")).queryByRole("button")).toBeNull();

    await user.click(screen.getByRole("button", { name: "Editar Ana Pérez" }));
    const form = screen.getByRole("form", { name: "Formulario de usuario" });
    const nombre = within(form).getByLabelText("Nombre");
    await user.clear(nombre);
    await user.type(nombre, "Ana María Pérez");
    await user.click(within(form).getByRole("button", { name: "Guardar cambios" }));
    await waitFor(() =>
      expect(editada).toEqual({
        id: 2,
        nombre: "Ana María Pérez",
        email: "ana@test.com",
        rol: "usuario",
      }),
    );

    await user.click(screen.getByRole("button", { name: "Eliminar Agustín Benítez" }));
    await waitFor(() => expect(eliminada).toBe(3));
    expect(screen.queryByRole("cell", { name: "Agustín Benítez" })).not.toBeInTheDocument();
  });
});
