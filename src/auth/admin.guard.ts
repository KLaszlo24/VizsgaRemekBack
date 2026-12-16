import { CanActivate, ExecutionContext, ForbiddenException, Injectable } from '@nestjs/common';
import type { Request } from 'express';
import type { AuthenticatedUser } from './auth.types.js';

type AdminRequest = Request & { user?: AuthenticatedUser };

@Injectable()
export class AdminGuard implements CanActivate {
  canActivate(context: ExecutionContext): boolean {
    const request = context.switchToHttp().getRequest<AdminRequest>();
    if (request.user?.role !== 'ADMIN') {
      throw new ForbiddenException('Ehhez a művelethez admin jogosultság szükséges.');
    }
    return true;
  }
}
