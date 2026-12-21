import { describe, expect, it } from 'vitest';
import { getCorsOrigins, getJwtSecret } from '../../src/config/env';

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
