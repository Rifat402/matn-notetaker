import { styleForShortcut, toggleStyle } from './noteFormatting';

const at = (value: string, start: number, end = start) => ({ value, selectionStart: start, selectionEnd: end });

describe('toggleStyle', () => {
  it('wraps the selection and keeps it selected', () => {
    expect(toggleStyle(at('الكلام هو اللفظ', 7, 9), 'bold')).toEqual(at('الكلام **هو** اللفظ', 9, 11));
    expect(toggleStyle(at('a word', 2, 6), 'underline')).toEqual(at('a __word__', 4, 8));
  });

  it('unwraps a selection that is already wrapped', () => {
    expect(toggleStyle(at('a **word**', 4, 8), 'bold')).toEqual(at('a word', 2, 6));
    expect(toggleStyle(at('a *word*', 3, 7), 'italic')).toEqual(at('a word', 2, 6));
  });

  it('does not take half of a bold marker for italic', () => {
    expect(toggleStyle(at('a **word**', 4, 8), 'italic')).toEqual(at('a ***word***', 5, 9));
    expect(toggleStyle(at('a ***word***', 5, 9), 'italic')).toEqual(at('a **word**', 4, 8));
  });

  it('leaves an empty pair to type into when nothing is selected', () => {
    expect(toggleStyle(at('note ', 5), 'italic')).toEqual(at('note **', 6));
  });
});

describe('styleForShortcut', () => {
  const key = (k: string, extra = {}) => ({ key: k, ctrlKey: true, metaKey: false, altKey: false, ...extra });
  it('maps Ctrl/⌘ B, I and U', () => {
    expect(styleForShortcut(key('b'))).toBe('bold');
    expect(styleForShortcut(key('I'))).toBe('italic');
    expect(styleForShortcut(key('u', { ctrlKey: false, metaKey: true }))).toBe('underline');
    expect(styleForShortcut(key('b', { ctrlKey: false }))).toBeNull();
    expect(styleForShortcut(key('b', { altKey: true }))).toBeNull();
    expect(styleForShortcut(key('k'))).toBeNull();
  });
});
