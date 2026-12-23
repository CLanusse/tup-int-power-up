import { Role } from './auth.types';

export interface UpdateUserRoleBody {
  rol: Role;
}

export interface CreateUserBody {
  nombre: string;
  email: string;
  password: string;
  rol?: Role;
}

export interface UpdateUserBody {
  nombre?: string;
  email?: string;
  rol?: Role;
}