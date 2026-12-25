import { describe, expect, it } from 'vitest';
import { Exercise, MuscleGroup, TrainingProgram } from '../../src/models';
import { api, bearer, createAdmin, createGlobalCatalog, createUser, createWorkout } from '../helpers/fixtures';

/**
 * Todos los listados se pueden paginar (?page=&limit=) y ordenar (?sort=&order=), y
 * combinan eso con la búsqueda. Sin page ni limit devuelven el listado completo.
 */
const names = (items: { nombre: string }[]) => items.map((item) => item.nombre);

describe('paginación y orden de ejercicios', () => {
  async function setup() {
    const ana = await createUser();
    const rows = ['Bravo', 'Alfa', 'Delta', 'Charlie', 'Eco'].map((nombre, index) => ({
      nombre,
      dificultad: (['avanzado', 'principiante', 'intermedio'] as const)[index % 3],
      userId: ana.user.id
    }));
    await Exercise.bulkCreate(rows);
    return ana;
  }

  it('pagina con el total y respeta el orden por nombre', async () => {
    const ana = await setup();

    const first = await api().get('/api/exercises').query({ page: 1, limit: 2 }).set(bearer(ana.token)).expect(200);
    expect(names(first.body.exercises)).toEqual(['Alfa', 'Bravo']);
    expect(first.body.pagination).toEqual({ page: 1, limit: 2, total: 5, totalPages: 3 });

    const last = await api().get('/api/exercises').query({ page: 3, limit: 2 }).set(bearer(ana.token)).expect(200);
    expect(names(last.body.exercises)).toEqual(['Eco']);
  });

  it('ordena por nombre descendente y por dificultad (de principiante a avanzado)', async () => {
    const ana = await setup();

    const desc = await api().get('/api/exercises').query({ sort: 'nombre', order: 'desc' }).set(bearer(ana.token));
    expect(names(desc.body.exercises)).toEqual(['Eco', 'Delta', 'Charlie', 'Bravo', 'Alfa']);

    const byDifficulty = await api()
      .get('/api/exercises')
      .query({ sort: 'dificultad', order: 'asc' })
      .set(bearer(ana.token));
    expect(byDifficulty.body.exercises.map((item: { dificultad: string }) => item.dificultad)).toEqual([
      'principiante',
      'principiante',
      'intermedio',
      'avanzado',
      'avanzado'
    ]);
  });

  it('sin page ni limit devuelve todo, sin paginación', async () => {
    const ana = await setup();

    const response = await api().get('/api/exercises').set(bearer(ana.token)).expect(200);
    expect(response.body.exercises).toHaveLength(5);
    expect(response.body.pagination).toBeUndefined();
  });

  it('el total de la página respeta la búsqueda', async () => {
    const ana = await setup();

    const response = await api()
      .get('/api/exercises')
      .query({ q: 'a', page: 1, limit: 2, sort: 'nombre' })
      .set(bearer(ana.token))
      .expect(200);
    // Contienen "a": Alfa, Bravo, Delta, Charlie.
    expect(response.body.pagination.total).toBe(4);
    expect(names(response.body.exercises)).toEqual(['Alfa', 'Bravo']);
  });

  it('valida los parámetros de orden y página', async () => {
    const ana = await setup();
    await api().get('/api/exercises').query({ sort: 'password' }).set(bearer(ana.token)).expect(400);
    await api().get('/api/exercises').query({ order: 'arriba' }).set(bearer(ana.token)).expect(400);
    await api().get('/api/exercises').query({ limit: 500 }).set(bearer(ana.token)).expect(400);
  });
});

