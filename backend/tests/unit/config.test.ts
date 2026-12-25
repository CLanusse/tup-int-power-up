import { describe, expect, it } from 'vitest';
import { getCorsOrigins, getFrontendUrl, getJwtSecret } from '../../src/config/env';
import { assertDateOrder, parseOptionalDate } from '../../src/utils/dates';

describe('JWT_SECRET', () => {
  it('usa la clave configurada', () => {
    expect(getJwtSecret({ JWT_SECRET: '  clave-larga  ' })).toBe('clave-larga');
  });

  it('en desarrollo usa una clave por defecto', () => {
    expect(getJwtSecret({ NODE_ENV: 'development' })).toMatch(/desarrollo/);
  });

  it('en producción es obligatoria', () => {
    expect(() => getJwtSecret({ NODE_ENV: 'production' })).toThrowError(/obligatorio/);
    expect(() => getJwtSecret({ NODE_ENV: 'production', JWT_SECRET: '   ' })).toThrowError();
  });
});

describe('CORS_ORIGIN', () => {
  it('admite varias URLs separadas por coma', () => {
    expect(getCorsOrigins({ CORS_ORIGIN: 'http://localhost:5173, https://powerup.vercel.app' })).toEqual([
      'http://localhost:5173',
      'https://powerup.vercel.app'
    ]);
  });

  it('usa el frontend local por defecto', () => {
    expect(getCorsOrigins({})).toEqual(['http://localhost:5173']);
  });

  it('acepta un comodín para los previews de Vercel', () => {
    const [production, previews] = getCorsOrigins({
      CORS_ORIGIN: 'https://tup-int-power-up.vercel.app, https://tup-int-power-up-*.vercel.app'
    });

    expect(production).toBe('https://tup-int-power-up.vercel.app');
    expect(previews).toBeInstanceOf(RegExp);
    expect((previews as RegExp).test('https://tup-int-power-up-git-dev-clanusse.vercel.app')).toBe(true);
    expect((previews as RegExp).test('https://otro-sitio.vercel.app')).toBe(false);
    expect((previews as RegExp).test('https://tup-int-power-up-x.vercel.app.evil.com')).toBe(false);
  });
});

describe('FRONTEND_URL', () => {
  it('usa la variable si está definida, sin barra final', () => {
    expect(getFrontendUrl({ FRONTEND_URL: 'https://powerup.vercel.app/' })).toBe('https://powerup.vercel.app');
  });

  it('si falta, toma el primer origen de CORS', () => {
    expect(getFrontendUrl({ CORS_ORIGIN: 'http://localhost:5173, https://x.vercel.app' })).toBe(
      'http://localhost:5173'
    );
  });
});

describe('fechas opcionales', () => {
  it('distingue no modificar, borrar y asignar', () => {
    expect(parseOptionalDate(undefined, 'fecha')).toBeUndefined();
    expect(parseOptionalDate(null, 'fecha')).toBeNull();
    expect(parseOptionalDate('', 'fecha')).toBeNull();
    expect(parseOptionalDate('2026-11-16', 'fecha')).toEqual(new Date('2026-11-16'));
  });

  it('rechaza fechas inválidas', () => {
    expect(() => parseOptionalDate('no-es-fecha', 'fechaInicio')).toThrowError('fechaInicio debe ser una fecha valida');
  });

  it('valida que el inicio no sea posterior al fin', () => {
    const inicio = new Date('2026-11-20');
    const fin = new Date('2026-11-10');

    expect(() => assertDateOrder(inicio, fin, 'orden invalido')).toThrowError('orden invalido');
    expect(() => assertDateOrder(fin, inicio, 'orden invalido')).not.toThrow();
    expect(() => assertDateOrder(inicio, null, 'orden invalido')).not.toThrow();
  });
});
