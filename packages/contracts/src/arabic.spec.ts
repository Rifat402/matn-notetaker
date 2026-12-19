import { normalizeArabic } from './arabic.js';

describe('normalizeArabic', () => {
  it('removes harakat, shadda, sukun and tatweel', () => {
    expect(normalizeArabic('كِتَابُ الطَّهَارَةِ')).toBe('كتاب الطهارة');
    expect(normalizeArabic('الحمـــد')).toBe('الحمد');
  });

  it('unifies hamza-carrying alefs and alef wasla', () => {
    expect(normalizeArabic('وَأَقْسَامُهُ إِلَى آخِرِهِ ٱلْكِتَابِ')).toBe('واقسامه الي اخره الكتاب');
  });

  it('reads alef maqsura as ya', () => {
    expect(normalizeArabic('عَلَى')).toBe('علي');
  });

  it('leaves Latin text untouched', () => {
    expect(normalizeArabic('Definition 1')).toBe('Definition 1');
  });
});
