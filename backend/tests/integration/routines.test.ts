import { describe, expect, it } from 'vitest';
import { ProgramWeek, ScheduledWorkout, TrainingProgram, WorkoutTemplate, WorkoutTemplateExercise } from '../../src/models';
import { api, bearer, createAdmin, createGlobalCatalog, createUser } from '../helpers/fixtures';

describe('rutinas con ejercicios planificados', () => {
  it('crea la rutina y sus ejercicios en una sola operación', async () => {
    const { sentadilla, banca } = await createGlobalCatalog();
    const ana = await createUser();

    const response = await api()
      .post('/api/workout-templates')
      .set(bearer(ana.token))
      .send({
        nombre: 'Full body',
        tiempoEstimado: 60,
        ejercicios: [
          { exerciseId: sentadilla.id, repeticiones: 5, peso: 100, rirObjetivo: 2, rpeObjetivo: 8 },
          { exerciseId: banca.id, repeticiones: 8, peso: 60 }
        ]
      })
      .expect(201);

    const template = response.body.workoutTemplate;
    expect(template).toMatchObject({ nombre: 'Full body', userId: ana.user.id, tiempoEstimado: 60 });
    expect(template.workoutTemplateExercises).toHaveLength(2);
    expect(template.workoutTemplateExercises[0]).toMatchObject({
      orden: 1,
      repeticiones: 5,
      peso: 100,
      rirObjetivo: 2,
      rpeObjetivo: 8,
      exercise: { nombre: 'Sentadilla' }
    });
    expect(template.workoutTemplateExercises[1]).toMatchObject({ orden: 2, rirObjetivo: null });
  });

  it('si un ejercicio es inválido no se crea nada (transacción)', async () => {
    const { sentadilla } = await createGlobalCatalog();
    const ana = await createUser();

    await api()
      .post('/api/workout-templates')
      .set(bearer(ana.token))
      .send({
        nombre: 'Rota',
        ejercicios: [
          { exerciseId: sentadilla.id, repeticiones: 5 },
          { exerciseId: 9999, repeticiones: 5 }
        ]
      })
      .expect(400);

    expect(await WorkoutTemplate.count()).toBe(0);
    expect(await WorkoutTemplateExercise.count()).toBe(0);
  });

  it('valida cada ejercicio enviado', async () => {
    const { sentadilla } = await createGlobalCatalog();
    const ana = await createUser();

    const response = await api()
      .post('/api/workout-templates')
      .set(bearer(ana.token))
      .send({ nombre: 'Mala', ejercicios: [{ exerciseId: sentadilla.id, repeticiones: 0, rpeObjetivo: 11 }] })
      .expect(400);

    const fields = response.body.details.map((detail: { field: string }) => detail.field);
    expect(fields).toEqual(expect.arrayContaining(['ejercicios[0].repeticiones', 'ejercicios[0].rpeObjetivo']));
  });

  it('al editar reemplaza la lista completa de ejercicios', async () => {
    const { sentadilla, banca } = await createGlobalCatalog();
    const ana = await createUser();
    const created = await api()
      .post('/api/workout-templates')
      .set(bearer(ana.token))
      .send({ nombre: 'Piernas', ejercicios: [{ exerciseId: sentadilla.id, repeticiones: 5 }] })
      .expect(201);

    const updated = await api()
      .put(`/api/workout-templates/${created.body.workoutTemplate.id}`)
      .set(bearer(ana.token))
      .send({
        nombre: 'Piernas y pecho',
        ejercicios: [
          { exerciseId: banca.id, repeticiones: 10, peso: 50 },
          { exerciseId: sentadilla.id, repeticiones: 6, peso: 90 }
        ]
      })
      .expect(200);

    expect(updated.body.workoutTemplate.nombre).toBe('Piernas y pecho');
    expect(updated.body.workoutTemplate.workoutTemplateExercises.map((line: { exercise: { nombre: string } }) => line.exercise.nombre))
      .toEqual(['Press de banca', 'Sentadilla']);
    expect(await WorkoutTemplateExercise.count()).toBe(2);
  });

  it('editar solo los datos conserva los ejercicios', async () => {
    const { sentadilla } = await createGlobalCatalog();
    const ana = await createUser();
    const created = await api()
      .post('/api/workout-templates')
      .set(bearer(ana.token))
      .send({ nombre: 'Piernas', ejercicios: [{ exerciseId: sentadilla.id, repeticiones: 5 }] })
      .expect(201);

    const updated = await api()
      .put(`/api/workout-templates/${created.body.workoutTemplate.id}`)
      .set(bearer(ana.token))
      .send({ descripcion: 'Día pesado' })
      .expect(200);

    expect(updated.body.workoutTemplate.workoutTemplateExercises).toHaveLength(1);
  });

  it('lista las rutinas visibles con sus ejercicios', async () => {
    const { sentadilla } = await createGlobalCatalog();
    const ana = await createUser();
    const beto = await createUser();
    await api().post('/api/workout-templates').set(bearer(ana.token))
      .send({ nombre: 'De Ana', ejercicios: [{ exerciseId: sentadilla.id, repeticiones: 5 }] }).expect(201);
    await api().post('/api/workout-templates').set(bearer(beto.token)).send({ nombre: 'De Beto' }).expect(201);

    const response = await api().get('/api/workout-templates').set(bearer(ana.token)).expect(200);

    expect(response.body.workoutTemplates.map((template: { nombre: string }) => template.nombre)).toEqual(['De Ana']);
    expect(response.body.workoutTemplates[0].workoutTemplateExercises).toHaveLength(1);
  });

  it('una rutina global solo admite ejercicios globales', async () => {
    const admin = await createAdmin();
    const personal = await api().post('/api/exercises').set(bearer(admin.token)).send({ nombre: 'Personal' }).expect(201);

    const response = await api()
      .post('/api/workout-templates')
      .set(bearer(admin.token))
      .send({ nombre: 'Global', global: true, ejercicios: [{ exerciseId: personal.body.exercise.id, repeticiones: 5 }] })
      .expect(400);

    expect(response.body.error).toMatch(/ejercicios globales/);
  });

  it('un usuario no puede editar una rutina global; el admin sí', async () => {
    const { sentadilla } = await createGlobalCatalog();
    const admin = await createAdmin();
    const ana = await createUser();
    const created = await api()
      .post('/api/workout-templates')
      .set(bearer(admin.token))
      .send({ nombre: 'Global', global: true, ejercicios: [{ exerciseId: sentadilla.id, repeticiones: 5 }] })
      .expect(201);
    const id = created.body.workoutTemplate.id;

    await api().put(`/api/workout-templates/${id}`).set(bearer(ana.token)).send({ nombre: 'Mía' }).expect(403);
    await api().delete(`/api/workout-templates/${id}`).set(bearer(ana.token)).expect(403);
    await api().put(`/api/workout-templates/${id}`).set(bearer(admin.token)).send({ nombre: 'Global v2' }).expect(200);
  });

  it('no permite borrar una rutina programada en un plan', async () => {
    const ana = await createUser();
    const template = await api().post('/api/workout-templates').set(bearer(ana.token)).send({ nombre: 'Lunes' }).expect(201);
    const program = await TrainingProgram.create({ nombre: 'Plan', userId: ana.user.id });
    const week = await ProgramWeek.create({ trainingProgramId: program.id, numeroSemana: 1 });
    await ScheduledWorkout.create({
      programWeekId: week.id,
      workoutTemplateId: template.body.workoutTemplate.id,
      nombre: 'Día 1',
      orden: 1
    });

    const response = await api().delete(`/api/workout-templates/${template.body.workoutTemplate.id}`).set(bearer(ana.token)).expect(409);
    expect(response.body.error).toMatch(/programada en 1 sesion/);
  });
});

