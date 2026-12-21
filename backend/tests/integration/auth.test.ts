import { describe, expect, it } from 'vitest';
import { User } from '../../src/models';
import { api, bearer, createUser } from '../helpers/fixtures';

describe('registro e inicio de sesión', () => {
  it('registra un usuario con rol "usuario" y devuelve un token', async () => {
    const response = await api()
      .post('/api/auth/register')
      .send({ nombre: 'Ana', email: 'Ana.Perez@Gmail.com', password: 'Clave123!' })
      .expect(201);

    expect(response.body.token).toEqual(expect.any(String));
    expect(response.body.user).toMatchObject({ nombre: 'Ana', rol: 'usuario' });
    expect(response.body.user.password).toBeUndefined();
    // Se normaliza a minúsculas pero se conservan los puntos de Gmail.
    expect(response.body.user.email).toBe('ana.perez@gmail.com');
  });

  it('ignora un rol enviado en el registro', async () => {
    const response = await api()
      .post('/api/auth/register')
      .send({ nombre: 'Intruso', email: 'intruso@test.com', password: 'Clave123!', rol: 'admin' })
      .expect(201);

    expect(response.body.user.rol).toBe('usuario');
  });

  it('rechaza un email ya registrado con 409', async () => {
    await createUser({ email: 'repetido@test.com' });

    const response = await api()
      .post('/api/auth/register')
      .send({ nombre: 'Otra', email: 'repetido@test.com', password: 'Clave123!' })
      .expect(409);

    expect(response.body.error).toBe('El email ya esta registrado');
  });

  it('guarda la contraseña hasheada', async () => {
    await api()
      .post('/api/auth/register')
      .send({ nombre: 'Hash', email: 'hash@test.com', password: 'Clave123!' })
      .expect(201);

    const user = await User.findOne({ where: { email: 'hash@test.com' } });
    expect(user?.password).not.toBe('Clave123!');
    expect(user?.password).toMatch(/^\$2[aby]\$/);
  });

  it('inicia sesión con credenciales válidas', async () => {
    const { user, password } = await createUser({ email: 'login@test.com' });

    const response = await api().post('/api/auth/login').send({ email: 'login@test.com', password }).expect(200);

    expect(response.body.user.id).toBe(user.id);
    expect(response.body.token).toEqual(expect.any(String));
  });

  it('responde 401 genérico ante email o contraseña incorrectos', async () => {
    await createUser({ email: 'login@test.com' });

    const wrongPassword = await api().post('/api/auth/login').send({ email: 'login@test.com', password: 'mala' }).expect(401);
    const wrongEmail = await api().post('/api/auth/login').send({ email: 'nadie@test.com', password: 'Clave123!' }).expect(401);

    expect(wrongPassword.body.error).toBe('Credenciales invalidas');
    expect(wrongEmail.body.error).toBe('Credenciales invalidas');
  });
});

describe('perfil del usuario autenticado', () => {
  it('devuelve el perfil con el rol', async () => {
    const { token } = await createUser({ nombre: 'Perfil', email: 'perfil@test.com' });

    const response = await api().get('/api/auth/perfil').set(bearer(token)).expect(200);

    expect(response.body.user).toMatchObject({ nombre: 'Perfil', email: 'perfil@test.com', rol: 'usuario' });
  });

  it('rechaza un token de una cuenta eliminada', async () => {
    const { user, token } = await createUser();
    await user.destroy();

    const response = await api().get('/api/auth/perfil').set(bearer(token)).expect(401);
    expect(response.body.error).toMatch(/ya no existe/);
  });

  it('actualiza nombre y email y devuelve un token nuevo', async () => {
    const { token } = await createUser({ email: 'viejo@test.com' });

    const response = await api()
      .put('/api/auth/perfil')
      .set(bearer(token))
      .send({ nombre: 'Nombre Nuevo', email: 'nuevo@test.com' })
      .expect(200);

    expect(response.body.user).toMatchObject({ nombre: 'Nombre Nuevo', email: 'nuevo@test.com' });
    expect(response.body.token).toEqual(expect.any(String));
  });

  it('no permite usar el email de otra cuenta', async () => {
    await createUser({ email: 'ocupado@test.com' });
    const { token } = await createUser();

    await api().put('/api/auth/perfil').set(bearer(token)).send({ email: 'ocupado@test.com' }).expect(409);
  });

  it('cambia la contraseña verificando la actual', async () => {
    const { token, password } = await createUser({ email: 'clave@test.com' });

    await api()
      .put('/api/auth/password')
      .set(bearer(token))
      .send({ passwordActual: password, passwordNueva: 'NuevaClave456' })
      .expect(200);

    await api().post('/api/auth/login').send({ email: 'clave@test.com', password }).expect(401);
    await api().post('/api/auth/login').send({ email: 'clave@test.com', password: 'NuevaClave456' }).expect(200);
  });

  it('una contraseña actual incorrecta responde 400 (no cierra la sesión)', async () => {
    const { token } = await createUser();

    const response = await api()
      .put('/api/auth/password')
      .set(bearer(token))
      .send({ passwordActual: 'incorrecta', passwordNueva: 'NuevaClave456' })
      .expect(400);

    expect(response.body.error).toBe('La password actual es incorrecta');
  });
});
