import { query } from 'express-validator';
import { isValidTimeZone } from '../utils/metrics';
import { optionalIsoDateQuery, optionalPositiveIntQuery } from './common.validators';

const timeZoneQuery = query('tz')
  .optional()
  .isString()
  .custom((value: string) => isValidTimeZone(value))
  .withMessage('tz debe ser una zona horaria IANA valida, por ejemplo America/Argentina/Buenos_Aires');

export const metricsRangeValidator = [
  optionalIsoDateQuery('from'),
  optionalIsoDateQuery('to'),
  timeZoneQuery
];

export const exerciseProgressValidator = [
  ...metricsRangeValidator,
  query('exerciseId')
    .isInt({ min: 1 })
    .withMessage('exerciseId debe ser un entero positivo')
    .toInt()
];

export const programAdherenceValidator = [
  optionalPositiveIntQuery('trainingProgramId')
];
