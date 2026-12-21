import { Router } from 'express';
import { actualizarPerfil, cambiarPassword, login, perfil, register } from '../controllers/auth.controller';
import { verificarToken } from '../middlewares/auth.middleware';
import { authRateLimiter } from '../middlewares/rateLimit.middleware';
import { validateRequest } from '../middlewares/validateRequest.middleware';
import {
  changePasswordValidator,
  loginValidator,
  registerValidator,
  updateProfileValidator
} from '../validators/auth.validators';

const router = Router();

router.post('/register', authRateLimiter, registerValidator, validateRequest, register);
router.post('/login', authRateLimiter, loginValidator, validateRequest, login);
router.get('/perfil', verificarToken, perfil);
router.put('/perfil', verificarToken, updateProfileValidator, validateRequest, actualizarPerfil);
router.put('/password', verificarToken, changePasswordValidator, validateRequest, cambiarPassword);

export default router;
