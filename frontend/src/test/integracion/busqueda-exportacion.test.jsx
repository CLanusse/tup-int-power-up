import { screen, waitFor, within } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { describe, expect, it, vi } from "vitest";
import {
  admin,
  crearEntrenamiento,
  ejercicios,
  pagina,
  programa,
  rutinas,
  usuario,
} from "../handlers";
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

describe("Ejercicios: búsqueda y filtros en el backend", () => {
  it("escribir rápido dispara una sola consulta con q", async () => {
    const requests = registrar("*/api/exercises", (params) =>
      HttpResponse.json({
        exercises: params.get("q")
          ? ejercicios.filter((item) => item.nombre.includes("Sentadilla"))
          : ejercicios,
      }),
    );
    const { user } = renderizarApp("/ejercicios");

    expect(await screen.findByText("3 ejercicios")).toBeInTheDocument();
    await user.type(screen.getByPlaceholderText("Buscar ejercicio"), "sentad");

    expect(await screen.findByText("1 ejercicios")).toBeInTheDocument();
    expect(requests.filter((params) => params.q)).toEqual([
      { q: "sentad", sort: "nombre", order: "asc", page: "1", limit: "10" },
    ]);
  });

  it("la dificultad y el grupo viajan como parámetros", async () => {
    const requests = registrar("*/api/exercises", () =>
      HttpResponse.json({ exercises: ejercicios }),
    );
    const { user } = renderizarApp("/ejercicios");

    await screen.findByText("3 ejercicios");
    await user.selectOptions(screen.getByLabelText("Filtrar dificultad"), "avanzado");
    await user.selectOptions(screen.getByLabelText("Filtrar grupo muscular"), "2");

    await waitFor(() =>
      expect(requests.at(-1)).toMatchObject({
        dificultad: "avanzado",
        muscleGroupId: "2",
        page: "1",
      }),
    );
  });

  it("exporta los resultados filtrados a CSV", async () => {
    const blobs = interceptarDescarga();
    const requests = registrar("*/api/exercises", (params) =>
      HttpResponse.json({ exercises: params.get("q") ? [ejercicios[1]] : ejercicios }),
    );
    const { user } = renderizarApp("/ejercicios");

    await screen.findByText("3 ejercicios");
    await user.type(screen.getByPlaceholderText("Buscar ejercicio"), "sentadilla");
    await screen.findByText("1 ejercicios");
    await user.click(screen.getByRole("button", { name: "Exportar" }));
    await user.click(screen.getByRole("button", { name: "Exportar resultados en CSV" }));

    await waitFor(() => expect(blobs).toHaveLength(1));
    const csv = await blobs[0].text();
    expect(csv).toContain("Nombre;Grupos musculares;Dificultad;Tipo;Descripción");
    expect(csv).toContain("Sentadilla;Piernas;intermedio;Global;Básico de piernas");
    expect(csv).not.toContain("Press de banca");
    // Exportar no pagina: pide todos los resultados con el mismo filtro y orden.
    expect(requests.at(-1)).toEqual({ q: "sentadilla", sort: "nombre", order: "asc" });
  });

  it("la opción Todo exporta sin filtros", async () => {
    const blobs = interceptarDescarga();
    const requests = registrar("*/api/exercises", () =>
      HttpResponse.json({ exercises: ejercicios }),
    );
    const { user } = renderizarApp("/ejercicios");

    await screen.findByText("3 ejercicios");
    await user.selectOptions(screen.getByLabelText("Filtrar dificultad"), "intermedio");
    await user.click(screen.getByRole("button", { name: "Exportar" }));
    await user.click(screen.getByRole("button", { name: "Exportar todo en CSV" }));

    await waitFor(() => expect(blobs).toHaveLength(1));
    expect(requests.at(-1)).toEqual({});
    expect((await blobs[0].text()).split("\r\n").filter(Boolean)).toHaveLength(4);
  });
});

