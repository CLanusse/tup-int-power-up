import { describe, expect, it } from 'vitest';
import { Workout, WorkoutSet } from '../../src/models';
import { api, bearer, createGlobalCatalog, createUser, createWorkout } from '../helpers/fixtures';

describe('registro de entrenamientos', () => {
  it('registra un entrenamiento libre con series, RIR y RPE', async () => {
    const { sentadilla } = await createGlobalCatalog();
    const ana = await createUser();

    const workout = await createWorkout(ana.token, {
      nombre: 'Piernas',
      timestamp: '2026-11-10T20:00:00.000Z',
      series: [
        { exerciseId: sentadilla.id, repeticiones: 5, peso: 100, rir: 2, rpe: 8 },
        { exerciseId: sentadilla.id, repeticiones: 5, peso: 105 }
      ]
    });

    expect(workout).toMatchObject({ nombre: 'Piernas', userId: ana.user.id, workoutTemplateId: null, scheduledWorkoutId: null });
    expect(workout.series).toHaveLength(2);
    expect(workout.series[0]).toMatchObject({ repeticiones: 5, peso: 100, rir: 2, rpe: 8, exercise: { nombre: 'Sentadilla' } });
  });

  it('exige al menos una serie', async () => {
    const ana = await createUser();
    await api().post('/api/workouts').set(bearer(ana.token)).send({ nombre: 'Vacío' }).expect(400);
    await api().post('/api/workouts').set(bearer(ana.token)).send({ nombre: 'Vacío', series: [] }).expect(400);
  });

  it('rechaza fechas futuras', async () => {
    const { sentadilla } = await createGlobalCatalog();
    const ana = await createUser();
    const future = new Date(Date.now() + 2 * 24 * 60 * 60 * 1000).toISOString();

    const response = await api().post('/api/workouts').set(bearer(ana.token)).send({
      nombre: 'Futuro',
      timestamp: future,
      series: [{ exerciseId: sentadilla.id, repeticiones: 5, peso: 100 }]
    }).expect(400);

    expect(response.body.error).toMatch(/fecha futura/);
  });

  it('no permite usar ejercicios personales de otro usuario', async () => {
    const ana = await createUser();
    const beto = await createUser();
    const ajeno = await api().post('/api/exercises').set(bearer(beto.token)).send({ nombre: 'Ajeno' }).expect(201);

    await api().post('/api/workouts').set(bearer(ana.token)).send({
      nombre: 'Trampa',
      series: [{ exerciseId: ajeno.body.exercise.id, repeticiones: 5, peso: 10 }]
    }).expect(400);

    expect(await Workout.count()).toBe(0);
  });

  it('vincula una sesión programada y toma su rutina', async () => {
    const { sentadilla } = await createGlobalCatalog();
    const ana = await createUser();
    const template = await api().post('/api/workout-templates').set(bearer(ana.token)).send({ nombre: 'Rutina' }).expect(201);
    const plan = await api().post('/api/training-programs').set(bearer(ana.token)).send({ nombre: 'Plan' }).expect(201);
    const week = await api().post('/api/program-weeks').set(bearer(ana.token))
      .send({ trainingProgramId: plan.body.trainingProgram.id, numeroSemana: 1 }).expect(201);
    const session = await api().post('/api/scheduled-workouts').set(bearer(ana.token)).send({
      programWeekId: week.body.programWeek.id,
      workoutTemplateId: template.body.workoutTemplate.id,
      nombre: 'Día 1',
      orden: 1
    }).expect(201);

    const workout = await createWorkout(ana.token, {
      nombre: 'Día 1 realizado',
      scheduledWorkoutId: session.body.scheduledWorkout.id,
      series: [{ exerciseId: sentadilla.id, repeticiones: 5, peso: 100 }]
    });

    expect(workout.workoutTemplateId).toBe(template.body.workoutTemplate.id);
    expect(workout.scheduledWorkout).toMatchObject({
      nombre: 'Día 1',
      programWeek: { numeroSemana: 1, trainingProgram: { nombre: 'Plan' } }
    });
  });

  it('no permite vincular una sesión del plan de otro usuario', async () => {
    const { sentadilla } = await createGlobalCatalog();
    const ana = await createUser();
    const beto = await createUser();
    const template = await api().post('/api/workout-templates').set(bearer(beto.token)).send({ nombre: 'Rutina' }).expect(201);
    const plan = await api().post('/api/training-programs').set(bearer(beto.token)).send({ nombre: 'Plan' }).expect(201);
    const week = await api().post('/api/program-weeks').set(bearer(beto.token))
      .send({ trainingProgramId: plan.body.trainingProgram.id, numeroSemana: 1 }).expect(201);
    const session = await api().post('/api/scheduled-workouts').set(bearer(beto.token)).send({
      programWeekId: week.body.programWeek.id,
      workoutTemplateId: template.body.workoutTemplate.id,
      nombre: 'Día 1',
      orden: 1
    }).expect(201);

    await api().post('/api/workouts').set(bearer(ana.token)).send({
      nombre: 'Robado',
      scheduledWorkoutId: session.body.scheduledWorkout.id,
      series: [{ exerciseId: sentadilla.id, repeticiones: 5, peso: 100 }]
    }).expect(404);
  });

  it('edita un entrenamiento reemplazando sus series', async () => {
    const { sentadilla, banca } = await createGlobalCatalog();
    const ana = await createUser();
    const workout = await createWorkout(ana.token, {
      nombre: 'Original',
      series: [{ exerciseId: sentadilla.id, repeticiones: 5, peso: 100 }]
    });

    const response = await api().put(`/api/workouts/${workout.id}`).set(bearer(ana.token)).send({
      nombre: 'Corregido',
      series: [
        { exerciseId: banca.id, repeticiones: 8, peso: 60 },
        { exerciseId: banca.id, repeticiones: 8, peso: 62.5, rpe: 9 }
      ]
    }).expect(200);

    expect(response.body.workout.nombre).toBe('Corregido');
    expect(response.body.workout.series.map((set: { peso: number }) => set.peso)).toEqual([60, 62.5]);
    expect(await WorkoutSet.count()).toBe(2);
  });

  it('un entrenamiento ajeno no se puede ver, editar ni borrar', async () => {
    const { sentadilla } = await createGlobalCatalog();
    const ana = await createUser();
    const beto = await createUser();
    const workout = await createWorkout(beto.token, {
      nombre: 'De Beto',
      series: [{ exerciseId: sentadilla.id, repeticiones: 5, peso: 100 }]
    });

    await api().get(`/api/workouts/${workout.id}`).set(bearer(ana.token)).expect(404);
    await api().put(`/api/workouts/${workout.id}`).set(bearer(ana.token)).send({ nombre: 'Mío' }).expect(404);
    await api().delete(`/api/workouts/${workout.id}`).set(bearer(ana.token)).expect(404);
  });

  it('elimina un entrenamiento junto con sus series', async () => {
    const { sentadilla } = await createGlobalCatalog();
    const ana = await createUser();
    const workout = await createWorkout(ana.token, {
      nombre: 'Borrar',
      series: [{ exerciseId: sentadilla.id, repeticiones: 5, peso: 100 }]
    });

    await api().delete(`/api/workouts/${workout.id}`).set(bearer(ana.token)).expect(204);
    expect(await WorkoutSet.count()).toBe(0);
  });
});

