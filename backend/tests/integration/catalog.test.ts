import { describe, expect, it } from 'vitest';
import { Exercise, Workout, WorkoutSet } from '../../src/models';
import { api, bearer, createAdmin, createGlobalCatalog, createUser } from '../helpers/fixtures';

describe('ejercicios', () => {
  it('lista los globales y los propios, nunca los de otro usuario', async () => {
    await createGlobalCatalog();
    const ana = await createUser();
    const beto = await createUser();

    await api().post('/api/exercises').set(bearer(ana.token)).send({ nombre: 'Hip thrust de Ana' }).expect(201);
    await api().post('/api/exercises').set(bearer(beto.token)).send({ nombre: 'Curl de Beto' }).expect(201);

    const response = await api().get('/api/exercises').set(bearer(ana.token)).expect(200);
    const nombres = response.body.exercises.map((exercise: { nombre: string }) => exercise.nombre);

    expect(nombres.sort()).toEqual(['Hip thrust de Ana', 'Press de banca', 'Sentadilla']);
  });

  it('un ejercicio personal ajeno responde 404 (no revela que existe)', async () => {
    const ana = await createUser();
    const beto = await createUser();
    const created = await api().post('/api/exercises').set(bearer(beto.token)).send({ nombre: 'Privado' }).expect(201);

    await api().get(`/api/exercises/${created.body.exercise.id}`).set(bearer(ana.token)).expect(404);
    await api().put(`/api/exercises/${created.body.exercise.id}`).set(bearer(ana.token)).send({ nombre: 'Hack' }).expect(404);
  });

  it('crea un ejercicio personal con grupos musculares', async () => {
    const { piernas } = await createGlobalCatalog();
    const ana = await createUser();

    const response = await api()
      .post('/api/exercises')
      .set(bearer(ana.token))
      .send({ nombre: 'Zancadas', dificultad: 'principiante', muscleGroupIds: [piernas.id] })
      .expect(201);

    expect(response.body.exercise).toMatchObject({ nombre: 'Zancadas', userId: ana.user.id });
    expect(response.body.exercise.muscleGroups.map((group: { nombre: string }) => group.nombre)).toEqual(['Piernas']);
  });

  it('filtra por grupo muscular', async () => {
    const { piernas } = await createGlobalCatalog();
    const ana = await createUser();

    const response = await api().get(`/api/exercises?muscleGroupId=${piernas.id}`).set(bearer(ana.token)).expect(200);

    expect(response.body.exercises.map((exercise: { nombre: string }) => exercise.nombre)).toEqual(['Sentadilla']);
  });

  it('un usuario no puede modificar ni crear ejercicios globales', async () => {
    const { sentadilla } = await createGlobalCatalog();
    const ana = await createUser();

    const update = await api().put(`/api/exercises/${sentadilla.id}`).set(bearer(ana.token)).send({ nombre: 'Nuevo nombre' }).expect(403);
    expect(update.body.error).toBe('Solo un administrador puede modificar un ejercicio global');

    await api().delete(`/api/exercises/${sentadilla.id}`).set(bearer(ana.token)).expect(403);
    await api().post('/api/exercises').set(bearer(ana.token)).send({ nombre: 'Global trucho', global: true }).expect(403);
  });

  it('el admin crea y edita ejercicios globales', async () => {
    const { piernas } = await createGlobalCatalog();
    const admin = await createAdmin();
    const ana = await createUser();

    const created = await api()
      .post('/api/exercises')
      .set(bearer(admin.token))
      .send({ nombre: 'Prensa', global: true, muscleGroupIds: [piernas.id] })
      .expect(201);

    expect(created.body.exercise.userId).toBeNull();

    await api()
      .put(`/api/exercises/${created.body.exercise.id}`)
      .set(bearer(admin.token))
      .send({ descripcion: 'Prensa a 45 grados' })
      .expect(200);

    // Todos los usuarios lo ven.
    const visible = await api().get(`/api/exercises/${created.body.exercise.id}`).set(bearer(ana.token)).expect(200);
    expect(visible.body.exercise.descripcion).toBe('Prensa a 45 grados');
  });

  it('un ejercicio global no puede usar grupos musculares personales', async () => {
    const admin = await createAdmin();
    const personal = await api().post('/api/muscle-groups').set(bearer(admin.token)).send({ nombre: 'Mi grupo' }).expect(201);

    const response = await api()
      .post('/api/exercises')
      .set(bearer(admin.token))
      .send({ nombre: 'Global', global: true, muscleGroupIds: [personal.body.muscleGroup.id] })
      .expect(400);

    expect(response.body.error).toMatch(/grupos musculares globales/);
  });

  it('no permite borrar un ejercicio con series registradas: conserva el historial', async () => {
    const ana = await createUser();
    const created = await api().post('/api/exercises').set(bearer(ana.token)).send({ nombre: 'Remo con banda' }).expect(201);
    const exerciseId = created.body.exercise.id;
    const workout = await Workout.create({ nombre: 'Espalda', userId: ana.user.id });
    await WorkoutSet.create({ workoutId: workout.id, exerciseId, repeticiones: 12, peso: 10 });

    const response = await api().delete(`/api/exercises/${exerciseId}`).set(bearer(ana.token)).expect(409);

    expect(response.body.error).toMatch(/1 series registradas/);
    expect(await WorkoutSet.count({ where: { exerciseId } })).toBe(1);
  });

  it('no permite borrar un ejercicio usado en una rutina', async () => {
    const ana = await createUser();
    const created = await api().post('/api/exercises').set(bearer(ana.token)).send({ nombre: 'Dominadas' }).expect(201);
    await api()
      .post('/api/workout-templates')
      .set(bearer(ana.token))
      .send({ nombre: 'Espalda', ejercicios: [{ exerciseId: created.body.exercise.id, repeticiones: 8 }] })
      .expect(201);

    const response = await api().delete(`/api/exercises/${created.body.exercise.id}`).set(bearer(ana.token)).expect(409);
    expect(response.body.error).toMatch(/1 rutina/);
  });

  it('borra un ejercicio personal sin uso', async () => {
    const ana = await createUser();
    const created = await api().post('/api/exercises').set(bearer(ana.token)).send({ nombre: 'Temporal' }).expect(201);

    await api().delete(`/api/exercises/${created.body.exercise.id}`).set(bearer(ana.token)).expect(200);
    expect(await Exercise.findByPk(created.body.exercise.id)).toBeNull();
  });

  it('valida la URL de imagen', async () => {
    const ana = await createUser();
    await api().post('/api/exercises').set(bearer(ana.token)).send({ nombre: 'Foto', imagen: 'no-es-url' }).expect(400);
    await api().post('/api/exercises').set(bearer(ana.token)).send({ nombre: 'Foto', imagen: 'https://img.test/a.png' }).expect(201);
  });
});

