import { screen, waitFor, within } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { describe, expect, it, vi } from "vitest";
import { admin, programa, usuario } from "../handlers";
import { renderizarApp } from "../renderizarApp";
import { server } from "../server";

/**
 * Búsqueda en el backend con debounce de 300 ms y exportación a PDF/CSV de las tablas.
 * Los handlers registran cada request para comprobar que los filtros viajan como
 * parámetros y que escribir rápido dispara una sola consulta.
 */
function registrar(path, responder) {
  const requests = [];
  server.use(
    http.get(path, ({ request }) => {
      const url = new URL(request.url);
      requests.push(Object.fromEntries(url.searchParams));
      return responder(url.searchParams);
    }),
  );
  return requests;
}

function interceptarDescarga() {
  const blobs = [];
  URL.createObjectURL = vi.fn((blob) => {
    blobs.push(blob);
    return "blob:powerup";
  });
  URL.revokeObjectURL = vi.fn();
  vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(() => {});
  return blobs;
}

describe("Planes: búsqueda, orden, paginación y exportación en el backend", () => {
  it("escribir rápido dispara una sola consulta con q", async () => {
    const requests = registrar("*/api/training-programs", () =>
      HttpResponse.json({ trainingPrograms: [programa] }),
    );
    const { user } = renderizarApp("/planes");

    await screen.findAllByText(programa.nombre);
    await user.type(screen.getByLabelText("Buscar plan"), "hiper");

    await waitFor(() => expect(requests.filter((params) => params.q)).toHaveLength(1));
    // Pasado el debounce no llega ninguna consulta más.
    await new Promise((resolve) => setTimeout(resolve, 400));
    expect(requests.filter((params) => params.q)).toEqual([
      { q: "hiper", sort: "createdAt", order: "desc", page: "1", limit: "10" },
    ]);
  });

  it("busca planes y filtra por estado", async () => {
    const requests = registrar("*/api/training-programs", () =>
      HttpResponse.json({ trainingPrograms: [programa] }),
    );
    const { user } = renderizarApp("/planes");

    await screen.findAllByText(programa.nombre);
    await user.selectOptions(screen.getByLabelText("Filtrar estado"), "finalizado");
    await user.type(screen.getByLabelText("Buscar plan"), "fuerza");

    await waitFor(() =>
      expect(requests.at(-1)).toMatchObject({ q: "fuerza", estado: "finalizado", page: "1" }),
    );
  });

  it("el orden y la página viajan como parámetros", async () => {
    const requests = registrar("*/api/training-programs", (params) =>
      HttpResponse.json({
        trainingPrograms: [programa],
        pagination: { page: Number(params.get("page")), limit: 10, total: 23, totalPages: 3 },
      }),
    );
    const { user } = renderizarApp("/planes");

    expect(await screen.findByText("Página 1 de 3 · 23 registros")).toBeInTheDocument();
    await user.selectOptions(screen.getByLabelText("Ordenar"), "nombre:asc");
    await waitFor(() =>
      expect(requests.at(-1)).toMatchObject({ sort: "nombre", order: "asc", page: "1" }),
    );

    await user.click(screen.getByRole("button", { name: "Página siguiente" }));
    await waitFor(() =>
      expect(requests.at(-1)).toMatchObject({ sort: "nombre", order: "asc", page: "2" }),
    );
  });

  it("exporta a CSV los resultados filtrados y, con Todo, sin filtros", async () => {
    const blobs = interceptarDescarga();
    const global = {
      ...programa,
      id: 41,
      nombre: "Fuerza global",
      userId: null,
      estado: "finalizado",
      objetivo: null,
      fechaInicio: null,
    };
    const requests = registrar("*/api/training-programs", (params) =>
      HttpResponse.json({
        trainingPrograms: params.get("estado") ? [global] : [programa, global],
      }),
    );
    const { user } = renderizarApp("/planes");

    await screen.findAllByText(programa.nombre);
    await user.selectOptions(screen.getByLabelText("Filtrar estado"), "finalizado");
    await user.click(screen.getByRole("button", { name: "Exportar" }));
    await user.click(screen.getByRole("button", { name: "Exportar resultados en CSV" }));

    await waitFor(() => expect(blobs).toHaveLength(1));
    const filtrado = await blobs[0].text();
    expect(filtrado).toContain("Nombre;Tipo;Estado;Inicio;Fin;Objetivo");
    expect(filtrado).toContain("Fuerza global;Global;Finalizado;;;");
    expect(filtrado).not.toContain("Hipertrofia base");
    // Exportar no pagina: pide todos los resultados con el mismo filtro y orden.
    expect(requests.at(-1)).toEqual({ sort: "createdAt", order: "desc", estado: "finalizado" });

    await user.click(screen.getByRole("button", { name: "Exportar" }));
    await user.click(screen.getByRole("button", { name: "Exportar todo en CSV" }));

    await waitFor(() => expect(blobs).toHaveLength(2));
    expect(requests.at(-1)).toEqual({});
    expect(await blobs[1].text()).toContain("Hipertrofia base;Personal;Activo;");
  });
});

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
