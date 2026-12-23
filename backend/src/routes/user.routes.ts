import { Router } from 'express';
import { index, updateRole } from '../controllers/user.controller';
import { requireRole, verificarToken } from '../middlewares/auth.middleware';
import { validateRequest } from '../middlewares/validateRequest.middleware';
import { idParamValidator } from '../validators/common.validators';
import { updateUserRoleValidator } from '../validators/user.validators';

const router = Router();

// Administración de cuentas: exclusiva del rol admin.
router.use(verificarToken, requireRole('admin'));

router.get('/', index);
router.patch('/:id/rol', idParamValidator, updateUserRoleValidator, validateRequest, updateRole);

export default router;