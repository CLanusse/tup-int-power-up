import { body } from 'express-validator';
import { ROLES } from '../types/auth.types';

const rolRule = (field = body('rol')) => field.isIn([...ROLES]).withMessage(`rol debe ser uno de: ${ROLES.join(', ')}`);

export const updateUserRoleValidator = [rolRule()];