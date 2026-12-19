import { BadRequestException } from '@nestjs/common';
import { decodeCursor, encodeCursor } from './cursor.js';

describe('cursor', () => {
  it('round-trips a position with microsecond precision', () => {
    const position = { createdAt: '2026-01-02T03:04:05.678912Z', id: 'abc' };
    expect(decodeCursor(encodeCursor(position))).toEqual(position);
  });

  it.each([
    'not-base64-json',
    Buffer.from('["nope","x"]').toString('base64url'),
    Buffer.from('["2026-01-01T00:00:00Z",5]').toString('base64url'),
  ])('rejects %s', (cursor) => {
    expect(() => decodeCursor(cursor)).toThrow(BadRequestException);
  });
});
