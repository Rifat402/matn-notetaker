import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { CookieOptions, Request, Response } from 'express';
import type { Env } from '../config/env.schema.js';

export const AUTH_COOKIE_NAME = 'matn_session';

/** Reads and writes the httpOnly cookie that carries the session token. */
@Injectable()
export class AuthCookie {
  constructor(private readonly config: ConfigService<Env, true>) {}

  read(request: Request): string | undefined {
    const cookies = request.cookies as Record<string, string> | undefined;
    return cookies?.[AUTH_COOKIE_NAME];
  }

  write(response: Response, token: string): void {
    response.cookie(AUTH_COOKIE_NAME, token, this.options());
  }

  clear(response: Response): void {
    response.clearCookie(AUTH_COOKIE_NAME, this.options());
  }

  private options(): CookieOptions {
    return {
      httpOnly: true,
      // Strict keeps the cookie off every cross-site request, which is the CSRF defence.
      sameSite: 'strict',
      secure: this.config.get('COOKIE_SECURE', { infer: true }),
      path: '/',
      maxAge: this.config.get('SESSION_TTL_HOURS', { infer: true }) * 3_600_000,
    };
  }
}
