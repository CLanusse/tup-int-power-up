import { beforeEach, describe, expect, it, vi } from "vitest";
import { server } from "../test/server";
import { TOKEN_KEY } from "../services/api";
import { login, register } from "../services/authService";
import {
  createExercise,
  deleteExercise,
  getExercises,
  getMuscleGroups,
  createMuscleGroup,
  updateExercise,
} from "../services/exerciseService";
import { getProgramAdherence, getSummary } from "../services/metricsService";
import {
  createProgramWeek,
  createScheduledWorkout,
  createTrainingProgram,
  deleteTrainingProgram,
} from "../services/planningService";
import { changePassword, getProfile, updateProfile } from "../services/profileService";
import { createRoutine, deleteRoutine, getRoutines } from "../services/routineService";
import { getUsers, updateUserRole } from "../services/userService";
import { createWorkout, getWorkout, getWorkouts } from "../services/workoutService";
import { resetDb } from "./data/db";
import { ADMIN_ACCOUNT, DEMO_ACCOUNT } from "./data/seed";
import { handlers } from "./handlers";

/**
 * Tests de la API simulada: usan los servicios reales del frontend contra los
 * handlers del mock, para comprobar que respetan el contrato del backend.
 */

async function signIn({ email, password }) {
  const { token, user } = await login(email, password);
  localStorage.setItem(TOKEN_KEY, token);
  return user;
}

async function signUp(nombre, email) {
  const { token, user } = await register(nombre, email, "Clave123!");
  localStorage.setItem(TOKEN_KEY, token);
  return user;
}

beforeEach(() => {
  server.use(...handlers);
  resetDb();
});

describe("autenticación y cuenta", () => {
  it("inicia sesión con la cuenta demo y devuelve un JWT sin exponer la contraseña", async () => {
    const { token, user } = await login(DEMO_ACCOUNT.email, DEMO_ACCOUNT.password);

    expect(token.split(".")).toHaveLength(3);
    expect(user).toMatchObject({ email: DEMO_ACCOUNT.email, rol: "usuario" });
    expect(user).not.toHaveProperty("password");
  });

  it("rechaza credenciales inválidas con 401", async () => {
    await expect(login(DEMO_ACCOUNT.email, "incorrecta")).rejects.toMatchObject({
      status: 401,
      message: "Credenciales invalidas",
    });
  });

  it("valida el registro por campo y evita emails duplicados", async () => {
    await expect(register("A", "no-es-email", "123")).rejects.toMatchObject({
      status: 400,
      message: expect.stringContaining("El email debe tener un formato valido"),
    });
    await expect(register("Otro Demo", DEMO_ACCOUNT.email, "Clave123!")).rejects.toMatchObject({
      status: 409,
    });
  });

  it("toda cuenta nueva se registra con rol usuario", async () => {
    const user = await signUp("Lucía Test", "lucia@test.com");
    expect(user.rol).toBe("usuario");
  });

  it("actualiza el perfil y cambia la contraseña verificando la actual", async () => {
    await signIn(DEMO_ACCOUNT);

    const { user, token } = await updateProfile({ nombre: "Demo Editado" });
    expect(user.nombre).toBe("Demo Editado");
    expect(token).toBeTruthy();

    await expect(changePassword("mal", "NuevaClave1!")).rejects.toMatchObject({ status: 400 });
    await changePassword(DEMO_ACCOUNT.password, "NuevaClave1!");
    await expect(login(DEMO_ACCOUNT.email, "NuevaClave1!")).resolves.toHaveProperty("token");
  });

  it("sin token responde 401 y una sesión vencida avisa a la app", async () => {
    await expect(getProfile()).rejects.toMatchObject({ status: 401 });

    const listener = vi.fn();
    window.addEventListener("auth:unauthorized", listener);
    localStorage.setItem(TOKEN_KEY, "token.invalido.firma");
    await expect(getProfile()).rejects.toMatchObject({ status: 401 });
    expect(listener).toHaveBeenCalledOnce();
    window.removeEventListener("auth:unauthorized", listener);
  });
});

