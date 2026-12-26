import { parseSourceReference, SURAH_NAMES, toWesternDigits } from './sources.js';

describe('source references', () => {
  it('knows all 114 surahs', () => {
    expect(SURAH_NAMES).toHaveLength(114);
    expect(new Set(SURAH_NAMES).size).toBe(114);
    expect([SURAH_NAMES[0], SURAH_NAMES[1], SURAH_NAMES[35], SURAH_NAMES[113]]).toEqual(['الفاتحة', 'البقرة', 'يس', 'الناس']);
  });

  it('turns Arabic and Persian digits into Western ones', () => {
    expect(toWesternDigits('٢:٢٥٥ ۱۲۳۴ ٤٠٢٫٢')).toBe('2:255 1234 402.2');
  });

  it('reads ayah references in either script of digits', () => {
    expect(parseSourceReference('quran', '2:255')).toEqual({ kind: 'ayah', surah: 2, ayah: 255 });
    expect(parseSourceReference('quran', ' ٢ : ٢٥٥ ')).toEqual({ kind: 'ayah', surah: 2, ayah: 255 });
    expect(parseSourceReference('quran', '115:1')).toBeNull();
    expect(parseSourceReference('quran', '2:0')).toBeNull();
    expect(parseSourceReference('quran', 'الحمد لله')).toBeNull();
    expect(parseSourceReference('quran', '255')).toBeNull();
  });

  it('reads hadith numbers, with or without a variant', () => {
    expect(parseSourceReference('bukhari', '1234')).toEqual({ kind: 'hadith', number: 1234 });
    expect(parseSourceReference('bukhari', '١٢٣٤')).toEqual({ kind: 'hadith', number: 1234 });
    expect(parseSourceReference('muslim', '8.01')).toEqual({ kind: 'hadith', number: 8, variant: 1 });
    expect(parseSourceReference('bukhari', '٤٠٢٫٢')).toEqual({ kind: 'hadith', number: 402, variant: 2 });
    expect(parseSourceReference('bukhari', '0')).toBeNull();
    expect(parseSourceReference('bukhari', 'إنما الأعمال')).toBeNull();
    expect(parseSourceReference('bukhari', '2:255')).toBeNull();
  });
});
