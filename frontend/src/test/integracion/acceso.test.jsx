import { cleanup, screen, waitFor, within } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { describe, expect, it } from "vitest";
import { admin, usuario } from "../handlers";
import { renderizarApp } from "../renderizarApp";
import { server } from "../server";

describe("acceso", () => {
  it("sin sesión redirige al login", async () => {
    renderizarApp("/planes", { user: null });

    expect(await screen.findByText("Tu entrenamiento, medido de verdad.")).toBeInTheDocument();
  });

  it("inicia sesión y vuelve a la página solicitada", async () => {
    server.use(
      http.post("*/api/auth/login", async ({ request }) => {
        const body = await request.json();
        expect(body).toEqual({ email: "ana@test.com", password: "Clave123!" });
        return HttpResponse.json({ user: usuario, token: "nuevo-token" });
      }),
    );
    const { user } = renderizarApp("/cuenta", { user: null });

    await user.type(await screen.findByPlaceholderText("Correo electrónico"), "ana@test.com");
    await user.type(screen.getByPlaceholderText("Contraseña"), "Clave123!");
    await user.click(screen.getAllByRole("button", { name: "Iniciar sesión" }).at(-1));

    expect(await screen.findByRole("heading", { name: "Mi cuenta" })).toBeInTheDocument();
    expect(localStorage.getItem("token")).toBe("nuevo-token");
  });

  it("muestra el error de credenciales sin cerrar nada", async () => {
    server.use(
      http.post("*/api/auth/login", () =>
        HttpResponse.json({ error: "Credenciales invalidas" }, { status: 401 }),
      ),
    );
    const { user } = renderizarApp("/", { user: null });

    await user.type(await screen.findByPlaceholderText("Correo electrónico"), "ana@test.com");
    await user.type(screen.getByPlaceholderText("Contraseña"), "mala");
    await user.click(screen.getAllByRole("button", { name: "Iniciar sesión" }).at(-1));

    expect(await screen.findByRole("alert")).toHaveTextContent("Credenciales invalidas");
  });

  it("el registro lleva a verificar el código y el código correcto inicia sesión", async () => {
    let registro;
    let verificacion;
    server.use(
      http.post("*/api/auth/register", async ({ request }) => {
        registro = await request.json();
        return HttpResponse.json(
          { message: "Te enviamos un código", email: "ana@test.com", requiereVerificacion: true },
          { status: 201 },
        );
      }),
      http.post("*/api/auth/verify-email", async ({ request }) => {
        verificacion = await request.json();
        return HttpResponse.json({ user: usuario, token: "token-verificado" });
      }),
    );
    const { user } = renderizarApp("/", { user: null });

    await user.click(await screen.findByRole("button", { name: "Registrarse" }));
    await user.type(screen.getByPlaceholderText("Nombre"), "Ana");
    await user.type(screen.getByPlaceholderText("Correo electrónico"), "ana@test.com");
    await user.type(screen.getByPlaceholderText("Contraseña"), "Clave123!");
    await user.type(screen.getByPlaceholderText("Confirmar contraseña"), "Clave123!");
    await user.click(screen.getAllByRole("button", { name: "Registrarse" }).at(-1));

    expect(await screen.findByRole("heading", { name: "Verificá tu cuenta" })).toBeInTheDocument();
    expect(registro).toEqual({ nombre: "Ana", email: "ana@test.com", password: "Clave123!" });
    // Todavía no hay sesión: recién la abre el código.
    expect(localStorage.getItem("token")).toBeNull();
    expect(screen.getByRole("button", { name: /Reenviar código en \d+ s/ })).toBeDisabled();

    await user.type(screen.getByLabelText("Código de verificación"), "123456");
    await user.click(screen.getByRole("button", { name: "Verificar" }));

    expect(await screen.findByRole("heading", { name: /Hola, Ana/ })).toBeInTheDocument();
    expect(verificacion).toEqual({ email: "ana@test.com", codigo: "123456" });
    expect(localStorage.getItem("token")).toBe("token-verificado");
  });

  it("un login de una cuenta sin verificar lleva a pedir el código", async () => {
    let reenvio;
    server.use(
      http.post("*/api/auth/login", () =>
        HttpResponse.json(
          { error: "Tenés que verificar tu email", code: "EMAIL_NOT_VERIFIED" },
          { status: 403 },
        ),
      ),
      http.post("*/api/auth/resend-verification", async ({ request }) => {
        reenvio = await request.json();
        return HttpResponse.json({ message: "Si la cuenta existe..." });
      }),
    );
    const { user } = renderizarApp("/", { user: null });

    await user.type(await screen.findByPlaceholderText("Correo electrónico"), "Agustin@Test.com");
    await user.type(screen.getByPlaceholderText("Contraseña"), "Clave123!");
    await user.click(screen.getAllByRole("button", { name: "Iniciar sesión" }).at(-1));

    expect(await screen.findByText(/Tu cuenta todavía no está verificada/)).toBeInTheDocument();
    expect(screen.getByLabelText("Correo electrónico")).toHaveValue("agustin@test.com");

    await user.click(screen.getByRole("button", { name: "Enviarme un código" }));

    expect(await screen.findByRole("status")).toHaveTextContent("te enviamos un código nuevo");
    expect(reenvio).toEqual({ email: "agustin@test.com" });
  });

  it("un código incorrecto muestra el error", async () => {
    server.use(
      http.post("*/api/auth/verify-email", () =>
        HttpResponse.json({ error: "El código es incorrecto" }, { status: 400 }),
      ),
    );
    const { user } = renderizarApp("/verificar?email=ana%40test.com&motivo=registro", {
      user: null,
    });

    await user.type(await screen.findByLabelText("Código de verificación"), "000000");
    await user.click(screen.getByRole("button", { name: "Verificar" }));

    expect(await screen.findByRole("alert")).toHaveTextContent("El código es incorrecto");
  });

  it("recuperar la contraseña envía el link y el link permite elegir una nueva", async () => {
    let pedido;
    let restablecer;
    server.use(
      http.post("*/api/auth/forgot-password", async ({ request }) => {
        pedido = await request.json();
        return HttpResponse.json({
          message:
            "Si el email está registrado, te enviamos un link para restablecer la contraseña",
        });
      }),
      http.post("*/api/auth/reset-password", async ({ request }) => {
        restablecer = await request.json();
        return HttpResponse.json({ message: "Contraseña actualizada. Ya podés iniciar sesión." });
      }),
    );
    const { user } = renderizarApp("/", { user: null });

    await user.click(await screen.findByRole("link", { name: "¿Olvidaste tu contraseña?" }));
    await user.type(screen.getByLabelText("Correo electrónico"), "ana@test.com");
    await user.click(screen.getByRole("button", { name: "Enviar link" }));

    expect(await screen.findByRole("status")).toHaveTextContent("te enviamos un link");
    expect(pedido).toEqual({ email: "ana@test.com" });

    cleanup();
    const segunda = renderizarApp(`/restablecer?token=${"a".repeat(64)}`, { user: null });
    await segunda.user.type(await screen.findByLabelText("Contraseña nueva"), "Nueva123!");
    await segunda.user.type(screen.getByLabelText("Confirmar contraseña"), "Nueva123!");
    await segunda.user.click(screen.getByRole("button", { name: "Guardar contraseña" }));

    expect(await screen.findByRole("status")).toHaveTextContent("Contraseña actualizada");
    expect(restablecer).toEqual({ token: "a".repeat(64), password: "Nueva123!" });
  });

  it("un link de recuperación vencido muestra el error", async () => {
    server.use(
      http.post("*/api/auth/reset-password", () =>
        HttpResponse.json(
          {
            error: "El link para restablecer la contraseña venció o ya se usó",
            code: "TOKEN_INVALID",
          },
          { status: 400 },
        ),
      ),
    );
    const { user } = renderizarApp(`/restablecer?token=${"b".repeat(64)}`, { user: null });

    await user.type(await screen.findByLabelText("Contraseña nueva"), "Nueva123!");
    await user.type(screen.getByLabelText("Confirmar contraseña"), "Nueva123!");
    await user.click(screen.getByRole("button", { name: "Guardar contraseña" }));

    expect(await screen.findByRole("alert")).toHaveTextContent("venció o ya se usó");
  });

  it("valida que las contraseñas coincidan al registrarse", async () => {
    const { user } = renderizarApp("/", { user: null });

    await user.click(await screen.findByRole("button", { name: "Registrarse" }));
    await user.type(screen.getByPlaceholderText("Nombre"), "Ana");
    await user.type(screen.getByPlaceholderText("Correo electrónico"), "ana@test.com");
    await user.type(screen.getByPlaceholderText("Contraseña"), "Clave123!");
    await user.type(screen.getByPlaceholderText("Confirmar contraseña"), "Otra123!");
    await user.click(screen.getAllByRole("button", { name: "Registrarse" }).at(-1));

    expect(await screen.findByRole("alert")).toHaveTextContent("Las contraseñas no coinciden");
  });

  it("cerrar sesión limpia los datos y vuelve al login", async () => {
    const { user } = renderizarApp("/cuenta");

    await user.click(await screen.findByRole("button", { name: /Cerrar sesión/ }));

    expect(await screen.findByText("Tu entrenamiento, medido de verdad.")).toBeInTheDocument();
    expect(localStorage.getItem("token")).toBeNull();
  });

  it("si el token venció, la app vuelve al login", async () => {
    server.use(
      http.get("*/api/auth/perfil", () =>
        HttpResponse.json({ error: "Token invalido" }, { status: 401 }),
      ),
    );
    renderizarApp("/cuenta");

    expect(await screen.findByText("Tu entrenamiento, medido de verdad.")).toBeInTheDocument();
  });
});

