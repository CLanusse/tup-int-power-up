import { Router } from 'express';
import { destroy, index, show, store, update, updateRole } from '../controllers/user.controller';
import { requireRole, verificarToken } from '../middlewares/auth.middleware';
import { validateRequest } from '../middlewares/validateRequest.middleware';
import { idParamValidator } from '../validators/common.validators';
import {
  createUserValidator,
  listUsersValidator,
  updateUserRoleValidator,
  updateUserValidator
} from '../validators/user.validators';

const router = Router();

// Administración de cuentas: exclusiva del rol admin.
router.use(verificarToken, requireRole('admin'));

router.get('/', listUsersValidator, validateRequest, index);
router.get('/:id', idParamValidator, validateRequest, show);
router.post('/', createUserValidator, validateRequest, store);
router.put('/:id', idParamValidator, updateUserValidator, validateRequest, update);
router.patch('/:id/rol', idParamValidator, updateUserRoleValidator, validateRequest, updateRole);
router.delete('/:id', idParamValidator, validateRequest, destroy);

export default router;
