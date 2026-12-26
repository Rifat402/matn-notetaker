import { describe, expect, it } from 'vitest';
import { findSourceCommand, matchingCommands } from './sourceCommand';

const at = (text: string) => findSourceCommand(text, text.length);

describe('findSourceCommand', () => {
  it('opens on a backslash, listing collections', () => {
    expect(at('see \\')).toEqual({ kind: 'collections', start: 4, end: 5, prefix: '' });
    expect(at('\\bu')).toMatchObject({ kind: 'collections', prefix: 'bu' });
    expect(at('a \\ b')).toBeNull();
    expect(at('no command')).toBeNull();
  });

  it('reads references in Western or Arabic digits', () => {
    expect(at('note \\quran.2:255')).toEqual({
      kind: 'lookup',
      start: 5,
      end: 17,
      collection: 'quran',
      reference: { kind: 'ayah', surah: 2, ayah: 255 },
      ref: '2:255',
    });
    expect(at('\\bukhari.1234')).toMatchObject({ kind: 'lookup', collection: 'bukhari', ref: '1234' });
    expect(at('\\البخاري.١٢٣٤')).toMatchObject({ kind: 'lookup', collection: 'bukhari', ref: '1234' });
    expect(at('\\قرآن.٢:٢٥٥')).toMatchObject({ kind: 'lookup', collection: 'quran', ref: '2:255' });
    expect(at('\\مسلم.٨٫١')).toMatchObject({ kind: 'lookup', collection: 'muslim', ref: '8.1' });
    expect(at('\\Abu Dawud.12')).toMatchObject({ kind: 'lookup', collection: 'abudawud' });
    expect(at('\\ابن ماجه.12')).toMatchObject({ kind: 'lookup', collection: 'ibnmajah' });
  });

  it('reads quoted or plain words as a search', () => {
    expect(at('\\quran."الحمد لله"')).toMatchObject({ kind: 'search', collection: 'quran', text: 'الحمد لله' });
    expect(at('\\quran."الحمد')).toMatchObject({ kind: 'search', text: 'الحمد' });
    expect(at('\\الترمذي.«الدين النصيحة»')).toMatchObject({ kind: 'search', collection: 'tirmidhi', text: 'الدين النصيحة' });
    expect(at('\\bukhari.إنما الأعمال')).toMatchObject({ kind: 'search', text: 'إنما الأعمال' });
  });

  it('waits while a reference is half typed', () => {
    expect(at('\\quran.')).toMatchObject({ kind: 'incomplete', collection: 'quran' });
    expect(at('\\quran.2:')).toMatchObject({ kind: 'incomplete' });
    expect(at('\\quran."')).toMatchObject({ kind: 'incomplete' });
  });

  it('ignores unknown names, line breaks and text after the caret', () => {
    expect(at('\\muwatta.12')).toBeNull();
    expect(at('\\quran.2:255\nnext')).toBeNull();
    expect(findSourceCommand('\\quran.2:255 rest', 12)).toMatchObject({ kind: 'lookup', end: 12 });
  });
});

describe('matchingCommands', () => {
  it('matches English and Arabic names', () => {
    expect(matchingCommands('').map((c) => c.collection)).toHaveLength(7);
    expect(matchingCommands('mu').map((c) => c.collection)).toEqual(['muslim']);
    expect(matchingCommands('الب').map((c) => c.collection)).toEqual(['bukhari']);
    expect(matchingCommands('قر').map((c) => c.collection)).toEqual(['quran']);
  });
});
