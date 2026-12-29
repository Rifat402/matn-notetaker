import { toContainsPattern, toWordsPattern } from './like-pattern.js';

describe('toContainsPattern', () => {
  it('wraps the normalized query in wildcards', () => {
    expect(toContainsPattern('الطَّهَارَة إِلَى')).toBe('%الطهارة الي%');
  });

  it('escapes LIKE metacharacters', () => {
    expect(toContainsPattern('50%_off\\')).toBe('%50\\%\\_off\\\\%');
  });
});

describe('toWordsPattern', () => {
  it('lets anything stand between the normalized words', () => {
    expect(toWordsPattern('  بَابُ   المِيَاهِ ')).toBe('%باب%المياه%');
  });

  it('escapes LIKE metacharacters in each word', () => {
    expect(toWordsPattern('50% off_')).toBe('%50\\%%off\\_%');
  });
});
