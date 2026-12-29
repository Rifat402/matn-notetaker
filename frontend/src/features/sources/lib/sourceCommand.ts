import {
  HADITH_COLLECTION_NAMES,
  normalizeArabic,
  parseSourceReference,
  SOURCE_COLLECTIONS,
  toWesternDigits,
  type SourceCollection,
  type SourceReference,
} from '@matn/contracts';

/**
 * A `\command` being typed in a note, from the backslash to the caret:
 * `\quran.2:255`, `\bukhari.1234`, `\قرآن."الحمد لله"`, or just `\qu` while the
 * student is still choosing a collection.
 */
export type SourceCommand =
  /** Still typing the collection's name. */
  | { kind: 'collections'; start: number; end: number; prefix: string }
  /** A collection and a reference to look up, e.g. 2:255. */
  | { kind: 'lookup'; start: number; end: number; collection: SourceCollection; reference: SourceReference; ref: string }
  /** A collection and words to search for. */
  | { kind: 'search'; start: number; end: number; collection: SourceCollection; text: string }
  /** A collection with nothing usable after it yet ("\quran." or "\quran.2:"). */
  | { kind: 'incomplete'; start: number; end: number; collection: SourceCollection };

/** A command the panel lists while its name is typed. */
export interface CommandInfo {
  /** A collection, or another command of the panel such as `link`. */
  id: string;
  /** The name typed after the backslash, in English. */
  command: string;
  title: string;
  example: string;
}

export const COMMANDS: readonly CommandInfo[] = SOURCE_COLLECTIONS.map((collection) =>
  collection === 'quran'
    ? { id: collection, command: 'quran', title: 'القرآن الكريم', example: '\\quran.2:255' }
    : { id: collection, command: collection, title: HADITH_COLLECTION_NAMES[collection].ar, example: `\\${collection}.1234` },
);

/** Names a collection may be called by, English or Arabic, before normalizing. */
const ALIASES: Record<SourceCollection, readonly string[]> = {
  quran: ['quran', 'qur', 'koran', 'قرآن', 'القرآن', 'قران', 'القران', 'مصحف'],
  bukhari: ['bukhari', 'bukhary', 'بخاري', 'البخاري'],
  muslim: ['muslim', 'مسلم'],
  abudawud: ['abudawud', 'abudaud', 'dawud', 'ابوداود', 'أبوداود', 'ابيداود', 'أبيداود'],
  tirmidhi: ['tirmidhi', 'tirmizi', 'ترمذي', 'الترمذي'],
  nasai: ['nasai', 'nasa', 'نسائي', 'النسائي'],
  ibnmajah: ['ibnmajah', 'majah', 'ابنماجه', 'ابنماجة', 'ماجه'],
};

/** Lower case, no harakat, hamza forms folded, no spaces or punctuation. */
export function foldName(name: string): string {
  return normalizeArabic(name.toLowerCase()).replace(/[\s_\-'’]/g, '');
}

const COLLECTION_BY_NAME = new Map(
  Object.entries(ALIASES).flatMap(([collection, names]) =>
    names.map((name) => [foldName(name), collection as SourceCollection] as const),
  ),
);

/** The collections whose names (in either language) start with what was typed. */
export function matchingCommands(prefix: string): CommandInfo[] {
  const typed = foldName(prefix);
  return COMMANDS.filter((info) => ALIASES[info.id as SourceCollection].some((name) => foldName(name).startsWith(typed)));
}

/** The text between the backslash and the caret: no second backslash and no line break. */
export const COMMAND_PATTERN = /\\([^\\\n]*)$/;
/** The name ends at the first full stop: "." or the Arabic decimal separator. */
export const SEPARATOR = /[.٫]/;
const QUOTES: Record<string, string> = { '"': '"', '«': '»', '“': '”', '”': '“', "'": "'" };

/** The command the caret is in, or null when it is not in one. */
export function findSourceCommand(value: string, caret: number): SourceCommand | null {
  const match = COMMAND_PATTERN.exec(value.slice(0, caret));
  if (!match) return null;
  const body = match[1];
  const start = caret - match[0].length;
  const span = { start, end: caret };
  const separator = SEPARATOR.exec(body);
  if (!separator) {
    // A backslash followed by a space is just a backslash.
    return /^\S*$/.test(body) ? { kind: 'collections', ...span, prefix: body } : null;
  }
  const collection = COLLECTION_BY_NAME.get(foldName(body.slice(0, separator.index)));
  if (!collection) return null;
  const argument = body.slice(separator.index + 1).trimStart();
  const text = unquote(argument);
  if (text !== null) return text.trim() ? { kind: 'search', ...span, collection, text: text.trim() } : { kind: 'incomplete', ...span, collection };
  const reference = parseSourceReference(collection, argument);
  if (reference) return { kind: 'lookup', ...span, collection, reference, ref: toWesternDigits(argument).replace(/\s/g, '') };
  // Digits and colons are a reference still being typed; anything else is words to search for.
  return /^[\d\s:٠-٩۰-۹.٫]*$/.test(argument) ? { kind: 'incomplete', ...span, collection } : { kind: 'search', ...span, collection, text: argument.trim() };
}

/** The words inside quotes (the closing one may not be typed yet), or null when not quoted. */
export function unquote(argument: string): string | null {
  const close = QUOTES[argument[0]];
  if (!close) return null;
  const inside = argument.slice(1);
  return inside.endsWith(close) ? inside.slice(0, -close.length) : inside;
}
