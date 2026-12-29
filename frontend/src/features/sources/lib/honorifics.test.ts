import { describe, expect, it } from 'vitest';
import { findHonorificTyping, honorificText, HONORIFICS } from './honorifics';

const at = (text: string) => findHonorificTyping(text, text.length);
const phrases = (text: string) => at(text)?.matches.map((honorific) => honorific.phrase);

describe('findHonorificTyping', () => {
  it('offers an honorific once its first word and the start of the next are typed', () => {
    expect(at('قال أبو هريرة رضي')).toBeNull();
    expect(phrases('قال أبو هريرة رضي ال')).toEqual(['رضي الله عنه', 'رضي الله عنها', 'رضي الله عنهما', 'رضي الله عنهم', 'رضي الله عنهن']);
    expect(at('قال أبو هريرة رضي ال')).toMatchObject({ start: 'قال أبو هريرة '.length, end: 'قال أبو هريرة رضي ال'.length });
  });

  it('puts the phrase typed in full first, and keeps a space typed after it', () => {
    expect(phrases('عليه السلام')).toEqual(['عليه السلام']);
    expect(phrases('عليه ال')?.slice(0, 2)).toEqual(['عليه الصلاة والسلام', 'عليه السلام']);
    expect(phrases('رضي الله عنه')?.[0]).toBe('رضي الله عنه');
    expect(at('رضي الله عنه ')).toMatchObject({ trailingSpace: true, matches: [expect.objectContaining({ phrase: 'رضي الله عنه' })] });
    expect(at('رضي الله عنه و')).toBeNull();
  });

  it('ignores harakat, hamza forms and ة', () => {
    expect(phrases('صَلَّى اللَّهُ عَلَيْهِ وَسَلَّمَ')).toEqual(['صلى الله عليه وسلم']);
    expect(phrases('صلي الله عليه وسلم')).toEqual(['صلى الله عليه وسلم']);
    expect(phrases('عليه الصلاه وال')).toEqual(['عليه الصلاة والسلام']);
  });

  it('only looks at the end of the current line, from the start of a word', () => {
    expect(at('رضي الله\nعنه')).toBeNull();
    expect(at('فرضي ال')).toBeNull();
    expect(phrases('(رضي ال')).toHaveLength(5);
  });

  it('understands bracketed Latin short forms', () => {
    expect(phrases('the Prophet (saw)')).toEqual(['صلى الله عليه وسلم']);
    expect(phrases('Abu Bakr (ra')).toHaveLength(5);
    expect(phrases('(rahim')).toEqual(['رحمه الله']);
    expect(at('(r')).toBeNull();
    expect(at('(hello')).toBeNull();
  });

  it('writes out the phrases no font can draw yet, and every other one as a single character', () => {
    for (const honorific of HONORIFICS) {
      expect([...honorificText(honorific)]).toHaveLength(honorific.drawable ? 1 : [...honorific.phrase].length);
    }
    expect(honorificText(HONORIFICS.find((honorific) => honorific.phrase === 'رضي الله عنه')!)).toBe('\uFD41');
    expect(honorificText(HONORIFICS.find((honorific) => honorific.phrase === 'حفظه الله')!)).toBe('حفظه الله');
  });
});
