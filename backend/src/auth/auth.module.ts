import { Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { AuthenticationModule } from '@nestjs/authentication';
import { JwtModule } from '@nestjs/jwt';
import type { Env } from '../config/env.schema.js';
import { UsersModule } from '../users/users.module.js';
import { AuthCookie } from './auth-cookie.js';
import { AuthController } from './auth.controller.js';
import { CookieSessionProvider } from './cookie-session.provider.js';
import { CredentialsService } from './credentials.service.js';
import { SessionTokenService } from './session-token.service.js';
import './authentication-types.js';

@Module({
  imports: [
    // Registers the global guard: every route needs a signed-in user unless marked @Public().
    AuthenticationModule.forRoot({}),
    JwtModule.registerAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService<Env, true>) => ({
        secret: config.get('JWT_SECRET', { infer: true }),
        signOptions: { expiresIn: `${config.get('SESSION_TTL_HOURS', { infer: true })}h` },
      }),
    }),
    UsersModule,
  ],
  controllers: [AuthController],
  providers: [AuthCookie, SessionTokenService, CredentialsService, CookieSessionProvider],
})
export class AuthModule {}