describe("recursos globales y personales", () => {
  it("un usuario ve el catálogo global pero no puede modificarlo", async () => {
    await signIn(DEMO_ACCOUNT);
    const exercises = await getExercises();
    const global = exercises.find((exercise) => exercise.userId === null);

    expect(exercises.length).toBeGreaterThanOrEqual(12);
    expect(global.muscleGroups.length).toBeGreaterThan(0);
    await expect(updateExercise(global.id, { nombre: "Cambio" })).rejects.toMatchObject({
      status: 403,
      message: "Solo un administrador puede modificar un ejercicio global",
    });
  });

  it("los recursos personales son privados: otro usuario recibe 404", async () => {
    await signUp("Ana", "ana@test.com");
    const propio = await createExercise({ nombre: "Curl de Ana" });

    await signUp("Beto", "beto@test.com");
    const visibles = await getExercises();
    expect(visibles.some((exercise) => exercise.id === propio.id)).toBe(false);
    await expect(deleteExercise(propio.id)).rejects.toMatchObject({ status: 404 });
  });

  it("solo un admin crea recursos globales", async () => {
    await signIn(DEMO_ACCOUNT);
    await expect(createExercise({ nombre: "Global trucho", global: true })).rejects.toMatchObject({
      status: 403,
    });

    await signIn(ADMIN_ACCOUNT);
    const creado = await createExercise({ nombre: "Press Pallof", global: true });
    expect(creado.userId).toBeNull();
  });

  it("no permite grupos musculares con nombres repetidos", async () => {
    await signIn(DEMO_ACCOUNT);
    await expect(createMuscleGroup({ nombre: "pecho" })).rejects.toMatchObject({ status: 409 });
    await createMuscleGroup({ nombre: "Antebrazos" });
    expect((await getMuscleGroups()).map((group) => group.nombre)).toContain("Antebrazos");
  });

  it("una rutina global solo puede incluir ejercicios globales", async () => {
    await signIn(ADMIN_ACCOUNT);
    const personal = await createExercise({ nombre: "Ejercicio del admin" });

    await expect(
      createRoutine({
        nombre: "Rutina global",
        global: true,
        ejercicios: [{ exerciseId: personal.id, repeticiones: 10 }],
      }),
    ).rejects.toMatchObject({ status: 400 });
  });
});

