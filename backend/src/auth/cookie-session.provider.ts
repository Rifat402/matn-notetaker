import { Injectable, type ExecutionContext } from '@nestjs/common';
import {
  AuthenticationError,
  AuthenticationProvider,
  AuthenticationRegistry,
} from '@nestjs/authentication';
import type { UserDto } from '@matn/contracts';
import type { Request } from 'express';
import { UsersRepository } from '../users/users.repository.js';
import { AuthCookie } from './auth-cookie.js';
import { SessionTokenService } from './session-token.service.js';

/** Authenticates requests from the session cookie and loads the user afresh each time. */
@Injectable()
export class CookieSessionProvider extends AuthenticationProvider<UserDto> {
  constructor(
    private readonly cookie: AuthCookie,
    private readonly tokens: SessionTokenService,
    private readonly users: UsersRepository,
    registry: AuthenticationRegistry,
  ) {
    super();
    registry.registerProvider(this);
  }

  async authenticate(context: ExecutionContext) {
    const token = this.cookie.read(context.switchToHttp().getRequest<Request>());
    if (!token) return null;
    const userId = await this.tokens.verify(token);
    const user = userId ? await this.users.findById(userId) : null;
    if (!user) throw new AuthenticationError('Your session has expired, please sign in again');
    return { user };
  }
}
