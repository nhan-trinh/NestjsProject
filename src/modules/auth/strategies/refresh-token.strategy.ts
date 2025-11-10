import { Injectable } from '@nestjs/common';
import { PassportStrategy } from '@nestjs/passport';
import { ExtractJwt, Strategy } from 'passport-jwt';
import { Request } from 'express';
import { JwtPayload } from '../types/jwt-payload';
import { ActiveUserData } from '../types/active-user-data';

@Injectable()
export class RefreshTokenStrategy extends PassportStrategy(Strategy, 'jwt-refresh') {
  constructor() {
    super({
      jwtFromRequest: ExtractJwt.fromAuthHeaderAsBearerToken(),
      secretOrKey: process.env.JWT_REFRESH_SECRET ?? 'refresh-secret',
      passReqToCallback: true,
    });
  }

  validate(req: Request, payload: JwtPayload): ActiveUserData {
    const authHeader = req.get('Authorization') ?? '';
    const [, token] = authHeader.split(' ');
    const refreshToken = token?.trim();
    return {
      ...payload,
      refreshToken,
    };
  }
}

