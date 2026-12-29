import type { BookDto } from '@matn/contracts';
import { describe, expect, it } from 'vitest';
import { findShelfQuoteCommand, matchingTitles, resolveTitle, titleCommand } from './shelfQuoteCommand';

const book = (id: string, title: string, source: BookDto['source'] = 'shamela'): BookDto =>
  ({ id, title, source, authorName: null, pageCount: 10 }) as BookDto;
const zad = book('z', 'زاد المستقنع');
const rawd = book('r', 'الروض المربع شرح زاد المستقنع');
const umdah = book('u', 'عمدة الفقه');
const notes = book('n', 'Fiqh notes', 'notebook');
const shelf = [zad, rawd, umdah, notes];

const at = (text: string) => findShelfQuoteCommand(text, text.length);

describe('findShelfQuoteCommand', () => {
  it('reads a title and the quoted words to find in it', () => {
    expect(at('كما في \\زاد المستقنع."الماء طهور"')).toEqual({
      kind: 'quote',
      start: 'كما في '.length,
      end: 'كما في \\زاد المستقنع."الماء طهور"'.length,
      title: 'زاد المستقنع',
      text: 'الماء طهور',
    });
    expect(at('\\زاد المستقنع.')).toMatchObject({ kind: 'quote', title: 'زاد المستقنع', text: '' });
    expect(at('\\Fiqh notes.«wudu')).toMatchObject({ title: 'Fiqh notes', text: 'wudu' });
  });

  it('keeps a full stop that is part of the title', () => {
    expect(at('\\ج.١ من الشرح."الماء')).toMatchObject({ title: 'ج.١ من الشرح', text: 'الماء' });
  });

  it('reads a title of several words being typed, and leaves single words to the command list', () => {
    expect(at('\\زاد المس')).toMatchObject({ kind: 'titles', prefix: 'زاد المس' });
    expect(at('\\زاد')).toBeNull();
    expect(at('\\ زاد')).toBeNull();
    expect(at('no command here')).toBeNull();
  });
});

describe('resolveTitle', () => {
  it('prefers the exact title, then a unique start, then all the words', () => {
    expect(resolveTitle(shelf, 'زاد المستقنع')).toEqual({ kind: 'one', book: zad });
    expect(resolveTitle(shelf, 'زَادُ')).toEqual({ kind: 'one', book: zad });
    expect(resolveTitle(shelf, 'الروض')).toEqual({ kind: 'one', book: rawd });
    expect(resolveTitle(shelf, 'fiqh NOTES')).toEqual({ kind: 'one', book: notes });
    expect(resolveTitle(shelf, 'المستقنع')).toEqual({ kind: 'several', books: [zad, rawd] });
    expect(resolveTitle(shelf, 'المغني')).toEqual({ kind: 'none' });
  });
});

describe('matchingTitles', () => {
  it('finds titles by their start or by the start of any word', () => {
    expect(matchingTitles(shelf, 'زاد')).toEqual([zad, rawd]);
    expect(matchingTitles(shelf, 'عمد')).toEqual([umdah]);
    expect(matchingTitles(shelf, 'fi')).toEqual([notes]);
    expect(matchingTitles(shelf, '')).toEqual([]);
  });

  it('writes a chosen title back as a command ready for the quote', () => {
    expect(titleCommand('زاد المستقنع')).toBe('\\زاد المستقنع."');
    expect(titleCommand('زاد المستقنع', 'الماء')).toBe('\\زاد المستقنع."الماء');
  });
});
