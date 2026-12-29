import { parseNoteMarkup, stripNoteMarkup } from './note-markup.js';

const plain = { bold: false, italic: false, underline: false, href: null };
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

describe('links in notes', () => {
  const ID = '11111111-1111-4111-8111-111111111111';
  const page = `/books/${ID}/pages/12`;

  it('reads a link to a page, book or notebook of the library, formatted inside', () => {
    expect(parseNoteMarkup(`انظر [الشرح، صفحة 12](${page}) ففيه`)).toEqual([
      { ...plain, text: 'انظر ' },
      { ...plain, text: 'الشرح، صفحة 12', href: page },
      { ...plain, text: ' ففيه' },
    ]);
    expect(parseNoteMarkup(`[**مهم**](/notebooks/${ID})`)).toEqual([{ ...plain, text: 'مهم', bold: true, href: `/notebooks/${ID}` }]);
    expect(parseNoteMarkup(`**[دفتر](/books/${ID})**`)).toEqual([{ ...plain, text: 'دفتر', bold: true, href: `/books/${ID}` }]);
  });

  it('leaves other links as typed', () => {
    expect(parseNoteMarkup('[site](https://example.com)')).toEqual([{ ...plain, text: '[site](https://example.com)' }]);
  });

  it('keeps only the label when the formatting is taken out', () => {
    expect(stripNoteMarkup(`انظر [الشرح](${page})`)).toBe('انظر الشرح');
  });
});
