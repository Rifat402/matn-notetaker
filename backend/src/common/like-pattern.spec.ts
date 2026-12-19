import { toContainsPattern } from './like-pattern.js';

describe('toContainsPattern', () => {
  it('wraps the normalized query in wildcards', () => {
    expect(toContainsPattern('الطَّهَارَة إِلَى')).toBe('%الطهارة الي%');
  });

  it('escapes LIKE metacharacters', () => {
    expect(toContainsPattern('50%_off\\')).toBe('%50\\%\\_off\\\\%');
  });
});