describe('paginación y orden de planes', () => {
  async function setup() {
    const ana = await createUser();
    await TrainingProgram.bulkCreate([
      { nombre: 'C', estado: 'pausado', userId: ana.user.id },
      { nombre: 'A', estado: 'activo', userId: ana.user.id },
      { nombre: 'B', estado: 'finalizado', userId: ana.user.id }
    ]);
    return ana;
  }

  it('ordena por estado', async () => {
    const ana = await setup();

    const response = await api()
      .get('/api/training-programs')
      .query({ sort: 'estado', order: 'asc', page: 1, limit: 10 })
      .set(bearer(ana.token))
      .expect(200);
    expect(response.body.trainingPrograms.map((program: { estado: string }) => program.estado)).toEqual([
      'activo',
      'finalizado',
      'pausado'
    ]);
  });

  it('pagina con el total y respeta el orden por nombre', async () => {
    const ana = await setup();

    const response = await api()
      .get('/api/training-programs')
      .query({ sort: 'nombre', order: 'asc', page: 2, limit: 2 })
      .set(bearer(ana.token))
      .expect(200);
    expect(response.body.pagination).toEqual({ page: 2, limit: 2, total: 3, totalPages: 2 });
    expect(names(response.body.trainingPrograms)).toEqual(['C']);
  });

  it('sin page ni limit devuelve todo, sin paginación', async () => {
    const ana = await setup();

    const response = await api().get('/api/training-programs').set(bearer(ana.token)).expect(200);
    expect(response.body.trainingPrograms).toHaveLength(3);
    expect(response.body.pagination).toBeUndefined();
  });

  it('valida los parámetros de orden, página y estado', async () => {
    const ana = await setup();
    await api().get('/api/training-programs').query({ sort: 'userId' }).set(bearer(ana.token)).expect(400);
    await api().get('/api/training-programs').query({ order: 'arriba' }).set(bearer(ana.token)).expect(400);
    await api().get('/api/training-programs').query({ limit: 500 }).set(bearer(ana.token)).expect(400);
    await api().get('/api/training-programs').query({ estado: 'borrador' }).set(bearer(ana.token)).expect(400);
  });
});

describe('paginación y orden del resto de los listados', () => {
  it('grupos musculares: búsqueda, orden y página', async () => {
    const ana = await createUser();
    await MuscleGroup.bulkCreate(['Pecho', 'Piernas', 'Espalda', 'Pantorrillas'].map((nombre) => ({ nombre, userId: null })));

    const response = await api()
      .get('/api/muscle-groups')
      .query({ q: 'p', sort: 'nombre', order: 'desc', page: 1, limit: 2 })
      .set(bearer(ana.token))
      .expect(200);
    expect(names(response.body.muscleGroups)).toEqual(['Piernas', 'Pecho']);
    expect(response.body.pagination.total).toBe(4);
  });

  it('rutinas: orden por nombre con sus ejercicios incluidos', async () => {
    const { sentadilla } = await createGlobalCatalog();
    const ana = await createUser();
    for (const nombre of ['Piernas', 'Brazos', 'Torso']) {
      await api()
        .post('/api/workout-templates')
        .set(bearer(ana.token))
        .send({ nombre, ejercicios: [{ exerciseId: sentadilla.id, repeticiones: 5 }] })
        .expect(201);
    }

    const response = await api()
      .get('/api/workout-templates')
      .query({ sort: 'nombre', order: 'asc', page: 1, limit: 2 })
      .set(bearer(ana.token))
      .expect(200);
    expect(names(response.body.workoutTemplates)).toEqual(['Brazos', 'Piernas']);
    expect(response.body.workoutTemplates[0].workoutTemplateExercises).toHaveLength(1);
    expect(response.body.pagination).toMatchObject({ total: 3, totalPages: 2 });
  });

  it('historial: orden por nombre, sin perder la paginación', async () => {
    const { sentadilla } = await createGlobalCatalog();
    const ana = await createUser();
    const serie = [{ exerciseId: sentadilla.id, repeticiones: 5, peso: 80 }];
    for (const nombre of ['Torso', 'Piernas', 'Espalda']) {
      await createWorkout(ana.token, { nombre, series: serie });
    }

    const response = await api()
      .get('/api/workouts')
      .query({ sort: 'nombre', order: 'asc', page: 1, limit: 2 })
      .set(bearer(ana.token))
      .expect(200);
    expect(names(response.body.workouts)).toEqual(['Espalda', 'Piernas']);
    expect(response.body.pagination).toMatchObject({ total: 3, totalPages: 2 });
  });

  it('usuarios: página y orden por cantidad de entrenamientos', async () => {
    const { sentadilla } = await createGlobalCatalog();
    const admin = await createAdmin();
    const ana = await createUser({ nombre: 'Ana' });
    await createUser({ nombre: 'Beto' });
    const serie = [{ exerciseId: sentadilla.id, repeticiones: 5, peso: 80 }];
    await createWorkout(ana.token, { nombre: 'Uno', series: serie });
    await createWorkout(ana.token, { nombre: 'Dos', series: serie });

    const response = await api()
      .get('/api/users')
      .query({ sort: 'workoutCount', order: 'desc', page: 1, limit: 2 })
      .set(bearer(admin.token))
      .expect(200);
    expect(response.body.users[0]).toMatchObject({ nombre: 'Ana', workoutCount: 2 });
    expect(response.body.pagination).toEqual({ page: 1, limit: 2, total: 3, totalPages: 2 });

    const byName = await api().get('/api/users').query({ sort: 'nombre', order: 'asc' }).set(bearer(admin.token));
    expect(names(byName.body.users)).toEqual(['Admin', 'Ana', 'Beto']);
  });
});

