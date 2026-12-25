import { body, query } from 'express-validator';
import { ROLES } from '../types/auth.types';
import { emailRule, newPasswordRule, nombreRule } from './auth.validators';
import { listQueryValidators, searchQueryValidator } from './common.validators';

const rolRule = (field = body('rol')) => field.isIn([...ROLES]).withMessage(`rol debe ser uno de: ${ROLES.join(', ')}`);

export const updateUserRoleValidator = [rolRule()];

export const listUsersValidator = [
  searchQueryValidator,
  rolRule(query('rol').optional()),
  ...listQueryValidators(['nombre', 'email', 'rol', 'createdAt', 'workoutCount'])
];

export const createUserValidator = [nombreRule(), emailRule(), newPasswordRule('password'), rolRule(body('rol').optional())];

export const updateUserValidator = [nombreRule(true), emailRule(true), rolRule(body('rol').optional())];
