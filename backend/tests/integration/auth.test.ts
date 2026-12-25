import { beforeEach, describe, expect, it } from 'vitest';
import { User, UserToken } from '../../src/models';
import { clearSentEmails, getLastEmailTo } from '../../src/services/email.service';
import { api, bearer, createUser } from '../helpers/fixtures';

/** Código de 6 dígitos del último correo enviado (transporte memory). */
function lastCode(email: string): string {
  return /\b(\d{6})\b/.exec(getLastEmailTo(email)?.text ?? '')?.[1] ?? '';
}

beforeEach(() => {
  clearSentEmails();
});

describe('registro e inicio de sesión', () => {
  it('registra la cuenta sin verificar y envía el código por correo', async () => {
    const response = await api()
      .post('/api/auth/register')
      .send({ nombre: 'Ana', email: 'Ana.Perez@Gmail.com', password: 'Clave123!' })
      .expect(201);

    // No hay sesión hasta confirmar el código.
    expect(response.body.token).toBeUndefined();
    expect(response.body).toMatchObject({ requiereVerificacion: true, email: 'ana.perez@gmail.com' });

    // Se normaliza a minúsculas pero se conservan los puntos de Gmail.
    const user = await User.findOne({ where: { email: 'ana.perez@gmail.com' } });
    expect(user).toMatchObject({ nombre: 'Ana', rol: 'usuario', emailVerificadoAt: null });
    expect(lastCode('ana.perez@gmail.com')).toMatch(/^\d{6}$/);
  });

  it('ignora un rol enviado en el registro', async () => {
    await api()
      .post('/api/auth/register')
      .send({ nombre: 'Intruso', email: 'intruso@test.com', password: 'Clave123!', rol: 'admin' })
      .expect(201);

    const user = await User.findOne({ where: { email: 'intruso@test.com' } });
    expect(user?.rol).toBe('usuario');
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
    expect(response.body.user.verificado).toBe(true);
    expect(response.body.token).toEqual(expect.any(String));
  });

  it('responde 401 genérico ante email o contraseña incorrectos', async () => {
    await createUser({ email: 'login@test.com' });

    const wrongPassword = await api().post('/api/auth/login').send({ email: 'login@test.com', password: 'mala' }).expect(401);
    const wrongEmail = await api().post('/api/auth/login').send({ email: 'nadie@test.com', password: 'Clave123!' }).expect(401);

    expect(wrongPassword.body.error).toBe('Credenciales invalidas');
    expect(wrongEmail.body.error).toBe('Credenciales invalidas');
  });

  it('una cuenta sin verificar no puede iniciar sesión', async () => {
    const { password } = await createUser({ email: 'pendiente@test.com', verificado: false });

    const response = await api().post('/api/auth/login').send({ email: 'pendiente@test.com', password }).expect(403);

    expect(response.body.code).toBe('EMAIL_NOT_VERIFIED');
    expect(response.body.token).toBeUndefined();
  });
});

