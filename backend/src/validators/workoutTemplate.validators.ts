import { body } from 'express-validator';
import { optionalGlobalBody, optionalTextBody, requiredTextBody } from './common.validators';

const workoutTemplateCommonRules = [
  optionalTextBody('descripcion', 'descripcion'),
  optionalTextBody('tipo', 'tipo'),
  optionalTextBody('grupoMuscularEtiqueta', 'grupoMuscularEtiqueta'),
  optionalTextBody('dificultad', 'dificultad'),

  body('tiempoEstimado')
    .optional({ nullable: true })
    .isInt({ min: 1 })
    .withMessage('tiempoEstimado debe ser un entero positivo')
    .toInt(),

  // Ejercicios planificados enviados junto con la rutina (se guardan en una transacción).
  body('ejercicios')
    .optional()
    .isArray({ max: 50 })
    .withMessage('ejercicios debe ser un arreglo de hasta 50 elementos'),

  body('ejercicios.*.exerciseId')
    .isInt({ min: 1 })
    .withMessage('ejercicios.exerciseId debe ser un entero positivo')
    .toInt(),

  body('ejercicios.*.repeticiones')
    .isInt({ min: 1 })
    .withMessage('ejercicios.repeticiones debe ser un entero positivo')
    .toInt(),

  body('ejercicios.*.orden')
    .optional()
    .isInt({ min: 1 })
    .withMessage('ejercicios.orden debe ser un entero positivo')
    .toInt(),

  body('ejercicios.*.peso')
    .optional({ nullable: true })
    .isFloat({ min: 0 })
    .withMessage('ejercicios.peso debe ser un numero positivo')
    .toFloat(),

  body('ejercicios.*.rirObjetivo')
    .optional({ nullable: true })
    .isInt({ min: 0, max: 10 })
    .withMessage('ejercicios.rirObjetivo debe ser un entero entre 0 y 10')
    .toInt(),

  body('ejercicios.*.rpeObjetivo')
    .optional({ nullable: true })
    .isFloat({ min: 1, max: 10 })
    .withMessage('ejercicios.rpeObjetivo debe estar entre 1 y 10')
    .toFloat()
];

export const createWorkoutTemplateValidator = [
  requiredTextBody('nombre', 'El nombre de la plantilla de entrenamiento'),
  optionalGlobalBody,
  ...workoutTemplateCommonRules
];

export const updateWorkoutTemplateValidator = [
  optionalTextBody('nombre', 'El nombre de la plantilla de entrenamiento')
    .isLength({ min: 2 })
    .withMessage('El nombre de la plantilla de entrenamiento debe tener al menos 2 caracteres'),
  ...workoutTemplateCommonRules
];
