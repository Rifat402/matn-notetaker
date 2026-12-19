import { Module } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { ThrottlerGuard, ThrottlerModule } from '@nestjs/throttler';

interface TrackedRequest {
  ip?: string;
  user?: { id: string } | null;
}

/**
 * Imported after AuthModule so the throttler runs after authentication and
 * counts per user; anonymous requests count per IP.
 */
@Module({
  imports: [
    ThrottlerModule.forRoot({
      throttlers: [{ ttl: 60_000, limit: 300 }],
      getTracker: (request: TrackedRequest) =>
        request.user ? `user:${request.user.id}` : `ip:${request.ip ?? 'unknown'}`,
    }),
  ],
  providers: [ThrottlerGuard, { provide: APP_GUARD, useExisting: ThrottlerGuard }],
})
export class RateLimitModule {}