describe('verificación del correo', () => {
  async function register(email = 'nueva@test.com') {
    await api().post('/api/auth/register').send({ nombre: 'Nueva', email, password: 'Clave123!' }).expect(201);
    return lastCode(email);
  }

  it('el código correcto verifica la cuenta e inicia la sesión', async () => {
    const codigo = await register();

    const response = await api().post('/api/auth/verify-email').send({ email: 'nueva@test.com', codigo }).expect(200);

    expect(response.body.token).toEqual(expect.any(String));
    expect(response.body.user.verificado).toBe(true);
    await api().post('/api/auth/login').send({ email: 'nueva@test.com', password: 'Clave123!' }).expect(200);
  });

  it('un código incorrecto se rechaza y cuenta como intento', async () => {
    const codigo = await register();
    const wrong = codigo === '000000' ? '111111' : '000000';

    const response = await api().post('/api/auth/verify-email').send({ email: 'nueva@test.com', codigo: wrong }).expect(400);

    expect(response.body.error).toBe('El código es incorrecto');
    const token = await UserToken.findOne({ where: { tipo: 'verificacion' } });
    expect(token?.intentos).toBe(1);
  });

  it('después de 5 intentos fallidos hay que pedir otro código', async () => {
    const codigo = await register();
    const wrong = codigo === '000000' ? '111111' : '000000';

    for (let attempt = 0; attempt < 5; attempt += 1) {
      await api().post('/api/auth/verify-email').send({ email: 'nueva@test.com', codigo: wrong }).expect(400);
    }

    const response = await api().post('/api/auth/verify-email').send({ email: 'nueva@test.com', codigo }).expect(400);
    expect(response.body.code).toBe('CODE_EXPIRED');
  });

  it('un código vencido se rechaza', async () => {
    const codigo = await register();
    await UserToken.update({ expiresAt: new Date(Date.now() - 1000) }, { where: { tipo: 'verificacion' } });

    const response = await api().post('/api/auth/verify-email').send({ email: 'nueva@test.com', codigo }).expect(400);
    expect(response.body.code).toBe('CODE_EXPIRED');
  });

  it('el código se guarda hasheado', async () => {
    const codigo = await register();
    const token = await UserToken.findOne({ where: { tipo: 'verificacion' } });

    expect(token?.tokenHash).not.toBe(codigo);
    expect(token?.tokenHash).toHaveLength(64);
  });

  it('reenviar el código invalida el anterior (pasado un minuto)', async () => {
    const primero = await register();
    await UserToken.update(
      { createdAt: new Date(Date.now() - 2 * 60 * 1000) } as never,
      { where: { tipo: 'verificacion' }, silent: true }
    );

    await api().post('/api/auth/resend-verification').send({ email: 'nueva@test.com' }).expect(200);
    const segundo = lastCode('nueva@test.com');

    if (primero !== segundo) {
      await api().post('/api/auth/verify-email').send({ email: 'nueva@test.com', codigo: primero }).expect(400);
    }
    await api().post('/api/auth/verify-email').send({ email: 'nueva@test.com', codigo: segundo }).expect(200);
  });

  it('reenviar responde lo mismo aunque la cuenta no exista', async () => {
    const response = await api().post('/api/auth/resend-verification').send({ email: 'nadie@test.com' }).expect(200);
    expect(response.body.message).toMatch(/Si la cuenta existe/);
  });
});

describe('recuperación de contraseña', () => {
  function lastResetToken(email: string) {
    const text = getLastEmailTo(email)?.text ?? '';
    return /restablecer\?token=([a-f0-9]+)/.exec(text)?.[1] ?? '';
  }

  it('envía un link y permite elegir una contraseña nueva', async () => {
    await createUser({ email: 'olvido@test.com', password: 'Vieja123!' });

    await api().post('/api/auth/forgot-password').send({ email: 'olvido@test.com' }).expect(200);
    const token = lastResetToken('olvido@test.com');
    expect(token).toHaveLength(64);

    await api().post('/api/auth/reset-password').send({ token, password: 'Nueva123!' }).expect(200);

    await api().post('/api/auth/login').send({ email: 'olvido@test.com', password: 'Vieja123!' }).expect(401);
    await api().post('/api/auth/login').send({ email: 'olvido@test.com', password: 'Nueva123!' }).expect(200);
  });

  it('el link sirve una sola vez', async () => {
    await createUser({ email: 'olvido@test.com' });
    await api().post('/api/auth/forgot-password').send({ email: 'olvido@test.com' }).expect(200);
    const token = lastResetToken('olvido@test.com');

    await api().post('/api/auth/reset-password').send({ token, password: 'Nueva123!' }).expect(200);
    const again = await api().post('/api/auth/reset-password').send({ token, password: 'Otra1234!' }).expect(400);

    expect(again.body.code).toBe('TOKEN_INVALID');
  });

  it('un link vencido no sirve', async () => {
    await createUser({ email: 'olvido@test.com' });
    await api().post('/api/auth/forgot-password').send({ email: 'olvido@test.com' }).expect(200);
    await UserToken.update({ expiresAt: new Date(Date.now() - 1000) }, { where: { tipo: 'recuperacion' } });

    await api()
      .post('/api/auth/reset-password')
      .send({ token: lastResetToken('olvido@test.com'), password: 'Nueva123!' })
      .expect(400);
  });

  it('responde lo mismo si el email no existe y no envía nada', async () => {
    const response = await api().post('/api/auth/forgot-password').send({ email: 'nadie@test.com' }).expect(200);

    expect(response.body.message).toMatch(/Si el email está registrado/);
    expect(getLastEmailTo('nadie@test.com')).toBeUndefined();
  });

  it('restablecer la contraseña también verifica el correo', async () => {
    await createUser({ email: 'pendiente@test.com', verificado: false });
    await api().post('/api/auth/forgot-password').send({ email: 'pendiente@test.com' }).expect(200);

    await api()
      .post('/api/auth/reset-password')
      .send({ token: lastResetToken('pendiente@test.com'), password: 'Nueva123!' })
      .expect(200);

    await api().post('/api/auth/login').send({ email: 'pendiente@test.com', password: 'Nueva123!' }).expect(200);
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
