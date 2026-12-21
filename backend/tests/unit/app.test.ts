import jwt from 'jsonwebtoken';
import { describe, expect, it } from 'vitest';
import { api } from '../helpers/fixtures';

// Rutas que responden antes de consultar la base de datos.
describe('API sin base de datos', () => {
  it('GET /health responde ok', async () => {
    const response = await api().get('/health').expect(200);
    expect(response.body).toEqual({ status: 'ok', message: 'Backend funcionando' });
  });

  it('GET /api/health responde ok', async () => {
    const response = await api().get('/api/health').expect(200);
    expect(response.body.status).toBe('OK');
    expect(response.body.environment).toBe('test');
  });

  it('una ruta inexistente devuelve 404', async () => {
    const response = await api().get('/api/no-existe').expect(404);
    expect(response.body).toEqual({ error: 'Ruta no encontrada', path: '/api/no-existe' });
  });

  it('una ruta protegida sin token devuelve 401', async () => {
    const response = await api().get('/api/auth/perfil').expect(401);
    expect(response.body.error).toBe('Token no proporcionado');
  });

  it('rechaza un header Authorization sin esquema Bearer', async () => {
    const response = await api().get('/api/auth/perfil').set('Authorization', 'Token abc').expect(401);
    expect(response.body.error).toBe('Formato de token invalido');
  });

  it('rechaza un token firmado con otra clave', async () => {
    const token = jwt.sign({ id: 1, email: 'x@test.com', rol: 'admin' }, 'otra-clave');
    const response = await api().get('/api/auth/perfil').set('Authorization', `Bearer ${token}`).expect(401);
    expect(response.body.error).toBe('Token invalido o expirado');
  });

  it('rechaza un token vencido', async () => {
    const token = jwt.sign({ id: 1, email: 'x@test.com', rol: 'usuario' }, process.env.JWT_SECRET as string, {
      expiresIn: -10
    });
    await api().get('/api/auth/perfil').set('Authorization', `Bearer ${token}`).expect(401);
  });

  it('un JSON mal formado devuelve 400', async () => {
    const response = await api()
      .post('/api/auth/login')
      .set('Content-Type', 'application/json')
      .send('{"email": ')
      .expect(400);

    expect(response.body.error).toMatch(/JSON/);
  });

  it('register inválido devuelve el detalle de cada campo', async () => {
    const response = await api()
      .post('/api/auth/register')
      .send({ nombre: '', email: 'email-invalido', password: '123' })
      .expect(400);

    expect(response.body.error).toBe('Datos invalidos');
    const fields = response.body.details.map((detail: { field: string }) => detail.field);
    expect(fields).toEqual(expect.arrayContaining(['nombre', 'email', 'password']));
  });

  it('login inválido devuelve errores de validación', async () => {
    const response = await api().post('/api/auth/login').send({ email: 'x', password: '' }).expect(400);
    expect(response.body.details.length).toBeGreaterThan(0);
  });
});
