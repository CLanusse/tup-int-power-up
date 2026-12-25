import { body } from 'express-validator';

// gmail_remove_dots: false evita que "nombre.apellido@gmail.com" se guarde sin puntos.
const normalizeEmailOptions = { gmail_remove_dots: false };

export const emailRule = (optional = false) => {
  const chain = body('email');
  const base = optional ? chain.optional() : chain;

  return base
    .isString()
    .withMessage('El email debe ser texto')
    .trim()
    .notEmpty()
    .withMessage('El email es obligatorio')
    .isEmail()
    .withMessage('El email debe tener un formato valido')
    .normalizeEmail(normalizeEmailOptions);
};

export const nombreRule = (optional = false) => {
  const chain = body('nombre');
  const base = optional ? chain.optional() : chain;

  return base
    .isString()
    .withMessage('El nombre debe ser texto')
    .trim()
    .notEmpty()
    .withMessage('El nombre es obligatorio')
    .isLength({ min: 2, max: 100 })
    .withMessage('El nombre debe tener entre 2 y 100 caracteres');
};

export const newPasswordRule = (field: string) => body(field)
  .isString()
  .withMessage('La password debe ser texto')
  .isLength({ min: 6, max: 100 })
  .withMessage('La password debe tener entre 6 y 100 caracteres');

export const registerValidator = [
  nombreRule(),
  emailRule(),
  newPasswordRule('password')
];

export const loginValidator = [
  emailRule(),
  body('password')
    .isString()
    .withMessage('La password debe ser texto')
    .notEmpty()
    .withMessage('La password es obligatoria')
];

export const updateProfileValidator = [
  nombreRule(true),
  emailRule(true)
];

export const changePasswordValidator = [
  body('passwordActual')
    .isString()
    .withMessage('La password actual debe ser texto')
    .notEmpty()
    .withMessage('La password actual es obligatoria'),
  newPasswordRule('passwordNueva')
];

export const emailOnlyValidator = [emailRule()];

export const verifyEmailValidator = [
  emailRule(),
  body('codigo')
    .isString()
    .withMessage('El código debe ser texto')
    .trim()
    .matches(/^\d{6}$/)
    .withMessage('El código tiene 6 dígitos')
];

export const resetPasswordValidator = [
  body('token')
    .isString()
    .withMessage('El token debe ser texto')
    .trim()
    .isLength({ min: 32, max: 128 })
    .withMessage('El link no es válido'),
  newPasswordRule('password')
];
