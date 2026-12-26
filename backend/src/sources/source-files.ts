import { HADITH_COLLECTIONS, normalizeArabic, type HadithCollection } from '@matn/contracts';
import { z } from 'zod';

/** What backend/data/sources/manifest.json lists: one file and version per dataset. */
const manifestSchema = z.object({
  datasets: z.record(z.string(), z.object({ file: z.string().min(1), version: z.string().min(1) })),
});
export type SourceManifest = z.infer<typeof manifestSchema>;

export function parseManifest(json: string): SourceManifest {
  return manifestSchema.parse(JSON.parse(json));
}

export interface AyahRow {
  surah: number;
  ayah: number;
  text: string;
}

export interface HadithRow {
  number: number;
  variant: number;
  label: string;
  text: string;
}

const BASMALA = normalizeArabic('بسم الله الرحمن الرحيم');

/**
 * Tanzil's "txt-2" layout: `surah|ayah|text` per line, with `#` comment lines
 * (its notice) at the end. Tanzil writes the basmala at the head of each
 * surah's first ayah; it is an ayah only in al-Fatihah, so it is set aside for
 * the others, which also have it in two spellings (بِسْمِ and, in 95 and 97, بِّسْمِ).
 */
export function parseTanzil(content: string): AyahRow[] {
  const rows: AyahRow[] = [];
  for (const line of content.split('\n')) {
    const match = /^(\d+)\|(\d+)\|(.+)$/.exec(line.trimEnd());
    if (!match) continue;
    const surah = Number(match[1]);
    const ayah = Number(match[2]);
    rows.push({ surah, ayah, text: ayah === 1 && surah !== 1 ? withoutBasmala(match[3]) : match[3] });
  }
  return rows;
}

function withoutBasmala(text: string): string {
  const words = text.split(' ');
  return words.length > 4 && normalizeArabic(words.slice(0, 4).join(' ')) === BASMALA ? words.slice(4).join(' ') : text;
}

const hadithLineSchema = z.object({
  n: z.int().positive(),
  v: z.int().nonnegative(),
  l: z.string().min(1),
  t: z.string().min(1),
});

/** One JSON object per line, as written by scripts/fetch-sources.mjs. */
export function parseHadithLines(content: string): HadithRow[] {
  return content
    .split('\n')
    .filter((line) => line.trim())
    .map((line) => {
      const { n, v, l, t } = hadithLineSchema.parse(JSON.parse(line));
      return { number: n, variant: v, label: l, text: t };
    });
}

export function isHadithCollection(name: string): name is HadithCollection {
  return (HADITH_COLLECTIONS as readonly string[]).includes(name);
}
