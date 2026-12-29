import { describe, expect, it } from 'vitest';
import { countsToAdd, describeCounts, totalOf } from './describeCounts';

const none = { folders: 0, books: 0, notebooks: 0, marks: 0, tags: 0, cards: 0 };

describe('backup counts', () => {
  it('names what there is, in words, leaving out what there is none of', () => {
    expect(describeCounts(none)).toBe('nothing');
    expect(describeCounts({ ...none, books: 1 })).toBe('1 book');
    expect(describeCounts({ ...none, folders: 2, books: 1, cards: 3 })).toBe('2 folders, 1 book and 3 revision cards');
    expect(describeCounts({ ...none, marks: 1 })).toBe('1 highlight, note or drawing');
  });

  it('works out what is missing from the account', () => {
    const missing = countsToAdd({ ...none, folders: 2, books: 3, tags: 1 }, { ...none, folders: 2, books: 1, tags: 4 });
    expect(missing).toEqual({ ...none, books: 2 });
    expect(totalOf(missing)).toBe(2);
  });
});
