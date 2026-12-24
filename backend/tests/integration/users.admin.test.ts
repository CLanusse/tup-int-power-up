import { describe, expect, it } from 'vitest';
import { api, bearer, createAdmin, createUser, createWorkout, createGlobalCatalog } from '../helpers/fixtures';

describe('administración de usuarios', () => {
  it('un usuario común no accede al listado', async () => {
    const { token } = await createUser();
    const response = await api().get('/api/users').set(bearer(token)).expect(403);
    expect(response.body.error).toMatch(/permisos/);
  });

  it('el admin lista las cuentas sin contraseñas y con la cantidad de entrenamientos', async () => {
    const { sentadilla } = await createGlobalCatalog();
    const admin = await createAdmin();
    const ana = await createUser({ nombre: 'Ana' });
    await createWorkout(ana.token, {
      nombre: 'Piernas',
      series: [{ exerciseId: sentadilla.id, repeticiones: 5, peso: 100 }]
    });

    const response = await api().get('/api/users').set(bearer(admin.token)).expect(200);

    expect(response.body.users).toHaveLength(2);
    const anaRow = response.body.users.find((user: { nombre: string }) => user.nombre === 'Ana');
    expect(anaRow).toMatchObject({ rol: 'usuario', workoutCount: 1 });
    expect(anaRow.password).toBeUndefined();
  });

  it('el admin promueve a un usuario y el cambio aplica de inmediato', async () => {
    const admin = await createAdmin();
    const ana = await createUser();

    await api().get('/api/users').set(bearer(ana.token)).expect(403);

    const response = await api()
      .patch(`/api/users/${ana.user.id}/rol`)
      .set(bearer(admin.token))
      .send({ rol: 'admin' })
      .expect(200);

    expect(response.body.user.rol).toBe('admin');
    // El mismo token ya tiene acceso: el rol se lee de la base en cada request.
    await api().get('/api/users').set(bearer(ana.token)).expect(200);
  });

  it('un admin no puede quitarse su propio rol', async () => {
    const admin = await createAdmin();

    await api()
      .patch(`/api/users/${admin.user.id}/rol`)
      .set(bearer(admin.token))
      .send({ rol: 'usuario' })
      .expect(400);
  });

  it('valida el rol enviado', async () => {
    const admin = await createAdmin();
    const ana = await createUser();

    await api().patch(`/api/users/${ana.user.id}/rol`).set(bearer(admin.token)).send({ rol: 'superadmin' }).expect(400);
    await api().patch('/api/users/9999/rol').set(bearer(admin.token)).send({ rol: 'admin' }).expect(404);
  });
});