describe('grupos musculares', () => {
  it('crea, edita y elimina grupos personales', async () => {
    const ana = await createUser();

    const created = await api().post('/api/muscle-groups').set(bearer(ana.token)).send({ nombre: 'Antebrazos' }).expect(201);
    const id = created.body.muscleGroup.id;
    expect(created.body.muscleGroup.userId).toBe(ana.user.id);

    const updated = await api().put(`/api/muscle-groups/${id}`).set(bearer(ana.token)).send({ nombre: 'Antebrazo' }).expect(200);
    expect(updated.body.muscleGroup.nombre).toBe('Antebrazo');

    await api().delete(`/api/muscle-groups/${id}`).set(bearer(ana.token)).expect(200);
    await api().get(`/api/muscle-groups/${id}`).set(bearer(ana.token)).expect(404);
  });

  it('rechaza nombres duplicados sin distinguir mayúsculas', async () => {
    await createGlobalCatalog();
    const ana = await createUser();

    const response = await api().post('/api/muscle-groups').set(bearer(ana.token)).send({ nombre: 'piernas' }).expect(409);
    expect(response.body.error).toBe('Ya existe un grupo muscular llamado "Piernas"');
  });

  it('distintos usuarios pueden tener grupos personales con el mismo nombre', async () => {
    const ana = await createUser();
    const beto = await createUser();

    await api().post('/api/muscle-groups').set(bearer(ana.token)).send({ nombre: 'Core' }).expect(201);
    await api().post('/api/muscle-groups').set(bearer(beto.token)).send({ nombre: 'Core' }).expect(201);
  });

  it('borrar un grupo conserva los ejercicios que lo usaban', async () => {
    const ana = await createUser();
    const group = await api().post('/api/muscle-groups').set(bearer(ana.token)).send({ nombre: 'Cuello' }).expect(201);
    const exercise = await api()
      .post('/api/exercises')
      .set(bearer(ana.token))
      .send({ nombre: 'Flexión de cuello', muscleGroupIds: [group.body.muscleGroup.id] })
      .expect(201);

    await api().delete(`/api/muscle-groups/${group.body.muscleGroup.id}`).set(bearer(ana.token)).expect(200);

    const response = await api().get(`/api/exercises/${exercise.body.exercise.id}`).set(bearer(ana.token)).expect(200);
    expect(response.body.exercise.muscleGroups).toEqual([]);
  });
});
