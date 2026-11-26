import { Request } from 'express';
import { UserRole } from '../enums/role.enum';

export interface AuthenticatedUser {
  id: number;
  username: string;
  role: UserRole;
}

export type AuthenticatedRequest = Request & { user: AuthenticatedUser };