describe('alta, edición y baja de usuarios', () => {
  it('el admin crea una cuenta ya verificada que puede iniciar sesión', async () => {
    const admin = await createAdmin();

    const response = await api()
      .post('/api/users')
      .set(bearer(admin.token))
      .send({ nombre: 'Nueva Persona', email: 'Nueva@Test.com', password: 'Clave123!', rol: 'usuario' })
      .expect(201);

    expect(response.body.user).toMatchObject({ email: 'nueva@test.com', rol: 'usuario', verificado: true });
    expect(response.body.user.password).toBeUndefined();
    await api().post('/api/auth/login').send({ email: 'nueva@test.com', password: 'Clave123!' }).expect(200);
  });

  it('rechaza un email repetido y datos inválidos', async () => {
    const admin = await createAdmin();
    await createUser({ email: 'repetido@test.com' });

    await api()
      .post('/api/users')
      .set(bearer(admin.token))
      .send({ nombre: 'Otra', email: 'repetido@test.com', password: 'Clave123!' })
      .expect(409);
    await api().post('/api/users').set(bearer(admin.token)).send({ nombre: 'X', email: 'mal', password: '1' }).expect(400);
  });

  it('el admin edita nombre, email y rol de otra cuenta', async () => {
    const admin = await createAdmin();
    const ana = await createUser({ nombre: 'Ana' });

    const response = await api()
      .put(`/api/users/${ana.user.id}`)
      .set(bearer(admin.token))
      .send({ nombre: 'Ana María', email: 'ana.maria@test.com', rol: 'admin' })
      .expect(200);

    expect(response.body.user).toMatchObject({ nombre: 'Ana María', email: 'ana.maria@test.com', rol: 'admin' });
    await api().get(`/api/users/${ana.user.id}`).set(bearer(admin.token)).expect(200);
  });

  it('editar no permite dejar el sistema sin admin ni quitarse el rol', async () => {
    const admin = await createAdmin();

    await api().put(`/api/users/${admin.user.id}`).set(bearer(admin.token)).send({ rol: 'usuario' }).expect(400);
  });

  it('el admin borra otra cuenta con todos sus datos', async () => {
    const { sentadilla } = await createGlobalCatalog();
    const admin = await createAdmin();
    const ana = await createUser();
    await createWorkout(ana.token, { nombre: 'Piernas', series: [{ exerciseId: sentadilla.id, repeticiones: 5, peso: 80 }] });

    await api().delete(`/api/users/${ana.user.id}`).set(bearer(admin.token)).expect(200);

    await api().get(`/api/users/${ana.user.id}`).set(bearer(admin.token)).expect(404);
    await api().get('/api/auth/perfil').set(bearer(ana.token)).expect(401);
  });

  it('el admin no puede borrarse a sí mismo; con dos admins puede borrar al otro', async () => {
    const admin = await createAdmin();
    const otro = await createUser({ rol: 'admin' });

    await api().delete(`/api/users/${admin.user.id}`).set(bearer(admin.token)).expect(400);
    await api().delete(`/api/users/${otro.user.id}`).set(bearer(admin.token)).expect(200);
  });

  it('un usuario común no puede crear, editar ni borrar cuentas', async () => {
    const ana = await createUser();
    const beto = await createUser();

    await api().post('/api/users').set(bearer(ana.token)).send({ nombre: 'X', email: 'x@test.com', password: 'Clave123!' }).expect(403);
    await api().put(`/api/users/${beto.user.id}`).set(bearer(ana.token)).send({ nombre: 'Hack' }).expect(403);
    await api().delete(`/api/users/${beto.user.id}`).set(bearer(ana.token)).expect(403);
  });
});

describe('búsqueda de usuarios', () => {
  it('busca por nombre o email sin distinguir acentos ni mayúsculas', async () => {
    const admin = await createAdmin();
    await createUser({ nombre: 'Martín Gómez', email: 'martin@test.com' });
    await createUser({ nombre: 'Sofía Núñez', email: 'sofia@test.com' });

    const byName = await api().get('/api/users').query({ q: 'GOMEZ' }).set(bearer(admin.token)).expect(200);
    expect(byName.body.users.map((user: { nombre: string }) => user.nombre)).toEqual(['Martín Gómez']);

    const byEmail = await api().get('/api/users').query({ q: 'sofia@' }).set(bearer(admin.token)).expect(200);
    expect(byEmail.body.users.map((user: { nombre: string }) => user.nombre)).toEqual(['Sofía Núñez']);
  });

  it('filtra por rol y combina con la búsqueda', async () => {
    const admin = await createAdmin();
    await createUser({ nombre: 'Admin Dos', rol: 'admin' });
    await createUser({ nombre: 'Admin Falso' });

    const admins = await api().get('/api/users').query({ rol: 'admin' }).set(bearer(admin.token)).expect(200);
    expect(admins.body.users).toHaveLength(2);

    const both = await api().get('/api/users').query({ rol: 'admin', q: 'dos' }).set(bearer(admin.token)).expect(200);
    expect(both.body.users.map((user: { nombre: string }) => user.nombre)).toEqual(['Admin Dos']);
  });

  it('los comodines se buscan como texto', async () => {
    const admin = await createAdmin();
    await createUser({ nombre: 'Ana' });

    const response = await api().get('/api/users').query({ q: '%' }).set(bearer(admin.token)).expect(200);
    expect(response.body.users).toHaveLength(0);
  });
});
