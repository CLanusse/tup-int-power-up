import { describe, expect, it } from 'vitest';
import { Exercise, ExerciseMuscleGroup, TrainingProgram, WorkoutTemplate } from '../../src/models';
import { api, bearer, createGlobalCatalog, createUser, createWorkout } from '../helpers/fixtures';

/**
 * Búsquedas de los listados: se resuelven en la base (?q= y filtros), sin distinguir
 * mayúsculas ni acentos, y nunca devuelven recursos privados de otro usuario.
 */
const names = (items: { nombre: string }[]) => items.map((item) => item.nombre);

describe('búsqueda de planes', () => {
  it('busca planes por nombre y filtra por estado', async () => {
    const ana = await createUser();
    await TrainingProgram.create({ nombre: 'Fuerza base', userId: ana.user.id, estado: 'finalizado' });
    await TrainingProgram.create({ nombre: 'Definición', userId: ana.user.id, estado: 'pausado' });
    await TrainingProgram.create({ nombre: 'Fuerza máxima', userId: null, estado: 'activo' });

    const fuerza = await api().get('/api/training-programs').query({ q: 'fuerza' }).set(bearer(ana.token)).expect(200);
    expect(names(fuerza.body.trainingPrograms).sort()).toEqual(['Fuerza base', 'Fuerza máxima']);

    const definicion = await api().get('/api/training-programs').query({ q: 'definicion' }).set(bearer(ana.token));
    expect(names(definicion.body.trainingPrograms)).toEqual(['Definición']);

    const finalizados = await api()
      .get('/api/training-programs')
      .query({ estado: 'finalizado' })
      .set(bearer(ana.token))
      .expect(200);
    expect(names(finalizados.body.trainingPrograms)).toEqual(['Fuerza base']);
  });
});

describe('búsqueda de ejercicios', () => {
  async function setup() {
    const catalog = await createGlobalCatalog();
    const ana = await createUser();
    const beto = await createUser();
    const bulgara = await Exercise.create({
      nombre: 'Sentadilla búlgara',
      descripcion: 'Unilateral con banco',
      dificultad: 'avanzado',
      userId: ana.user.id
    });
    await ExerciseMuscleGroup.bulkCreate([
      { exerciseId: bulgara.id, muscleGroupId: catalog.piernas.id },
      { exerciseId: bulgara.id, muscleGroupId: catalog.pecho.id }
    ]);
    await Exercise.create({ nombre: 'Sentadilla de Beto', dificultad: 'avanzado', userId: beto.user.id });
    return { ...catalog, ana };
  }

  it('busca sin acentos en nombre y descripción, sin ver ejercicios de otros', async () => {
    const { ana } = await setup();

    const byName = await api().get('/api/exercises').query({ q: 'bulgara' }).set(bearer(ana.token)).expect(200);
    expect(names(byName.body.exercises)).toEqual(['Sentadilla búlgara']);

    const all = await api().get('/api/exercises').query({ q: 'SENTADILLA' }).set(bearer(ana.token)).expect(200);
    expect(names(all.body.exercises)).toEqual(['Sentadilla', 'Sentadilla búlgara']);

    const byDescription = await api().get('/api/exercises').query({ q: 'banco' }).set(bearer(ana.token)).expect(200);
    expect(names(byDescription.body.exercises)).toEqual(['Sentadilla búlgara']);
  });

  it('filtra por dificultad y por grupo, combinados con la búsqueda', async () => {
    const { ana, piernas } = await setup();

    const avanzados = await api().get('/api/exercises').query({ dificultad: 'avanzado' }).set(bearer(ana.token)).expect(200);
    expect(names(avanzados.body.exercises)).toEqual(['Sentadilla búlgara']);

    const piernasQ = await api()
      .get('/api/exercises')
      .query({ muscleGroupId: piernas.id, q: 'sentadilla', dificultad: 'intermedio' })
      .set(bearer(ana.token))
      .expect(200);
    expect(names(piernasQ.body.exercises)).toEqual(['Sentadilla']);
  });

  it('el filtro por grupo conserva todos los grupos de cada ejercicio', async () => {
    const { ana, piernas } = await setup();

    const response = await api().get('/api/exercises').query({ muscleGroupId: piernas.id, q: 'bulgara' }).set(bearer(ana.token));
    expect(response.body.exercises[0].muscleGroups).toHaveLength(2);
  });

  it('valida los filtros', async () => {
    const { ana } = await setup();
    await api().get('/api/exercises').query({ dificultad: 'experto' }).set(bearer(ana.token)).expect(400);
    await api().get('/api/exercises').query({ q: 'x'.repeat(101) }).set(bearer(ana.token)).expect(400);
  });
});

describe('búsqueda de rutinas', () => {
  it('busca rutinas por nombre sin acentos', async () => {
    const ana = await createUser();
    const beto = await createUser();
    await WorkoutTemplate.create({ nombre: 'Piernas y gluteos', userId: null });
    await WorkoutTemplate.create({ nombre: 'Glúteos y core', userId: ana.user.id });
    await WorkoutTemplate.create({ nombre: 'Glúteos de Beto', userId: beto.user.id });

    const response = await api().get('/api/workout-templates').query({ q: 'gluteos' }).set(bearer(ana.token)).expect(200);
    expect(names(response.body.workoutTemplates).sort()).toEqual(['Glúteos y core', 'Piernas y gluteos']);
  });
});

describe('búsqueda en el historial', () => {
  it('combina el texto con las fechas y la paginación', async () => {
    const { sentadilla } = await createGlobalCatalog();
    const ana = await createUser();
    const serie = [{ exerciseId: sentadilla.id, repeticiones: 5, peso: 80 }];

    await createWorkout(ana.token, { nombre: 'Piernas pesado', timestamp: '2026-10-01T18:00:00.000Z', series: serie });
    await createWorkout(ana.token, { nombre: 'Piernas liviano', timestamp: '2026-11-01T18:00:00.000Z', series: serie });
    await createWorkout(ana.token, { nombre: 'Torso', timestamp: '2026-11-02T18:00:00.000Z', series: serie });

    const piernas = await api().get('/api/workouts').query({ q: 'PIERNAS', limit: 1 }).set(bearer(ana.token)).expect(200);
    expect(piernas.body.pagination).toMatchObject({ total: 2, totalPages: 2 });
    expect(names(piernas.body.workouts)).toEqual(['Piernas liviano']);

    const noviembre = await api()
      .get('/api/workouts')
      .query({ q: 'piernas', from: '2026-10-15T00:00:00.000Z' })
      .set(bearer(ana.token))
      .expect(200);
    expect(names(noviembre.body.workouts)).toEqual(['Piernas liviano']);
  });
});