describe('ejercicios de rutina (endpoint individual)', () => {
  it('agrega, edita, lista y quita un ejercicio de una rutina propia', async () => {
    const { sentadilla, banca } = await createGlobalCatalog();
    const ana = await createUser();
    const template = await api().post('/api/workout-templates').set(bearer(ana.token)).send({ nombre: 'Rutina' }).expect(201);
    const workoutTemplateId = template.body.workoutTemplate.id;

    const line = await api().post('/api/workout-template-exercises').set(bearer(ana.token))
      .send({ workoutTemplateId, exerciseId: sentadilla.id, orden: 1, repeticiones: 5, rpeObjetivo: 8 }).expect(201);
    const lineId = line.body.workoutTemplateExercise.id;

    await api().put(`/api/workout-template-exercises/${lineId}`).set(bearer(ana.token))
      .send({ exerciseId: banca.id, repeticiones: 10 }).expect(200);

    const list = await api().get(`/api/workout-template-exercises?workoutTemplateId=${workoutTemplateId}`).set(bearer(ana.token)).expect(200);
    expect(list.body.workoutTemplateExercises[0]).toMatchObject({ repeticiones: 10, exercise: { nombre: 'Press de banca' } });
    await api().get(`/api/workout-template-exercises/${lineId}`).set(bearer(ana.token)).expect(200);

    await api().delete(`/api/workout-template-exercises/${lineId}`).set(bearer(ana.token)).expect(200);
    expect(await WorkoutTemplateExercise.count()).toBe(0);
  });

  it('no permite agregar ejercicios a una rutina global siendo usuario', async () => {
    const { sentadilla } = await createGlobalCatalog();
    const admin = await createAdmin();
    const ana = await createUser();
    const template = await api().post('/api/workout-templates').set(bearer(admin.token)).send({ nombre: 'Global', global: true }).expect(201);

    await api().post('/api/workout-template-exercises').set(bearer(ana.token))
      .send({ workoutTemplateId: template.body.workoutTemplate.id, exerciseId: sentadilla.id, orden: 1, repeticiones: 5 }).expect(403);
  });
});
