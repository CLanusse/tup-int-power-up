import { Role } from './auth.types';

export interface UpdateUserRoleBody {
  rol: Role;
}

export interface ListUsersQuery {
  q?: string;
  rol?: Role;
  page?: number | string;
  limit?: number | string;
  sort?: string;
  order?: string;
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
