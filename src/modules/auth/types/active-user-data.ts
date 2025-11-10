import { UserRole } from '../../user/entities/user.entity';

export interface ActiveUserData {
  sub: number;
  email: string;
  role: UserRole;
  displayName: string;
  refreshToken?: string;
}