describe("Rutinas: búsqueda en el backend", () => {
  it("busca rutinas con q", async () => {
    const requests = registrar("*/api/workout-templates", (params) =>
      HttpResponse.json({ workoutTemplates: params.get("q") ? [rutinas[0]] : rutinas }),
    );
    const { user } = renderizarApp("/rutinas");

    await screen.findByText("Piernas pesadas");
    await user.type(screen.getByLabelText("Buscar rutina"), "piernas");

    await waitFor(() => expect(requests.at(-1)).toMatchObject({ q: "piernas", page: "1" }));
  });
});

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

describe("Historial: búsqueda y exportación de todas las páginas", () => {
  it("combina la búsqueda con la paginación", async () => {
    const requests = registrar("*/api/workouts", () =>
      HttpResponse.json(pagina([crearEntrenamiento()])),
    );
    const { user } = renderizarApp("/actividad/historial");

    await screen.findByText("Todas las sesiones");
    await user.type(screen.getByLabelText("Buscar entrenamiento"), "piernas");

    await waitFor(() =>
      expect(requests.at(-1)).toEqual({
        q: "piernas",
        sort: "timestamp",
        order: "desc",
        page: "1",
        limit: "10",
      }),
    );
  });

  it("la opción Todo recorre todas las páginas", async () => {
    const blobs = interceptarDescarga();
    const requests = registrar("*/api/workouts", (params) => {
      const page = Number(params.get("page") || 1);
      const limit = Number(params.get("limit") || 10);
      return HttpResponse.json({
        workouts: [crearEntrenamiento({ id: page, nombre: `Sesión ${page}` })],
        pagination: { page, limit, total: 2, totalPages: limit === 100 ? 2 : 1 },
      });
    });
    const { user } = renderizarApp("/actividad/historial");

    await screen.findByText("Todas las sesiones");
    await user.click(screen.getByRole("button", { name: "Exportar" }));
    await user.click(screen.getByRole("button", { name: "Exportar todo en CSV" }));

    await waitFor(() => expect(blobs).toHaveLength(1));
    const exportRequests = requests.filter((params) => params.limit === "100");
    expect(exportRequests.map((params) => params.page)).toEqual(["1", "2"]);
    const csv = await blobs[0].text();
    expect(csv).toContain("Sesión 1");
    expect(csv).toContain("Sesión 2");
  });
});

