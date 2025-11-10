import { createParamDecorator, ExecutionContext } from '@nestjs/common';
import { ActiveUserData } from '../../modules/auth/types/active-user-data';

export const CurrentUser = createParamDecorator(
  (data: keyof ActiveUserData | undefined, ctx: ExecutionContext) => {
    const request = ctx.switchToHttp().getRequest<{ user?: ActiveUserData }>();
    const user = request.user;
    if (!user) {
      return null;
    }
    if (data) {
      return user[data];
    }
    return user;
  },
);

