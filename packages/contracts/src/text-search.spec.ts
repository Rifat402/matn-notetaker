import { contextAround, findMatches } from './text-search.js';

describe('findMatches', () => {
  it('finds words whatever their harakat, and keeps the marks of the last letter', () => {
    const text = 'قَالَ المُصَنِّفُ: كِتَابُ الطَّهَارَةِ';
    const [match] = findMatches(text, 'الطهارة');
    expect(text.slice(match.start, match.end)).toBe('الطَّهَارَةِ');
  });

  it('folds hamza and alef forms, alef maqsura and letter case', () => {
    expect(findMatches('إِلَى آخِرِهِ', 'الي اخره')).toHaveLength(1);
    expect(findMatches('Ibn Qudamah said', 'qudamah')).toEqual([{ start: 4, end: 11 }]);
  });

  it('matches across line breaks and runs of spaces', () => {
    const text = 'باب\nالمياه   الطاهرة';
    const [match] = findMatches(text, 'باب المياه الطاهرة');
    expect(match).toEqual({ start: 0, end: text.length });
  });

  it('finds every occurrence, without overlaps, up to a limit', () => {
    expect(findMatches('ماء ماء ماء', 'ماء')).toHaveLength(3);
    expect(findMatches('ماء ماء ماء', 'ماء', 2)).toHaveLength(2);
    expect(findMatches('ااا', 'اا')).toHaveLength(1);
  });

  it('finds nothing for an empty or blank query', () => {
    expect(findMatches('نص', '  ')).toEqual([]);
  });
});

describe('contextAround', () => {
  it('cuts at word boundaries and marks the cuts', () => {
    const text = 'أول الكلام ثم بعض الكلمات قبل المطلوب وبعده كلمات أخرى كثيرة جدا';
    const [match] = findMatches(text, 'المطلوب');
    const context = contextAround(text, match, 12);
    expect(context.match).toBe('المطلوب');
    expect(context.before.startsWith('…')).toBe(true);
    expect(context.after.endsWith('…')).toBe(true);
    expect(context.before).toMatch(/^…\S/);
  });

  it('leaves short text whole', () => {
    expect(contextAround('قال الشيخ', { start: 4, end: 9 })).toEqual({ before: 'قال ', match: 'الشيخ', after: '' });
  });
});
