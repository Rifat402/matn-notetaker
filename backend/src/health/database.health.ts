import { Injectable } from '@nestjs/common';
import { InjectDrizzle } from '@nestjs/drizzle';
import { HealthIndicatorService } from '@nestjs/terminus';
import { sql } from 'drizzle-orm';
import type { Database } from '../database/database.js';

@Injectable()
export class DatabaseHealthIndicator {
  constructor(
    @InjectDrizzle() private readonly db: Database,
    private readonly indicator: HealthIndicatorService,
  ) {}

  async check(key = 'database') {
    const indicator = this.indicator.check(key);
    try {
      await this.db.execute(sql`SELECT 1`);
      return indicator.up();
    } catch {
      return indicator.down({ message: 'Database is not reachable' });
    }
  }
}
