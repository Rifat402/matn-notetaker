import { describe, expect, it } from 'vitest';
import { formatCitation, formatReference } from './citation';
import { excerptAround } from './excerpt';

describe('citations', () => {
  it('cites an ayah and a hadith', () => {
    const ayah = { kind: 'ayah', surah: 2, ayah: 255, surahName: 'البقرة', text: 'اللَّهُ لَا إِلَٰهَ' } as const;
    expect(formatCitation(ayah)).toBe('﴿اللَّهُ لَا إِلَٰهَ﴾ [البقرة: 255]');
    expect(formatReference(ayah)).toBe('البقرة 2:255');
    const hadith = { kind: 'hadith', collection: 'bukhari', number: 402, variant: 2, label: '402.2', text: 'نص' } as const;
    expect(formatCitation(hadith)).toBe('«نص» (صحيح البخاري، 402.2)');
  });
});

describe('excerptAround', () => {
  it('shows where the words were found, ignoring harakat', () => {
    const text = `${'حَدَّثَنَا فُلَانٌ '.repeat(20)}إِنَّمَا الأَعْمَالُ بِالنِّيَّاتِ`;
    const excerpt = excerptAround(text, 'انما الاعمال', 10);
    expect(excerpt.startsWith('… ')).toBe(true);
    expect(excerpt).toContain('إِنَّمَا');
  });

  it('starts at the beginning when there is nothing to find', () => {
    expect(excerptAround('قصير', undefined)).toBe('قصير');
    expect(excerptAround('abcdef', 'zz', 2)).toBe('abcd …');
  });
});
