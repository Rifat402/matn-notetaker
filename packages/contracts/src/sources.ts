import { z } from 'zod';

/** The six books of hadith, by the names their commands use. */
export const HADITH_COLLECTIONS = ['bukhari', 'muslim', 'abudawud', 'tirmidhi', 'nasai', 'ibnmajah'] as const;
export type HadithCollection = (typeof HADITH_COLLECTIONS)[number];

export const SOURCE_COLLECTIONS = ['quran', ...HADITH_COLLECTIONS] as const;
export type SourceCollection = (typeof SOURCE_COLLECTIONS)[number];

export const HADITH_COLLECTION_NAMES: Record<HadithCollection, { ar: string; en: string }> = {
  bukhari: { ar: 'صحيح البخاري', en: 'Sahih al-Bukhari' },
  muslim: { ar: 'صحيح مسلم', en: 'Sahih Muslim' },
  abudawud: { ar: 'سنن أبي داود', en: 'Sunan Abi Dawud' },
  tirmidhi: { ar: 'جامع الترمذي', en: "Jami' al-Tirmidhi" },
  nasai: { ar: 'سنن النسائي', en: "Sunan al-Nasa'i" },
  ibnmajah: { ar: 'سنن ابن ماجه', en: 'Sunan Ibn Majah' },
};

/** The surahs in order: SURAH_NAMES[0] is al-Fatihah. */
export const SURAH_NAMES: readonly string[] = [
  'الفاتحة', 'البقرة', 'آل عمران', 'النساء', 'المائدة', 'الأنعام', 'الأعراف', 'الأنفال', 'التوبة', 'يونس',
  'هود', 'يوسف', 'الرعد', 'إبراهيم', 'الحجر', 'النحل', 'الإسراء', 'الكهف', 'مريم', 'طه',
  'الأنبياء', 'الحج', 'المؤمنون', 'النور', 'الفرقان', 'الشعراء', 'النمل', 'القصص', 'العنكبوت', 'الروم',
  'لقمان', 'السجدة', 'الأحزاب', 'سبأ', 'فاطر', 'يس', 'الصافات', 'ص', 'الزمر', 'غافر',
  'فصلت', 'الشورى', 'الزخرف', 'الدخان', 'الجاثية', 'الأحقاف', 'محمد', 'الفتح', 'الحجرات', 'ق',
  'الذاريات', 'الطور', 'النجم', 'القمر', 'الرحمن', 'الواقعة', 'الحديد', 'المجادلة', 'الحشر', 'الممتحنة',
  'الصف', 'الجمعة', 'المنافقون', 'التغابن', 'الطلاق', 'التحريم', 'الملك', 'القلم', 'الحاقة', 'المعارج',
  'نوح', 'الجن', 'المزمل', 'المدثر', 'القيامة', 'الإنسان', 'المرسلات', 'النبأ', 'النازعات', 'عبس',
  'التكوير', 'الانفطار', 'المطففين', 'الانشقاق', 'البروج', 'الطارق', 'الأعلى', 'الغاشية', 'الفجر', 'البلد',
  'الشمس', 'الليل', 'الضحى', 'الشرح', 'التين', 'العلق', 'القدر', 'البينة', 'الزلزلة', 'العاديات',
  'القارعة', 'التكاثر', 'العصر', 'الهمزة', 'الفيل', 'قريش', 'الماعون', 'الكوثر', 'الكافرون', 'النصر',
  'المسد', 'الإخلاص', 'الفلق', 'الناس',
];

export interface AyahDto {
  kind: 'ayah';
  surah: number;
  ayah: number;
  surahName: string;
  text: string;
}

export interface HadithDto {
  kind: 'hadith';
  collection: HadithCollection;
  /** The number it is cited by. */
  number: number;
  /** Further chains under the same number (402.2, or Muslim's 8.01, 8.02…); 0 for none. */
  variant: number;
  /** The number exactly as the edition writes it, e.g. "402.2". */
  label: string;
  text: string;
}

export type SourceItemDto = AyahDto | HadithDto;

export const SOURCE_RESULTS_LIMIT = 20;
export const SOURCE_SEARCH_MIN_LENGTH = 2;

export const sourceCollectionSchema = z.enum(SOURCE_COLLECTIONS);
export const sourceLookupQuerySchema = z.object({ ref: z.string().trim().min(1).max(20) });
export type SourceLookupQuery = z.infer<typeof sourceLookupQuerySchema>;
export const sourceSearchQuerySchema = z.object({ q: z.string().trim().min(SOURCE_SEARCH_MIN_LENGTH).max(200) });
export type SourceSearchQuery = z.infer<typeof sourceSearchQuerySchema>;

/** Arabic-Indic (٠١٢) and Persian (۰۱۲) digits, and the Arabic decimal point, as ASCII. */
export function toWesternDigits(text: string): string {
  return text
    .replace(/[\u0660-\u0669]/g, (digit) => String(digit.charCodeAt(0) - 0x0660))
    .replace(/[\u06F0-\u06F9]/g, (digit) => String(digit.charCodeAt(0) - 0x06f0))
    .replace(/\u066B/g, '.');
}

export type SourceReference =
  | { kind: 'ayah'; surah: number; ayah: number }
  /** variant undefined: every chain under the number. */
  | { kind: 'hadith'; number: number; variant?: number };

const AYAH_REFERENCE = /^(\d{1,3})\s*[:：]\s*(\d{1,3})$/;
const HADITH_REFERENCE = /^(\d{1,5})(?:\.(\d{1,2}))?$/;

/**
 * Reads a reference the way students write one: "2:255" for an ayah, "1234"
 * or "402.2" for a hadith, in Western or Arabic digits. Null when the text is
 * not a reference (it may be words to search for instead).
 */
export function parseSourceReference(collection: SourceCollection, input: string): SourceReference | null {
  const text = toWesternDigits(input).trim();
  if (collection === 'quran') {
    const match = AYAH_REFERENCE.exec(text);
    if (!match) return null;
    const surah = Number(match[1]);
    const ayah = Number(match[2]);
    return surah >= 1 && surah <= SURAH_NAMES.length && ayah >= 1 ? { kind: 'ayah', surah, ayah } : null;
  }
  const match = HADITH_REFERENCE.exec(text);
  if (!match || Number(match[1]) < 1) return null;
  return match[2] === undefined
    ? { kind: 'hadith', number: Number(match[1]) }
    : { kind: 'hadith', number: Number(match[1]), variant: Number(match[2]) };
}
