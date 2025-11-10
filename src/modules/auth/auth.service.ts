import {
  ConflictException,
  ForbiddenException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import * as bcrypt from 'bcrypt';
import { UserService } from '../user/user.service';
import { RegisterDto } from './dto/register.dto';
import { User, UserRole } from '../user/entities/user.entity';
import { ActiveUserData } from './types/active-user-data';
import { LoginDto } from './dto/login.dto';

export interface AuthTokens {
  accessToken: string;
  refreshToken: string;
}

@Injectable()
export class AuthService {
  constructor(
    private readonly userService: UserService,
    private readonly jwtService: JwtService,
  ) {}

  async register(dto: RegisterDto) {
    const existing = await this.userService.findByEmail(dto.email);
    if (existing) {
      throw new ConflictException('Email already registered');
    }

    const user = await this.userService.create({
      displayName: dto.displayName,
      email: dto.email,
      password: dto.password,
      role: UserRole.USER,
    });

    const tokens = await this.issueTokens(user);
    await this.userService.updateRefreshTokenHash(
      user.id,
      await this.hashData(tokens.refreshToken),
    );

    return {
      user: await this.safeUser(user.id),
      tokens,
    };
  }

  async validateUser(email: string, password: string): Promise<User> {
    const user = await this.userService.findByEmailWithPassword(email);
    if (!user || !user.password) {
      throw new UnauthorizedException('Invalid credentials');
    }
    const passwordMatches = await bcrypt.compare(password, user.password);
    if (!passwordMatches) {
      throw new UnauthorizedException('Invalid credentials');
    }
    delete (user as Partial<User>).password;
    delete (user as Partial<User>).refreshTokenHash;
    return user;
  }

  async login(user: User, dto: LoginDto) {
    const account = await this.userService.findOne(user.id);
    if (!account) {
      throw new UnauthorizedException('Invalid credentials');
    }

    if (dto?.password) {
      const fullAccount = await this.userService.findByEmailWithPassword(account.email);
      if (!fullAccount?.password) {
        throw new UnauthorizedException('Invalid credentials');
      }
      const matches = await bcrypt.compare(dto.password, fullAccount.password);
      if (!matches) {
        throw new UnauthorizedException('Invalid credentials');
      }
    }

    const tokens = await this.issueTokens(account);
    await this.userService.updateRefreshTokenHash(
      account.id,
      await this.hashData(tokens.refreshToken),
    );

    return {
      user: await this.safeUser(account.id),
      tokens,
    };
  }

  async refreshTokens(userId: number, refreshToken: string) {
    const user = await this.userService.findByIdWithRefreshToken(userId);
    if (!user || !user.refreshTokenHash) {
      throw new ForbiddenException('Access denied');
    }

    const refreshMatches = await bcrypt.compare(refreshToken, user.refreshTokenHash);
    if (!refreshMatches) {
      throw new ForbiddenException('Access denied');
    }

    const tokens = await this.issueTokens(user);
    await this.userService.updateRefreshTokenHash(
      user.id,
      await this.hashData(tokens.refreshToken),
    );

    return {
      user: await this.safeUser(user.id),
      tokens,
    };
  }

  async logout(userId: number) {
    await this.userService.updateRefreshTokenHash(userId, null);
    return { success: true };
  }

  private async issueTokens(user: User): Promise<AuthTokens> {
    const payload = {
      sub: user.id,
      email: user.email,
      role: user.role,
      displayName: user.displayName,
    };

    const accessExpiresIn = Number(process.env.JWT_ACCESS_EXPIRES_IN ?? 0) || 900;
    const refreshExpiresIn = Number(process.env.JWT_REFRESH_EXPIRES_IN ?? 0) || 604800;

    const [accessToken, refreshToken] = await Promise.all([
      this.jwtService.signAsync(payload, {
        secret: process.env.JWT_ACCESS_SECRET ?? 'access-secret',
        expiresIn: accessExpiresIn,
      }),
      this.jwtService.signAsync(payload, {
        secret: process.env.JWT_REFRESH_SECRET ?? 'refresh-secret',
        expiresIn: refreshExpiresIn,
      }),
    ]);

    return { accessToken, refreshToken };
  }

  private async hashData(data: string) {
    return bcrypt.hash(data, 10);
  }

  private async safeUser(userId: number) {
    const user = await this.userService.findOne(userId);
    if (!user) {
      throw new UnauthorizedException();
    }
    const { password, refreshTokenHash, ...safe } = user as User & {
      password?: string;
      refreshTokenHash?: string;
    };
    return safe;
  }
}