describe("Usuarios: búsqueda, filtro, alta, edición y baja", () => {
  const cuentas = [
    { ...admin, workoutCount: 0, verificado: true },
    { ...usuario, workoutCount: 12, verificado: true },
    {
      id: 3,
      nombre: "Agustín Benítez",
      email: "agustin@test.com",
      rol: "usuario",
      workoutCount: 0,
      verificado: false,
      createdAt: "2026-11-28T12:00:00.000Z",
    },
  ];

  function comoAdmin() {
    server.use(http.get("*/api/auth/perfil", () => HttpResponse.json({ user: admin })));
  }

  it("busca por nombre o email y filtra por rol en el backend", async () => {
    comoAdmin();
    const requests = registrar("*/api/users", (params) =>
      HttpResponse.json({ users: params.get("q") ? [cuentas[2]] : cuentas }),
    );
    const { user } = renderizarApp("/admin/usuarios", { user: admin });

    expect(await screen.findByText("3 cuentas")).toBeInTheDocument();
    const filaAgustin = screen.getByRole("cell", { name: "Agustín Benítez" }).closest("tr");
    expect(within(filaAgustin).getByText("No")).toBeInTheDocument();

    await user.selectOptions(screen.getByLabelText("Filtrar rol"), "usuario");
    await user.type(screen.getByLabelText("Buscar usuario"), "benitez");

    expect(await screen.findByText("1 cuentas")).toBeInTheDocument();
    expect(requests.at(-1)).toMatchObject({ q: "benitez", rol: "usuario", page: "1" });
  });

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
    let lista = [...cuentas];
    server.use(
      http.get("*/api/users", () => HttpResponse.json({ users: lista })),
      http.put("*/api/users/:id", async ({ params, request }) => {
        editada = { id: Number(params.id), ...(await request.json()) };
        return HttpResponse.json({ user: { ...usuario, ...editada } });
      }),
      http.delete("*/api/users/:id", ({ params }) => {
        eliminada = Number(params.id);
        lista = lista.filter((cuenta) => cuenta.id !== eliminada);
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
    await waitFor(() =>
      expect(screen.queryByRole("cell", { name: "Agustín Benítez" })).not.toBeInTheDocument(),
    );
  });
});

describe("paginación y orden en el backend", () => {
  it("Ejercicios: el orden y la página viajan como parámetros", async () => {
    const requests = registrar("*/api/exercises", (params) =>
      HttpResponse.json({
        exercises: ejercicios,
        pagination: { page: Number(params.get("page")), limit: 10, total: 23, totalPages: 3 },
      }),
    );
    const { user } = renderizarApp("/ejercicios");

    expect(await screen.findByText("23 ejercicios")).toBeInTheDocument();
    await user.selectOptions(screen.getAllByLabelText("Ordenar")[0], "nombre:desc");
    await waitFor(() =>
      expect(requests.at(-1)).toMatchObject({ sort: "nombre", order: "desc", page: "1" }),
    );

    await user.click(screen.getAllByRole("button", { name: "Página siguiente" })[0]);
    await waitFor(() =>
      expect(requests.at(-1)).toMatchObject({ sort: "nombre", order: "desc", page: "2" }),
    );
  });

  it("Historial: cambiar el orden vuelve a la primera página", async () => {
    const requests = registrar("*/api/workouts", (params) =>
      HttpResponse.json({
        workouts: [crearEntrenamiento()],
        pagination: { page: Number(params.get("page")), limit: 10, total: 25, totalPages: 3 },
      }),
    );
    const { user } = renderizarApp("/actividad/historial");

    await screen.findByText("Todas las sesiones");
    await user.click(screen.getByRole("button", { name: "Página siguiente" }));
    await waitFor(() => expect(requests.at(-1)).toMatchObject({ page: "2" }));

    await user.selectOptions(screen.getByLabelText("Ordenar"), "timestamp:asc");
    await waitFor(() =>
      expect(requests.at(-1)).toMatchObject({ sort: "timestamp", order: "asc", page: "1" }),
    );
  });

  it("Usuarios: ordena por cantidad de entrenamientos", async () => {
    server.use(http.get("*/api/auth/perfil", () => HttpResponse.json({ user: admin })));
    const requests = registrar("*/api/users", () =>
      HttpResponse.json({
        users: [{ ...admin, workoutCount: 0, verificado: true }],
        pagination: { page: 1, limit: 10, total: 1, totalPages: 1 },
      }),
    );
    const { user } = renderizarApp("/admin/usuarios", { user: admin });

    await screen.findByText("1 cuentas");
    await user.selectOptions(screen.getByLabelText("Ordenar"), "workoutCount:desc");

    await waitFor(() =>
      expect(requests.at(-1)).toMatchObject({ sort: "workoutCount", order: "desc", page: "1" }),
    );
  });
});

describe("Listados sincronizados con el backend", () => {
  it("buscar desde la página 2 dispara una sola consulta, a la página 1", async () => {
    const requests = registrar("*/api/exercises", (params) =>
      HttpResponse.json({
        exercises: ejercicios,
        pagination: { page: Number(params.get("page")), limit: 10, total: 23, totalPages: 3 },
      }),
    );
    const { user } = renderizarApp("/ejercicios");

    await screen.findByText("23 ejercicios");
    await user.click(screen.getAllByRole("button", { name: "Página siguiente" })[0]);
    await waitFor(() => expect(requests.at(-1)).toMatchObject({ page: "2" }));
    const antes = requests.length;

    await user.type(screen.getByPlaceholderText("Buscar ejercicio"), "press");
    await waitFor(() => expect(requests.length).toBeGreaterThan(antes));
    // Pasado el debounce no llega ninguna consulta más (ni una antes con el texto viejo).
    await new Promise((resolve) => setTimeout(resolve, 400));
    expect(requests.slice(antes)).toEqual([
      { q: "press", sort: "nombre", order: "asc", page: "1", limit: "10" },
    ]);
  });

  it("después de crear un ejercicio, el listado respeta la búsqueda activa", async () => {
    const requests = registrar("*/api/exercises", (params) =>
      HttpResponse.json({
        exercises: params.get("q")
          ? ejercicios.filter((item) => item.nombre.includes("Sentadilla"))
          : ejercicios,
      }),
    );
    server.use(
      http.post("*/api/exercises", () =>
        HttpResponse.json(
          {
            exercise: {
              id: 99,
              nombre: "Remo",
              dificultad: "principiante",
              userId: 2,
              muscleGroups: [],
            },
          },
          { status: 201 },
        ),
      ),
    );
    const { user } = renderizarApp("/ejercicios");

    await screen.findByText("3 ejercicios");
    await user.type(screen.getByPlaceholderText("Buscar ejercicio"), "sentadilla");
    await screen.findByText("1 ejercicios");
    const antes = requests.length;

    await user.click(screen.getByRole("button", { name: /Nuevo ejercicio/ }));
    const form = screen.getByRole("form", { name: "Formulario de ejercicio" });
    await user.type(within(form).getByLabelText("Nombre"), "Remo");
    await user.click(within(form).getByRole("button", { name: "Crear ejercicio" }));

    expect(await screen.findByText("Se creó Remo.")).toBeInTheDocument();
    await waitFor(() => expect(requests.length).toBe(antes + 1));
    expect(requests.at(-1)).toMatchObject({ q: "sentadilla", page: "1" });
    expect(screen.getByText("1 ejercicios")).toBeInTheDocument();
    expect(screen.queryByText("Remo")).not.toBeInTheDocument();
  });

  it("cambiar el rol con el filtro activo vuelve a pedir la página", async () => {
    let lista = [
      { ...admin, workoutCount: 0 },
      { ...usuario, workoutCount: 12 },
    ];
    server.use(
      http.get("*/api/auth/perfil", () => HttpResponse.json({ user: admin })),
      http.patch("*/api/users/:id/rol", async ({ params, request }) => {
        const { rol } = await request.json();
        lista = lista.map((cuenta) =>
          cuenta.id === Number(params.id) ? { ...cuenta, rol } : cuenta,
        );
        return HttpResponse.json({ user: lista.find((cuenta) => cuenta.id === Number(params.id)) });
      }),
    );
    const requests = registrar("*/api/users", (params) =>
      HttpResponse.json({
        users: params.get("rol")
          ? lista.filter((cuenta) => cuenta.rol === params.get("rol"))
          : lista,
      }),
    );
    window.confirm = () => true;
    const { user } = renderizarApp("/admin/usuarios", { user: admin });

    await screen.findByRole("cell", { name: "Ana Pérez" });
    await user.selectOptions(screen.getByLabelText("Filtrar rol"), "usuario");
    await waitFor(() => expect(requests.at(-1)).toMatchObject({ rol: "usuario" }));
    await user.click(screen.getByRole("button", { name: "Hacer admin a Ana Pérez" }));

    expect(await screen.findByRole("status")).toHaveTextContent(
      "Ana Pérez ahora es administrador.",
    );
    await waitFor(() =>
      expect(screen.queryByRole("cell", { name: "Ana Pérez" })).not.toBeInTheDocument(),
    );
    expect(requests.at(-1)).toMatchObject({ rol: "usuario" });
  });

  it("Historial: limpiar los filtros durante el debounce no deja la carga trabada", async () => {
    registrar("*/api/workouts", () => HttpResponse.json(pagina([crearEntrenamiento()])));
    const { user } = renderizarApp("/actividad/historial");

    expect(await screen.findByText("1 sesiones")).toBeInTheDocument();
    await user.type(screen.getByLabelText("Buscar entrenamiento"), "pi");
    await user.click(screen.getByRole("button", { name: "Limpiar filtros" }));

    expect(await screen.findByText("1 sesiones")).toBeInTheDocument();
    expect(screen.queryByText("Cargando historial...")).not.toBeInTheDocument();
  });
});
