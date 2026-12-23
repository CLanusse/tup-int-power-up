import { NextFunction, Request, Response } from 'express';
import { AppError } from '../utils/AppError';

const SITEVERIFY_URL = 'https://www.google.com/recaptcha/api/siteverify';

type Env = Record<string, string | undefined>;

/**
 * Si falta RECAPTCHA_SECRET_KEY fuera de producción (desarrollo, tests y e2e) la
 * verificación se omite. En producción es obligatoria: sin la clave no se puede
 * iniciar sesión ni registrarse.
 */
export function isRecaptchaEnabled(env: Env = process.env): boolean {
  return Boolean(env.RECAPTCHA_SECRET_KEY?.trim()) || env.NODE_ENV === 'production';
}

/** Consulta a Google si el token del widget es válido. */
export async function verifyRecaptchaToken(token: string, remoteIp?: string, env: Env = process.env): Promise<boolean> {
  const secret = env.RECAPTCHA_SECRET_KEY?.trim();

  if (!secret) {
    throw new AppError('reCAPTCHA no está configurado en el servidor', 500);
  }

  const params = new URLSearchParams({ secret, response: token });

  if (remoteIp) {
    params.set('remoteip', remoteIp);
  }

  const response = await fetch(SITEVERIFY_URL, { method: 'POST', body: params });

  if (!response.ok) {
    throw new AppError('No se pudo validar el reCAPTCHA. Probá nuevamente.', 502);
  }

  const result = (await response.json()) as { success?: boolean };
  return result.success === true;
}

/**
 * Exige un token de reCAPTCHA válido en el body (campo recaptchaToken).
 * Se aplica a login, registro y olvido de contraseña.
 */
export async function verificarRecaptcha(req: Request, _res: Response, next: NextFunction): Promise<void> {
  try {
    if (!isRecaptchaEnabled()) {
      next();
      return;
    }

    const token = typeof req.body?.recaptchaToken === 'string' ? req.body.recaptchaToken.trim() : '';

    if (!token || !(await verifyRecaptchaToken(token, req.ip))) {
      throw new AppError('Confirmá que no sos un robot', 400, 'RECAPTCHA_INVALID');
    }

    next();
  } catch (error) {
    next(error);
  }
}
