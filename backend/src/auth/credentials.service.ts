import { Injectable } from '@nestjs/common';
import { PasswordHasher } from '@nestjs/authentication';
import type { RegisterInput, SignInInput, UserDto } from '@matn/contracts';
import { UsersRepository } from '../users/users.repository.js';

@Injectable()
export class CredentialsService {
  constructor(
    private readonly users: UsersRepository,
    private readonly passwordHasher: PasswordHasher,
  ) {}

  async register(input: RegisterInput): Promise<UserDto> {
    const passwordHash = await this.passwordHasher.hash(input.password);
    return this.users.create({ email: input.email, displayName: input.displayName, passwordHash });
  }

  /**
   * The user, or null when the email or password is wrong. The hash is checked
   * even for unknown emails so the timing does not reveal who is registered.
   */
  async verify(input: SignInInput): Promise<UserDto | null> {
    const found = await this.users.findCredentials(input.email);
    const valid = await this.passwordHasher.verify(input.password, found?.passwordHash);
    if (!valid || !found) return null;
    await this.rehashIfOutdated(found.user.id, found.passwordHash, input.password);
    return found.user;
  }

  private async rehashIfOutdated(userId: string, hash: string, password: string): Promise<void> {
    if (!this.passwordHasher.needsRehash(hash)) return;
    await this.users.updatePasswordHash(userId, await this.passwordHasher.hash(password));
  }
}
