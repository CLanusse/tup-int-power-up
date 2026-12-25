import { body, query } from 'express-validator';
import {
  optionalGlobalBody,
  optionalIsoDateBody,
  optionalTextBody,
  requiredTextBody,
  listQueryValidators,
  searchQueryValidator
} from './common.validators';

export const PROGRAM_STATES = ['activo', 'pausado', 'finalizado'] as const;

const trainingProgramCommonRules = [
  optionalTextBody('descripcion', 'descripcion'),
  optionalTextBody('objetivo', 'objetivo'),
  body('estado')
    .optional({ nullable: true })
    .isIn([...PROGRAM_STATES])
    .withMessage('estado debe ser activo, pausado o finalizado'),
  optionalIsoDateBody('fechaInicio'),
  optionalIsoDateBody('fechaFin')
];

export const createTrainingProgramValidator = [
  requiredTextBody('nombre', 'El nombre del programa'),
  optionalGlobalBody,
  ...trainingProgramCommonRules
];

export const updateTrainingProgramValidator = [
  optionalTextBody('nombre', 'El nombre del programa')
    .isLength({ min: 2 })
    .withMessage('El nombre del programa debe tener al menos 2 caracteres'),
  ...trainingProgramCommonRules
];

export const listTrainingProgramsValidator = [
  searchQueryValidator,
  ...listQueryValidators(['nombre', 'estado', 'fechaInicio', 'createdAt']),
  query('estado')
    .optional()
    .isIn([...PROGRAM_STATES])
    .withMessage('estado debe ser activo, pausado o finalizado')
];