describe("rutinas, planes y registro de actividad", () => {
  it("guarda la rutina con sus ejercicios ordenados", async () => {
    await signIn(DEMO_ACCOUNT);
    const [sentadilla, plancha] = (await getExercises()).filter((exercise) =>
      ["Sentadilla", "Plancha"].includes(exercise.nombre),
    );

    const rutina = await createRoutine({
      nombre: "Piernas en casa",
      ejercicios: [
        { exerciseId: sentadilla.id, repeticiones: 12, peso: 20, rpeObjetivo: 8 },
        { exerciseId: plancha.id, repeticiones: 1 },
      ],
    });

    expect(rutina.workoutTemplateExercises.map((line) => line.orden)).toEqual([1, 2]);
    expect(rutina.workoutTemplateExercises[0]).toMatchObject({ peso: 20, rpeObjetivo: 8 });
    expect((await getRoutines())[0].id).toBe(rutina.id);
  });

  it("no registra entrenamientos con fecha futura", async () => {
    await signIn(DEMO_ACCOUNT);
    const [ejercicio] = await getExercises();
    const manana = new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString();

    await expect(
      createWorkout({
        nombre: "Del futuro",
        timestamp: manana,
        series: [{ exerciseId: ejercicio.id, repeticiones: 5, peso: 50 }],
      }),
    ).rejects.toMatchObject({ status: 400 });
  });

  it("protege el historial: un ejercicio con series no se puede borrar", async () => {
    await signUp("Tomás", "tomas@test.com");
    const propio = await createExercise({ nombre: "Sentadilla búlgara" });
    await createWorkout({
      nombre: "Piernas",
      series: [{ exerciseId: propio.id, repeticiones: 10, peso: 16 }],
    });

    await expect(deleteExercise(propio.id)).rejects.toMatchObject({
      status: 409,
      message: expect.stringContaining("1 series registradas"),
    });
  });

  it("registrar una sesión del plan actualiza el cumplimiento", async () => {
    await signUp("Pía", "pia@test.com");
    const [rutina] = await getRoutines();
    const plan = await createTrainingProgram({ nombre: "Mi plan" });
    const semana = await createProgramWeek({ trainingProgramId: plan.id, numeroSemana: 1 });
    const sesion = await createScheduledWorkout({
      programWeekId: semana.id,
      workoutTemplateId: rutina.id,
      nombre: "Día 1",
      orden: 1,
      diaSemana: 1,
    });

    const antes = (await getProgramAdherence(plan.id))[0];
    expect(antes).toMatchObject({ totalProgramadas: 1, totalRealizadas: 0, porcentaje: 0 });

    const ejercicio = rutina.workoutTemplateExercises[0].exercise;
    const workout = await createWorkout({
      nombre: "Día 1 realizado",
      scheduledWorkoutId: sesion.id,
      series: [{ exerciseId: ejercicio.id, repeticiones: 10, peso: 40 }],
    });
    // La rutina se toma de la sesión programada.
    expect(workout.workoutTemplateId).toBe(rutina.id);
    expect(workout.scheduledWorkout.programWeek.trainingProgram.nombre).toBe("Mi plan");

    const despues = (await getProgramAdherence(plan.id))[0];
    expect(despues).toMatchObject({ totalRealizadas: 1, porcentaje: 100, proximaSesion: null });

    // Borrar el plan conserva el entrenamiento y desvincula la sesión.
    await deleteTrainingProgram(plan.id);
    expect((await getWorkout(workout.id)).scheduledWorkoutId).toBeNull();
  });

  it("una rutina programada en un plan no se puede borrar", async () => {
    await signIn(ADMIN_ACCOUNT);
    const rutina = (await getRoutines()).find((item) => item.nombre === "Full body inicial");
    await expect(deleteRoutine(rutina.id)).rejects.toMatchObject({ status: 409 });
  });
});

describe("historial y métricas de la cuenta demo", () => {
  it("pagina el historial del más reciente al más antiguo", async () => {
    await signIn(DEMO_ACCOUNT);
    const { workouts, pagination } = await getWorkouts({ page: 1, limit: 5 });

    expect(pagination.total).toBeGreaterThanOrEqual(9);
    expect(workouts).toHaveLength(5);
    const fechas = workouts.map((workout) => Date.parse(workout.timestamp));
    expect([...fechas].sort((a, b) => b - a)).toEqual(fechas);
    expect(workouts[0].series.length).toBeGreaterThan(0);
  });

  it("calcula el resumen con las mismas fórmulas que el backend", async () => {
    await signIn(DEMO_ACCOUNT);
    const summary = await getSummary();
    const { pagination } = await getWorkouts({ limit: 100 });

    expect(summary.workouts).toBe(pagination.total);
    expect(summary.totalSets).toBe(summary.workouts * 12);
    expect(summary.totalVolume).toBeGreaterThan(0);
    expect(summary.averageRpe).toBeGreaterThan(6);
  });

  it("el plan global muestra el cumplimiento de la demo con sesiones pendientes", async () => {
    await signIn(DEMO_ACCOUNT);
    const [plan] = await getProgramAdherence();

    expect(plan).toMatchObject({ nombre: "Hipertrofia base 4 semanas", esGlobal: true });
    expect(plan.totalProgramadas).toBe(12);
    expect(plan.totalRealizadas).toBeGreaterThanOrEqual(9);
    expect(plan.proximaSesion).not.toBeNull();
  });
});

describe("administración", () => {
  it("solo el admin lista cuentas y no puede quitarse su propio rol", async () => {
    await signIn(DEMO_ACCOUNT);
    await expect(getUsers()).rejects.toMatchObject({ status: 403 });

    const admin = await signIn(ADMIN_ACCOUNT);
    const users = await getUsers();
    expect(users.find((user) => user.email === DEMO_ACCOUNT.email).workoutCount).toBeGreaterThan(0);
    await expect(updateUserRole(admin.id, "usuario")).rejects.toMatchObject({ status: 400 });
  });
});
