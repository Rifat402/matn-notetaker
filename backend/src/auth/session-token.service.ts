import { Injectable } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';

interface SessionClaims {
  sub: string;
}

/** Signs and verifies the session JWT carried in the auth cookie. */
@Injectable()
export class SessionTokenService {
  constructor(private readonly jwt: JwtService) {}

  issue(userId: string): Promise<string> {
    return this.jwt.signAsync({ sub: userId } satisfies SessionClaims);
  }

  /** The user id the token was issued for, or null when it is forged or expired. */
  async verify(token: string): Promise<string | null> {
    try {
      const { sub } = await this.jwt.verifyAsync<SessionClaims>(token);
      return typeof sub === 'string' ? sub : null;
    } catch {
      return null;
    }
  }
}