describe('historial paginado', () => {
  async function seedHistory(token: string, exerciseId: number, total: number) {
    for (let day = 1; day <= total; day += 1) {
      await createWorkout(token, {
        nombre: `Sesión ${day}`,
        timestamp: `2026-10-${String(day).padStart(2, '0')}T18:00:00.000Z`,
        series: [
          { exerciseId, repeticiones: 5, peso: 100 },
          { exerciseId, repeticiones: 5, peso: 100 }
        ]
      });
    }
  }

  it('devuelve las sesiones más recientes primero con datos de paginación', async () => {
    const { sentadilla } = await createGlobalCatalog();
    const ana = await createUser();
    await seedHistory(ana.token, sentadilla.id, 5);

    const page1 = await api().get('/api/workouts?page=1&limit=2').set(bearer(ana.token)).expect(200);
    const page3 = await api().get('/api/workouts?page=3&limit=2').set(bearer(ana.token)).expect(200);

    expect(page1.body.workouts.map((workout: { nombre: string }) => workout.nombre)).toEqual(['Sesión 5', 'Sesión 4']);
    // Cada entrenamiento trae todas sus series: el JOIN no afecta la paginación.
    expect(page1.body.workouts[0].series).toHaveLength(2);
    expect(page1.body.pagination).toEqual({ page: 1, limit: 2, total: 5, totalPages: 3 });
    expect(page3.body.workouts.map((workout: { nombre: string }) => workout.nombre)).toEqual(['Sesión 1']);
  });

  it('filtra por rango de fechas', async () => {
    const { sentadilla } = await createGlobalCatalog();
    const ana = await createUser();
    await seedHistory(ana.token, sentadilla.id, 5);

    const response = await api()
      .get('/api/workouts?from=2026-10-02T00:00:00.000Z&to=2026-10-03T23:59:59.000Z')
      .set(bearer(ana.token))
      .expect(200);

    expect(response.body.workouts.map((workout: { nombre: string }) => workout.nombre)).toEqual(['Sesión 3', 'Sesión 2']);
    expect(response.body.pagination.total).toBe(2);
  });

  it('valida los parámetros de paginación', async () => {
    const ana = await createUser();
    await api().get('/api/workouts?limit=500').set(bearer(ana.token)).expect(400);
    await api().get('/api/workouts?page=0').set(bearer(ana.token)).expect(400);
  });

  it('solo incluye entrenamientos propios', async () => {
    const { sentadilla } = await createGlobalCatalog();
    const ana = await createUser();
    const beto = await createUser();
    await seedHistory(beto.token, sentadilla.id, 2);

    const response = await api().get('/api/workouts').set(bearer(ana.token)).expect(200);
    expect(response.body.workouts).toEqual([]);
    expect(response.body.pagination.total).toBe(0);
  });
});
