import {
  Body,
  Controller,
  Get,
  HttpCode,
  Post,
  Res,
  UnauthorizedException,
} from '@nestjs/common';
import { CurrentUser, Public } from '@nestjs/authentication';
import { Throttle } from '@nestjs/throttler';
import {
  registerSchema,
  signInSchema,
  type RegisterInput,
  type SignInInput,
  type UserDto,
} from '@matn/contracts';
import type { Response } from 'express';
import { CREDENTIAL_THROTTLE } from '../rate-limit/route-throttles.js';
import { AuthCookie } from './auth-cookie.js';
import { CredentialsService } from './credentials.service.js';
import { SessionTokenService } from './session-token.service.js';

@Controller('auth')
export class AuthController {
  constructor(
    private readonly credentials: CredentialsService,
    private readonly tokens: SessionTokenService,
    private readonly cookie: AuthCookie,
  ) {}

  @Public()
  @Throttle(CREDENTIAL_THROTTLE)
  @Post('register')
  async register(
    @Body({ schema: registerSchema }) body: RegisterInput,
    @Res({ passthrough: true }) response: Response,
  ): Promise<UserDto> {
    const user = await this.credentials.register(body);
    this.cookie.write(response, await this.tokens.issue(user.id));
    return user;
  }

  @Public()
  @Throttle(CREDENTIAL_THROTTLE)
  @Post('sign-in')
  @HttpCode(200)
  async signIn(
    @Body({ schema: signInSchema }) body: SignInInput,
    @Res({ passthrough: true }) response: Response,
  ): Promise<UserDto> {
    const user = await this.credentials.verify(body);
    if (!user) throw new UnauthorizedException('Invalid email or password');
    this.cookie.write(response, await this.tokens.issue(user.id));
    return user;
  }

  @Public()
  @Post('sign-out')
  @HttpCode(204)
  signOut(@Res({ passthrough: true }) response: Response): void {
    this.cookie.clear(response);
  }

  @Get('me')
  me(@CurrentUser() user: UserDto): UserDto {
    return user;
  }
}
