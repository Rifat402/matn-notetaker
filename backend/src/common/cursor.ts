import { BadRequestException } from '@nestjs/common';

/** A row position in "newest first" order; createdAt keeps Postgres' microseconds. */
export interface CursorPosition {
  createdAt: string;
  id: string;
}

/** Opaque keyset cursor: pages stay stable while notes are added. */
export function encodeCursor(position: CursorPosition): string {
  return Buffer.from(JSON.stringify([position.createdAt, position.id]), 'utf8').toString('base64url');
}

export function decodeCursor(cursor: string): CursorPosition {
  try {
    const [createdAt, id] = JSON.parse(Buffer.from(cursor, 'base64url').toString('utf8')) as unknown[];
    if (typeof createdAt !== 'string' || Number.isNaN(Date.parse(createdAt))) throw new Error();
    if (typeof id !== 'string') throw new Error();
    return { createdAt, id };
  } catch {
    throw new BadRequestException('Invalid cursor');
  }
}
