import { parseNoteMarkup, stripNoteMarkup } from './note-markup.js';

const plain = { bold: false, italic: false, underline: false };
const runs = (text: string) =>
  parseNoteMarkup(text).map((run) => [run.text, ...(['bold', 'italic', 'underline'] as const).filter((s) => run[s])]);

describe('parseNoteMarkup', () => {
  it('leaves plain notes alone', () => {
    expect(parseNoteMarkup('تعريف الكلام')).toEqual([{ text: 'تعريف الكلام', ...plain }]);
    expect(parseNoteMarkup('')).toEqual([]);
  });

  it('reads bold, italic and underline', () => {
    expect(runs('الكلام **هو** اللفظ *المركب* __المفيد__')).toEqual([
      ['الكلام '],
      ['هو', 'bold'],
      [' اللفظ '],
      ['المركب', 'italic'],
      [' '],
      ['المفيد', 'underline'],
    ]);
  });

  it('nests markers', () => {
    expect(runs('**bold *both* bold**')).toEqual([['bold ', 'bold'], ['both', 'bold', 'italic'], [' bold', 'bold']]);
    expect(runs('*it **both** it*')).toEqual([['it ', 'italic'], ['both', 'bold', 'italic'], [' it', 'italic']]);
    expect(runs('__**all three** *ok*__')).toEqual([
      ['all three', 'bold', 'underline'],
      [' ', 'underline'],
      ['ok', 'italic', 'underline'],
    ]);
  });

  it('keeps markers without a partner, or around spaces, as typed', () => {
    expect(runs('2 * 3 * 4')).toEqual([['2 * 3 * 4']]);
    expect(runs('a ** b')).toEqual([['a ** b']]);
    expect(runs('**open only')).toEqual([['**open only']]);
    expect(runs('snake_case_name')).toEqual([['snake_case_name']]);
  });

  it('spans lines', () => {
    expect(runs('**line one\nline two**')).toEqual([['line one\nline two', 'bold']]);
  });

  it('strips markers for plain text', () => {
    expect(stripNoteMarkup('**هو** *اللفظ* __المفيد__ 2 * 3')).toBe('هو اللفظ المفيد 2 * 3');
  });
});
