export const ROLES = ['usuario', 'admin'] as const;

export type Role = (typeof ROLES)[number];

export interface RegisterRequestBody {
  nombre: string;
  email: string;
  password: string;
}

export interface LoginRequestBody {
  email: string;
  password: string;
}

export interface UpdateProfileBody {
  nombre?: string;
  email?: string;
}

export interface EmailRequestBody {
  email: string;
}

export interface VerifyEmailBody {
  email: string;
  codigo: string;
}

export interface ResetPasswordBody {
  token: string;
  password: string;
}

export interface ChangePasswordBody {
  passwordActual: string;
  passwordNueva: string;
}

export interface TokenPayload {
  id: number;
  email: string;
  rol: Role;
}

/** Usuario autenticado disponible en req.user. */
export interface AuthUser {
  id: number;
  email: string;
  rol: Role;
}
