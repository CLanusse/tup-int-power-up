import { describe, expect, it } from 'vitest';
import { api, bearer, createGlobalCatalog, createUser, createWorkout, TestUser } from '../helpers/fixtures';

async function seedTraining(user: TestUser) {
  const catalog = await createGlobalCatalog();

  // Lunes 2026-11-09, 19:00 en Argentina
  await createWorkout(user.token, {
    nombre: 'Piernas',
    timestamp: '2026-11-09T22:00:00.000Z',
    series: [
      { exerciseId: catalog.sentadilla.id, repeticiones: 5, peso: 100, rpe: 8, rir: 2 },
      { exerciseId: catalog.sentadilla.id, repeticiones: 5, peso: 110, rpe: 9, rir: 1 }
    ]
  });

  // Miércoles 2026-11-11 a las 22:30 en Argentina = jueves 01:30 UTC
  await createWorkout(user.token, {
    nombre: 'Pecho nocturno',
    timestamp: '2026-11-12T01:30:00.000Z',
    series: [{ exerciseId: catalog.banca.id, repeticiones: 10, peso: 60 }]
  });

  return catalog;
}

describe('métricas', () => {
  it('resume entrenamientos, series, repeticiones, volumen y esfuerzo', async () => {
    const ana = await createUser();
    await seedTraining(ana);

    const response = await api().get('/api/metrics/summary').set(bearer(ana.token)).expect(200);

    expect(response.body.summary).toMatchObject({
      workouts: 2,
      freeWorkouts: 2,
      completedScheduledWorkouts: 0,
      totalSets: 3,
      totalRepetitions: 20,
      totalVolume: 500 + 550 + 600,
      averageSetsPerWorkout: 1.5,
      averageRpe: 8.5,
      averageRir: 1.5
    });
  });

  it('respeta el rango de fechas', async () => {
    const ana = await createUser();
    await seedTraining(ana);

    const response = await api()
      .get('/api/metrics/summary?from=2026-11-10T00:00:00.000Z&to=2026-11-30T00:00:00.000Z')
      .set(bearer(ana.token))
      .expect(200);

    expect(response.body.summary.workouts).toBe(1);
    await api().get('/api/metrics/summary?from=2026-11-30&to=2026-11-01').set(bearer(ana.token)).expect(400);
  });

  it('agrupa la actividad por día en la zona horaria del usuario', async () => {
    const ana = await createUser();
    await seedTraining(ana);

    const utc = await api().get('/api/metrics/activity-heatmap').set(bearer(ana.token)).expect(200);
    const local = await api()
      .get('/api/metrics/activity-heatmap?tz=America/Argentina/Buenos_Aires')
      .set(bearer(ana.token))
      .expect(200);

    expect(utc.body.activity.map((day: { date: string }) => day.date)).toEqual(['2026-11-09', '2026-11-12']);
    expect(local.body.timeZone).toBe('America/Argentina/Buenos_Aires');
    expect(local.body.activity.map((day: { date: string }) => day.date)).toEqual(['2026-11-09', '2026-11-11']);
    expect(local.body.activity[0]).toMatchObject({ workoutCount: 1, setCount: 2, totalVolume: 1050, intensityLevel: 4 });
  });

  it('rechaza zonas horarias inválidas', async () => {
    const ana = await createUser();
    await api().get('/api/metrics/activity-heatmap?tz=Narnia/Capital').set(bearer(ana.token)).expect(400);
  });

  it('muestra la evolución de cargas y el 1RM estimado de un ejercicio', async () => {
    const ana = await createUser();
    const { sentadilla } = await seedTraining(ana);

    const response = await api()
      .get(`/api/metrics/exercise-progress?exerciseId=${sentadilla.id}`)
      .set(bearer(ana.token))
      .expect(200);

    expect(response.body.exercise.nombre).toBe('Sentadilla');
    expect(response.body.progress).toHaveLength(1);
    expect(response.body.progress[0]).toMatchObject({
      setCount: 2,
      maxWeight: 110,
      maxRepetitions: 5,
      totalVolume: 1050,
      estimatedOneRepMax: 128.33,
      averageRpe: 8.5
    });
  });

  it('calcula el volumen por grupo muscular', async () => {
    const ana = await createUser();
    await seedTraining(ana);

    const response = await api().get('/api/metrics/muscle-group-volume').set(bearer(ana.token)).expect(200);

    expect(response.body.muscleGroups).toEqual([
      expect.objectContaining({ nombre: 'Piernas', setCount: 2, totalVolume: 1050 }),
      expect.objectContaining({ nombre: 'Pecho', setCount: 1, totalVolume: 600 })
    ]);
  });

  it('las métricas de un usuario no incluyen datos de otro', async () => {
    const ana = await createUser();
    const beto = await createUser();
    await seedTraining(beto);

    const response = await api().get('/api/metrics/summary').set(bearer(ana.token)).expect(200);
    expect(response.body.summary).toMatchObject({ workouts: 0, totalVolume: 0, averageRpe: null });
  });
});

