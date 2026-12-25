import { body, query } from 'express-validator';
import {
  optionalGlobalBody,
  optionalPositiveIntQuery,
  optionalTextBody,
  requiredTextBody,
  listQueryValidators,
  searchQueryValidator
} from './common.validators';

const exerciseCommonRules = [
  optionalTextBody('descripcion', 'descripcion'),

  body('imagen')
    .optional({ values: 'falsy' })
    .isString()
    .withMessage('imagen debe ser texto')
    .trim()
    .isURL({ require_protocol: true, protocols: ['http', 'https'] })
    .withMessage('imagen debe ser una URL http(s) valida'),

  body('dificultad')
    .optional({ nullable: true })
    .isIn(['principiante', 'intermedio', 'avanzado'])
    .withMessage('dificultad debe ser principiante, intermedio o avanzado'),

  body('muscleGroupIds')
    .optional()
    .isArray()
    .withMessage('muscleGroupIds debe ser un arreglo'),

  body('muscleGroupIds.*')
    .optional()
    .isInt({ min: 1 })
    .withMessage('muscleGroupIds debe contener enteros positivos')
    .toInt()
];

export const createExerciseValidator = [
  requiredTextBody('nombre', 'El nombre del ejercicio'),
  optionalGlobalBody,
  ...exerciseCommonRules
];

export const updateExerciseValidator = [
  optionalTextBody('nombre', 'El nombre del ejercicio')
    .isLength({ min: 2 })
    .withMessage('El nombre del ejercicio debe tener al menos 2 caracteres'),
  ...exerciseCommonRules
];

export const listExercisesValidator = [
  searchQueryValidator,
  ...listQueryValidators(['nombre', 'dificultad', 'createdAt']),
  optionalPositiveIntQuery('muscleGroupId'),
  query('dificultad')
    .optional()
    .isIn(['principiante', 'intermedio', 'avanzado'])
    .withMessage('dificultad debe ser principiante, intermedio o avanzado')
];