describe("roles", () => {
  it("un usuario no ve la administración y la ruta lo redirige", async () => {
    renderizarApp("/admin/usuarios");

    expect(await screen.findByRole("heading", { name: /Hola, Ana/ })).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: /Usuarios/ })).not.toBeInTheDocument();
  });

  it("refresca el rol al abrir la app: si ahora es admin ve la administración", async () => {
    server.use(
      http.get("*/api/auth/perfil", () =>
        HttpResponse.json({ user: { ...usuario, rol: "admin" } }),
      ),
    );
    renderizarApp("/");

    expect(await screen.findByRole("link", { name: /Usuarios/ })).toBeInTheDocument();
    expect(screen.getByText("Admin")).toBeInTheDocument();
  });

  it("el admin cambia el rol de otra cuenta", async () => {
    let cuentas = [
      { ...admin, workoutCount: 0 },
      { ...usuario, workoutCount: 12 },
    ];
    let cambio;
    server.use(
      http.get("*/api/auth/perfil", () => HttpResponse.json({ user: admin })),
      http.get("*/api/users", () => HttpResponse.json({ users: cuentas })),
      http.patch("*/api/users/:id/rol", async ({ params, request }) => {
        cambio = { id: Number(params.id), ...(await request.json()) };
        cuentas = cuentas.map((cuenta) =>
          cuenta.id === cambio.id ? { ...cuenta, rol: cambio.rol } : cuenta,
        );
        return HttpResponse.json({ user: { ...usuario, rol: "admin" } });
      }),
    );
    window.confirm = () => true;
    const { user } = renderizarApp("/admin/usuarios", { user: admin });

    const fila = (await screen.findByRole("cell", { name: "Ana Pérez" })).closest("tr");
    expect(within(fila).getByText("12")).toBeInTheDocument();
    // No puede modificarse a sí mismo.
    const filaAdmin = screen.getByText("(vos)").closest("tr");
    expect(within(filaAdmin).queryByRole("button")).not.toBeInTheDocument();

    await user.click(within(fila).getByRole("button", { name: "Hacer admin a Ana Pérez" }));

    expect(await screen.findByRole("status")).toHaveTextContent(
      "Ana Pérez ahora es administrador.",
    );
    expect(cambio).toEqual({ id: 2, rol: "admin" });
    await waitFor(() =>
      expect(within(fila).getByRole("button", { name: /Quitar admin/ })).toBeInTheDocument(),
    );
  });
});
