import rateLimit from 'express-rate-limit';
import { isTestEnvironment } from '../config/env';

/**
 * Limita los intentos de login y registro por IP para dificultar ataques
 * de fuerza bruta. Se desactiva en tests.
 */
export const authRateLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 20,
  standardHeaders: true,
  legacyHeaders: false,
  skip: () => isTestEnvironment(),
  message: { error: 'Demasiados intentos. Probá nuevamente en unos minutos.' }
});
