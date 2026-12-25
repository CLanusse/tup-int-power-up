import { describe, expect, it } from 'vitest';
import { api, bearer, createAdmin, createUser, TestUser } from '../helpers/fixtures';

async function createPlan(owner: TestUser, body: Record<string, unknown> = {}) {
  const response = await api()
    .post('/api/training-programs')
    .set(bearer(owner.token))
    .send({ nombre: 'Hipertrofia', ...body })
    .expect(201);

  return response.body.trainingProgram;
}

async function createTemplate(owner: TestUser, body: Record<string, unknown> = {}) {
  const response = await api()
    .post('/api/workout-templates')
    .set(bearer(owner.token))
    .send({ nombre: 'Rutina A', ...body })
    .expect(201);

  return response.body.workoutTemplate;
}

describe('programas de entrenamiento', () => {
  it('crea un programa con semanas y sesiones y lo devuelve ordenado', async () => {
    const ana = await createUser();
    const plan = await createPlan(ana, { fechaInicio: '2026-11-01', fechaFin: '2026-11-30', objetivo: 'Fuerza' });
    const template = await createTemplate(ana);

    const week2 = await api().post('/api/program-weeks').set(bearer(ana.token))
      .send({ trainingProgramId: plan.id, numeroSemana: 2, esDescarga: true }).expect(201);
    const week1 = await api().post('/api/program-weeks').set(bearer(ana.token))
      .send({ trainingProgramId: plan.id, numeroSemana: 1 }).expect(201);

    for (const [orden, nombre] of [[2, 'Día B'], [1, 'Día A']] as const) {
      await api().post('/api/scheduled-workouts').set(bearer(ana.token)).send({
        programWeekId: week1.body.programWeek.id,
        workoutTemplateId: template.id,
        nombre,
        orden,
        diaSemana: orden
      }).expect(201);
    }

    const response = await api().get(`/api/training-programs/${plan.id}`).set(bearer(ana.token)).expect(200);
    const program = response.body.trainingProgram;

    expect(program.weeks.map((week: { numeroSemana: number }) => week.numeroSemana)).toEqual([1, 2]);
    expect(program.weeks[0].scheduledWorkouts.map((session: { nombre: string }) => session.nombre)).toEqual(['Día A', 'Día B']);
    expect(program.weeks[1].id).toBe(week2.body.programWeek.id);
    expect(program.weeks[1].esDescarga).toBe(true);
  });

  it('valida estado y orden de fechas', async () => {
    const ana = await createUser();

    await api().post('/api/training-programs').set(bearer(ana.token)).send({ nombre: 'Plan', estado: 'borrador' }).expect(400);

    const response = await api()
      .post('/api/training-programs')
      .set(bearer(ana.token))
      .send({ nombre: 'Plan', fechaInicio: '2026-12-01', fechaFin: '2026-11-01' })
      .expect(400);
    expect(response.body.error).toMatch(/fecha de finalizacion/);
  });

  it('no permite repetir el número de semana (409 y no 500)', async () => {
    const ana = await createUser();
    const plan = await createPlan(ana);
    await api().post('/api/program-weeks').set(bearer(ana.token)).send({ trainingProgramId: plan.id, numeroSemana: 1 }).expect(201);

    const response = await api().post('/api/program-weeks').set(bearer(ana.token))
      .send({ trainingProgramId: plan.id, numeroSemana: 1 }).expect(409);
    expect(response.body.error).toBe('Ya existe la semana 1 en este programa');
  });

  it('no permite repetir el orden de una sesión dentro de la semana', async () => {
    const ana = await createUser();
    const plan = await createPlan(ana);
    const template = await createTemplate(ana);
    const week = await api().post('/api/program-weeks').set(bearer(ana.token))
      .send({ trainingProgramId: plan.id, numeroSemana: 1 }).expect(201);
    const session = { programWeekId: week.body.programWeek.id, workoutTemplateId: template.id, nombre: 'Día', orden: 1 };

    await api().post('/api/scheduled-workouts').set(bearer(ana.token)).send(session).expect(201);
    await api().post('/api/scheduled-workouts').set(bearer(ana.token)).send(session).expect(409);
  });

  it('el plan de otro usuario no es visible ni modificable', async () => {
    const ana = await createUser();
    const beto = await createUser();
    const plan = await createPlan(beto);

    await api().get(`/api/training-programs/${plan.id}`).set(bearer(ana.token)).expect(404);
    await api().get(`/api/program-weeks?trainingProgramId=${plan.id}`).set(bearer(ana.token)).expect(404);
    await api().post('/api/program-weeks').set(bearer(ana.token)).send({ trainingProgramId: plan.id, numeroSemana: 1 }).expect(404);
  });

  it('un plan global es visible para todos pero solo lo modifica un admin', async () => {
    const admin = await createAdmin();
    const ana = await createUser();
    const plan = await createPlan(admin, { global: true });

    await api().get(`/api/training-programs/${plan.id}`).set(bearer(ana.token)).expect(200);
    await api().post('/api/program-weeks').set(bearer(ana.token)).send({ trainingProgramId: plan.id, numeroSemana: 1 }).expect(403);
    await api().post('/api/program-weeks').set(bearer(admin.token)).send({ trainingProgramId: plan.id, numeroSemana: 1 }).expect(201);
  });

  it('un plan global solo puede programar rutinas globales', async () => {
    const admin = await createAdmin();
    const plan = await createPlan(admin, { global: true });
    const personalTemplate = await createTemplate(admin);
    const week = await api().post('/api/program-weeks').set(bearer(admin.token))
      .send({ trainingProgramId: plan.id, numeroSemana: 1 }).expect(201);

    const response = await api().post('/api/scheduled-workouts').set(bearer(admin.token)).send({
      programWeekId: week.body.programWeek.id,
      workoutTemplateId: personalTemplate.id,
      nombre: 'Día',
      orden: 1
    }).expect(400);

    expect(response.body.error).toMatch(/rutinas globales/);
  });

  it('borrar un plan conserva los entrenamientos realizados', async () => {
    const ana = await createUser();
    const plan = await createPlan(ana);
    const template = await createTemplate(ana);
    const week = await api().post('/api/program-weeks').set(bearer(ana.token))
      .send({ trainingProgramId: plan.id, numeroSemana: 1 }).expect(201);
    const session = await api().post('/api/scheduled-workouts').set(bearer(ana.token)).send({
      programWeekId: week.body.programWeek.id,
      workoutTemplateId: template.id,
      nombre: 'Día',
      orden: 1
    }).expect(201);
    const exercise = await api().post('/api/exercises').set(bearer(ana.token)).send({ nombre: 'Burpees' }).expect(201);
    const workout = await api().post('/api/workouts').set(bearer(ana.token)).send({
      nombre: 'Hecho',
      scheduledWorkoutId: session.body.scheduledWorkout.id,
      series: [{ exerciseId: exercise.body.exercise.id, repeticiones: 10, peso: 0 }]
    }).expect(201);

    await api().delete(`/api/training-programs/${plan.id}`).set(bearer(ana.token)).expect(200);

    const response = await api().get(`/api/workouts/${workout.body.workout.id}`).set(bearer(ana.token)).expect(200);
    expect(response.body.workout.scheduledWorkoutId).toBeNull();
    expect(response.body.workout.series).toHaveLength(1);
  });
});

