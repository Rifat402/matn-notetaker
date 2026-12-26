import { parseHadithLines, parseManifest, parseTanzil } from './source-files.js';

describe('source files', () => {
  it('reads Tanzil text, skipping its notice', () => {
    const rows = parseTanzil('1|1|بِسْمِ اللَّهِ\n1|2|الْحَمْدُ لِلَّهِ\r\n\n#  Tanzil Quran Text\n#  License: CC BY 3.0\n');
    expect(rows).toEqual([
      { surah: 1, ayah: 1, text: 'بِسْمِ اللَّهِ' },
      { surah: 1, ayah: 2, text: 'الْحَمْدُ لِلَّهِ' },
    ]);
  });

  it("keeps the basmala as al-Fatihah's first ayah only", () => {
    const rows = parseTanzil(
      [
        '1|1|بِسْمِ اللَّهِ الرَّحْمَـٰنِ الرَّحِيمِ',
        '6|1|بِسْمِ اللَّهِ الرَّحْمَـٰنِ الرَّحِيمِ الْحَمْدُ لِلَّهِ',
        '95|1|بِّسْمِ اللَّهِ الرَّحْمَـٰنِ الرَّحِيمِ وَالتِّينِ وَالزَّيْتُونِ',
        '27|30|إِنَّهُ مِن سُلَيْمَانَ وَإِنَّهُ بِسْمِ اللَّهِ الرَّحْمَـٰنِ الرَّحِيمِ',
      ].join('\n'),
    );
    expect(rows.map((row) => row.text)).toEqual([
      'بِسْمِ اللَّهِ الرَّحْمَـٰنِ الرَّحِيمِ',
      'الْحَمْدُ لِلَّهِ',
      'وَالتِّينِ وَالزَّيْتُونِ',
      'إِنَّهُ مِن سُلَيْمَانَ وَإِنَّهُ بِسْمِ اللَّهِ الرَّحْمَـٰنِ الرَّحِيمِ',
    ]);
  });

  it('reads hadith lines and rejects malformed ones', () => {
    expect(parseHadithLines('{"n":402,"v":2,"l":"402.2","t":"نص"}\n')).toEqual([
      { number: 402, variant: 2, label: '402.2', text: 'نص' },
    ]);
    expect(() => parseHadithLines('{"n":0,"v":0,"l":"0","t":"x"}')).toThrow();
  });

  it('reads the manifest', () => {
    expect(parseManifest('{"datasets":{"quran":{"file":"q.txt","version":"1"}}}').datasets.quran.version).toBe('1');
    expect(() => parseManifest('{"datasets":{"quran":{"file":""}}}')).toThrow();
  });
});
