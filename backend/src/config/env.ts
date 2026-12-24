const DEVELOPMENT_JWT_SECRET = 'powerup_clave_de_desarrollo_no_usar_en_produccion';

type Env = Record<string, string | undefined>;

/**
 * Devuelve la clave para firmar JWT.
 * En producción es obligatoria: sin ella el servidor no debe iniciar.
 */
export function getJwtSecret(env: Env = process.env): string {
  const secret = env.JWT_SECRET?.trim();

  if (secret) {
    return secret;
  }

  if (env.NODE_ENV === 'production') {
    throw new Error('JWT_SECRET es obligatorio en producción');
  }

  return DEVELOPMENT_JWT_SECRET;
}

function escapeRegExp(text: string): string {
  return text.replace(/[.+?^${}()|[\]\\]/g, '\\$&');
}

/**
 * CORS_ORIGIN admite una o varias URLs separadas por coma.
 * Un "*" funciona como comodín, para aceptar los previews de Vercel:
 *   https://tup-int-power-up-*.vercel.app
 */
export function getCorsOrigins(env: Env = process.env): Array<string | RegExp> {
  return (env.CORS_ORIGIN || 'http://localhost:5173')
    .split(',')
    .map((origin) => origin.trim())
    .filter(Boolean)
    .map((origin) =>
      origin.includes('*')
        ? new RegExp(`^${origin.split('*').map(escapeRegExp).join('[a-z0-9-]+')}$`)
        : origin
    );
}

/** URL pública del frontend: se usa para armar los links que van por correo. */
export function getFrontendUrl(env: Env = process.env): string {
  const [first] = (env.FRONTEND_URL || env.CORS_ORIGIN || 'http://localhost:5173').split(',');
  return first.trim().replace(/\/+$/, '');
}

export function isTestEnvironment(env: Env = process.env): boolean {
  return env.NODE_ENV === 'test';
}
