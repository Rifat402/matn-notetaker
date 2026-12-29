import { normalizeArabic } from '@matn/contracts';

export type HonorificGroup = 'allah' | 'prophet' | 'prophets' | 'companions' | 'scholarsPassed' | 'scholarsLiving';

export const HONORIFIC_GROUPS: Record<HonorificGroup, string> = {
  allah: 'For Allah',
  prophet: 'For the Prophet',
  prophets: 'For the prophets and angels',
  companions: 'For the Companions',
  scholarsPassed: 'For scholars who have passed away',
  scholarsLiving: 'For living scholars',
};

export interface Honorific {
  phrase: string;
  /** The single character Unicode gives the phrase. */
  char: string;
  /**
   * Whether the app's fonts can draw that character. Unicode 17 (2025) added
   * the living-scholar forms, which no font draws yet: those are completed
   * as words rather than shown as empty boxes.
   */
  drawable: boolean;
  group: HonorificGroup;
  /** Latin short forms students write in brackets, e.g. (ra), lower case. */
  latin: readonly string[];
}

const h = (phrase: string, codePoint: number, group: HonorificGroup, latin: readonly string[] = [], drawable = true): Honorific => ({
  phrase,
  char: String.fromCodePoint(codePoint),
  drawable,
  group,
  latin,
});

/** In the order offered when several fit what was typed: the commonest form of each first. */
export const HONORIFICS: readonly Honorific[] = [
  h('صلى الله عليه وسلم', 0xfdfa, 'prophet', ['saw', 'pbuh', 'sallallahu']),
  h('عليه الصلاة والسلام', 0xfd4a, 'prophet', ['as']),
  h('صلى الله عليه وآله وسلم', 0xfd4c, 'prophet'),
  h('صلى الله عليه وآله', 0xfd46, 'prophet'),
  h('سبحانه وتعالى', 0xfdfe, 'allah', ['swt']),
  h('عز وجل', 0xfdff, 'allah', ['azwj', 'aw']),
  h('جل جلاله', 0xfdfb, 'allah', ['jj']),
  h('تبارك وتعالى', 0xfd4e, 'allah', ['tt']),
  h('جل وعلا', 0xfbc3, 'allah', [], false),
  h('عليه السلام', 0xfd47, 'prophets', ['as']),
  h('عليها السلام', 0xfd4d, 'prophets', ['as']),
  h('عليهما السلام', 0xfd49, 'prophets', ['as']),
  h('عليهم السلام', 0xfd48, 'prophets', ['as']),
  h('رضي الله عنه', 0xfd41, 'companions', ['ra']),
  h('رضي الله عنها', 0xfd42, 'companions', ['ra']),
  h('رضي الله عنهما', 0xfd44, 'companions', ['ra']),
  h('رضي الله عنهم', 0xfd43, 'companions', ['ra']),
  h('رضي الله عنهن', 0xfd45, 'companions', ['ra']),
  h('رحمه الله', 0xfd40, 'scholarsPassed', ['rh', 'rahimahullah']),
  h('رحمهم الله', 0xfd4f, 'scholarsPassed', ['rh']),
  h('رحمهما الله', 0xfbc9, 'scholarsPassed', ['rh'], false),
  h('حفظه الله', 0xfbcc, 'scholarsLiving', ['ha', 'hafidhahullah', 'hafizahullah'], false),
  h('حفظه الله تعالى', 0xfbcd, 'scholarsLiving', ['ha'], false),
  h('حفظهم الله تعالى', 0xfbce, 'scholarsLiving', ['ha'], false),
  h('حفظهما الله تعالى', 0xfbcf, 'scholarsLiving', ['ha'], false),
];

/** What replaces the typed words: the character, or the whole phrase when no font draws it yet. */
export const honorificText = (honorific: Honorific) => (honorific.drawable ? honorific.char : honorific.phrase);

/** An honorific being typed before the caret, and the ones it could become. */
export interface HonorificTyping {
  kind: 'honorific';
  start: number;
  end: number;
  matches: Honorific[];
  /** The typed words ended with a space, which the replacement keeps. */
  trailingSpace: boolean;
}

/** As the phrases are compared: no harakat, one spelling of each letter, single spaces. */
const fold = (text: string) => normalizeArabic(text).replace(/ة/g, 'ه').replace(/\s+/g, ' ');
const FOLDED = HONORIFICS.map((honorific) => fold(honorific.phrase));
/** Far enough back for the longest phrase, with harakat. */
const LOOK_BACK = 60;

/**
 * The honorific being typed just before the caret, from its first word: at
 * least one whole word and the start of the next ("رضي ال"), or a bracketed
 * Latin short form ("(ra"). Null when what is there is not the start of one.
 */
export function findHonorificTyping(value: string, caret: number): HonorificTyping | null {
  const lineStart = value.lastIndexOf('\n', caret - 1) + 1;
  const from = Math.max(lineStart, caret - LOOK_BACK);
  const before = value.slice(from, caret);
  // The earliest word start that still fits is the longest phrase typed.
  for (let at = 0; at < before.length; at += 1) {
    if (at > 0 && !/[\s(«"“]/.test(before[at - 1])) continue;
    if (/\s/.test(before[at])) continue;
    const typed = before.slice(at);
    const trailingSpace = / $/.test(typed);
    if (/\s\s$/.test(typed)) return null;
    const matches = typed.startsWith('(') ? latinMatches(typed) : arabicMatches(typed.trimEnd(), trailingSpace);
    if (matches.length > 0) return { kind: 'honorific', start: from + at, end: caret, matches, trailingSpace };
  }
  return null;
}

function arabicMatches(typed: string, complete: boolean): Honorific[] {
  const folded = fold(typed);
  // One word alone ("رضي", "عليه") is too common to interrupt for.
  if (!folded.includes(' ')) return [];
  const fits = HONORIFICS.filter((_, index) => (complete ? FOLDED[index] === folded : FOLDED[index].startsWith(folded)));
  // The phrase typed in full comes first: "عليه السلام" before "عليها السلام".
  return fits.sort((a, b) => Number(fold(b.phrase) === folded) - Number(fold(a.phrase) === folded));
}

function latinMatches(typed: string): Honorific[] {
  const closed = /^\((\w+)\) ?$/.exec(typed.toLowerCase());
  const open = /^\((\w{2,})$/.exec(typed.toLowerCase());
  if (closed) return HONORIFICS.filter((honorific) => honorific.latin.includes(closed[1]));
  // "(ra" is the short form itself; longer words are matched as they are typed ("(rahim").
  if (open) return HONORIFICS.filter((honorific) => honorific.latin.some((short) => short === open[1] || (open[1].length >= 4 && short.startsWith(open[1]))));
  return [];
}