describe('edición de semanas y sesiones', () => {
  it('edita y elimina semanas y sesiones del propio plan', async () => {
    const ana = await createUser();
    const plan = await createPlan(ana);
    const template = await createTemplate(ana);
    const otherTemplate = await createTemplate(ana, { nombre: 'Rutina B' });
    const week = await api().post('/api/program-weeks').set(bearer(ana.token))
      .send({ trainingProgramId: plan.id, numeroSemana: 1 }).expect(201);
    const weekId = week.body.programWeek.id;

    const updatedWeek = await api().put(`/api/program-weeks/${weekId}`).set(bearer(ana.token))
      .send({ nombre: 'Adaptación', esDescarga: true }).expect(200);
    expect(updatedWeek.body.programWeek).toMatchObject({ nombre: 'Adaptación', esDescarga: true });

    const session = await api().post('/api/scheduled-workouts').set(bearer(ana.token)).send({
      programWeekId: weekId, workoutTemplateId: template.id, nombre: 'Día 1', orden: 1, fechaProgramada: '2026-11-20'
    }).expect(201);
    const sessionId = session.body.scheduledWorkout.id;

    const updatedSession = await api().put(`/api/scheduled-workouts/${sessionId}`).set(bearer(ana.token))
      .send({ workoutTemplateId: otherTemplate.id, diaSemana: 3, fechaProgramada: null }).expect(200);
    expect(updatedSession.body.scheduledWorkout).toMatchObject({ workoutTemplateId: otherTemplate.id, diaSemana: 3, fechaProgramada: null });

    const listed = await api().get(`/api/scheduled-workouts?programWeekId=${weekId}`).set(bearer(ana.token)).expect(200);
    expect(listed.body.scheduledWorkouts).toHaveLength(1);
    await api().get(`/api/scheduled-workouts/${sessionId}`).set(bearer(ana.token)).expect(200);
    await api().get(`/api/program-weeks/${weekId}`).set(bearer(ana.token)).expect(200);

    await api().delete(`/api/scheduled-workouts/${sessionId}`).set(bearer(ana.token)).expect(200);
    await api().delete(`/api/program-weeks/${weekId}`).set(bearer(ana.token)).expect(200);
    await api().get(`/api/program-weeks/${weekId}`).set(bearer(ana.token)).expect(404);
  });

  it('actualiza el programa respetando el orden de fechas existente', async () => {
    const ana = await createUser();
    const plan = await createPlan(ana, { fechaInicio: '2026-11-10' });

    await api().put(`/api/training-programs/${plan.id}`).set(bearer(ana.token)).send({ fechaFin: '2026-11-01' }).expect(400);
    const response = await api().put(`/api/training-programs/${plan.id}`).set(bearer(ana.token))
      .send({ estado: 'pausado', fechaFin: '2026-12-10' }).expect(200);
    expect(response.body.trainingProgram.estado).toBe('pausado');

    const list = await api().get('/api/training-programs').set(bearer(ana.token)).expect(200);
    expect(list.body.trainingPrograms).toHaveLength(1);
  });
});
