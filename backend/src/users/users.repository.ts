import { ConflictException, Injectable } from '@nestjs/common';
import { InjectDrizzle } from '@nestjs/drizzle';
import type { UserDto } from '@matn/contracts';
import { eq } from 'drizzle-orm';
import type { Database } from '../database/database.js';
import { isUniqueViolation } from '../database/postgres-errors.js';
import { users } from '../database/schema.js';

const publicColumns = { id: users.id, email: users.email, displayName: users.displayName };

export interface NewUser {
  email: string;
  displayName: string;
  passwordHash: string;
}

export interface UserCredentials {
  user: UserDto;
  passwordHash: string;
}

/** The only place that reads password hashes: every other caller gets a UserDto. */
@Injectable()
export class UsersRepository {
  constructor(@InjectDrizzle() private readonly db: Database) {}

  async create(newUser: NewUser): Promise<UserDto> {
    try {
      const [user] = await this.db.insert(users).values(newUser).returning(publicColumns);
      return user;
    } catch (error) {
      if (isUniqueViolation(error)) throw new ConflictException('This email is already registered');
      throw error;
    }
  }

  async findById(id: string): Promise<UserDto | null> {
    const [user] = await this.db.select(publicColumns).from(users).where(eq(users.id, id));
    return user ?? null;
  }

  async findCredentials(email: string): Promise<UserCredentials | null> {
    const [row] = await this.db
      .select({ ...publicColumns, passwordHash: users.passwordHash })
      .from(users)
      .where(eq(users.email, email));
    if (!row) return null;
    const { passwordHash, ...user } = row;
    return { user, passwordHash };
  }

  async updatePasswordHash(id: string, passwordHash: string): Promise<void> {
    await this.db.update(users).set({ passwordHash }).where(eq(users.id, id));
  }
}