describe('cumplimiento del plan', () => {
  it('compara sesiones programadas con realizadas por semana', async () => {
    const { sentadilla } = await createGlobalCatalog();
    const ana = await createUser();
    const template = await api().post('/api/workout-templates').set(bearer(ana.token)).send({ nombre: 'Rutina' }).expect(201);
    const plan = await api().post('/api/training-programs').set(bearer(ana.token)).send({ nombre: 'Plan 2 semanas' }).expect(201);
    const planId = plan.body.trainingProgram.id;
    const sessionIds: number[] = [];

    for (const numeroSemana of [1, 2]) {
      const week = await api().post('/api/program-weeks').set(bearer(ana.token))
        .send({ trainingProgramId: planId, numeroSemana }).expect(201);

      for (const orden of [1, 2]) {
        const session = await api().post('/api/scheduled-workouts').set(bearer(ana.token)).send({
          programWeekId: week.body.programWeek.id,
          workoutTemplateId: template.body.workoutTemplate.id,
          nombre: `S${numeroSemana}D${orden}`,
          orden
        }).expect(201);
        sessionIds.push(session.body.scheduledWorkout.id);
      }
    }

    // Realiza las dos sesiones de la semana 1 y la primera de la semana 2.
    for (const scheduledWorkoutId of sessionIds.slice(0, 3)) {
      await createWorkout(ana.token, {
        nombre: 'Realizado',
        scheduledWorkoutId,
        series: [{ exerciseId: sentadilla.id, repeticiones: 5, peso: 100 }]
      });
    }

    const response = await api()
      .get(`/api/metrics/program-adherence?trainingProgramId=${planId}`)
      .set(bearer(ana.token))
      .expect(200);

    const [program] = response.body.programs;
    expect(program).toMatchObject({
      nombre: 'Plan 2 semanas',
      totalProgramadas: 4,
      totalRealizadas: 3,
      porcentaje: 75,
      proximaSesion: { nombre: 'S2D2', numeroSemana: 2, completada: false }
    });
    expect(program.semanas.map((week: { porcentaje: number }) => week.porcentaje)).toEqual([100, 50]);
    expect(program.semanas[0].sesiones[0]).toMatchObject({ completada: true, workoutId: expect.any(Number) });
  });

  it('sin filtro devuelve todos los planes visibles', async () => {
    const ana = await createUser();
    await api().post('/api/training-programs').set(bearer(ana.token)).send({ nombre: 'Uno' }).expect(201);
    await api().post('/api/training-programs').set(bearer(ana.token)).send({ nombre: 'Dos' }).expect(201);

    const response = await api().get('/api/metrics/program-adherence').set(bearer(ana.token)).expect(200);

    expect(response.body.programs).toHaveLength(2);
    expect(response.body.programs[0]).toMatchObject({ totalProgramadas: 0, porcentaje: 0, proximaSesion: null });
  });

  it('un plan ajeno responde 404', async () => {
    const ana = await createUser();
    const beto = await createUser();
    const plan = await api().post('/api/training-programs').set(bearer(beto.token)).send({ nombre: 'Privado' }).expect(201);

    await api()
      .get(`/api/metrics/program-adherence?trainingProgramId=${plan.body.trainingProgram.id}`)
      .set(bearer(ana.token))
      .expect(404);
  });
});
