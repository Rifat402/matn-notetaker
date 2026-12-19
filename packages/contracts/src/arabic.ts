/** Harakat, tanwin, shadda, sukun, superscript alif and tatweel. */
const TASHKEEL_PATTERN = /[\u064B-\u065F\u0670\u0640]/g;
/** Alef with hamza above or below, alef with madda, and alef wasla. */
const ALEF_VARIANTS_PATTERN = /[\u0623\u0625\u0622\u0671]/g;
const ALEF = '\u0627';
const ALEF_MAQSURA = /\u0649/g;
const YA = '\u064A';

/**
 * Folds Arabic text for searching: drops vowel marks and unifies the letter
 * forms students often type differently (أ/إ/آ/ٱ as ا, ى as ي). The database
 * function normalize_arabic() applies exactly the same rules.
 */
export function normalizeArabic(text: string): string {
  return text.replace(TASHKEEL_PATTERN, '').replace(ALEF_VARIANTS_PATTERN, ALEF).replace(ALEF_MAQSURA, YA);
}
