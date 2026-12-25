import { Router } from 'express';
import {
  actualizarPerfil,
  cambiarPassword,
  login,
  olvideMiPassword,
  perfil,
  reenviarVerificacion,
  register,
  restablecerPassword,
  verificarEmail
} from '../controllers/auth.controller';
import { verificarToken } from '../middlewares/auth.middleware';
import { authRateLimiter } from '../middlewares/rateLimit.middleware';
import { verificarRecaptcha } from '../middlewares/recaptcha.middleware';
import { validateRequest } from '../middlewares/validateRequest.middleware';
import {
  changePasswordValidator,
  emailOnlyValidator,
  loginValidator,
  registerValidator,
  resetPasswordValidator,
  updateProfileValidator,
  verifyEmailValidator
} from '../validators/auth.validators';

const router = Router();

// Acceso: protegidos con rate limit y, los que reciben datos de un formulario público,
// con reCAPTCHA.
router.post('/register', authRateLimiter, registerValidator, validateRequest, verificarRecaptcha, register);
router.post('/login', authRateLimiter, loginValidator, validateRequest, verificarRecaptcha, login);
router.post('/verify-email', authRateLimiter, verifyEmailValidator, validateRequest, verificarEmail);
router.post('/resend-verification', authRateLimiter, emailOnlyValidator, validateRequest, reenviarVerificacion);
router.post('/forgot-password', authRateLimiter, emailOnlyValidator, validateRequest, verificarRecaptcha, olvideMiPassword);
router.post('/reset-password', authRateLimiter, resetPasswordValidator, validateRequest, restablecerPassword);

// Cuenta del usuario autenticado.
router.get('/perfil', verificarToken, perfil);
router.put('/perfil', verificarToken, updateProfileValidator, validateRequest, actualizarPerfil);
router.put('/password', verificarToken, changePasswordValidator, validateRequest, cambiarPassword);

export default router;
