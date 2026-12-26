import { Injectable } from '@nestjs/common';
import { InjectDrizzle } from '@nestjs/drizzle';
import { SOURCE_RESULTS_LIMIT, SURAH_NAMES, type AyahDto, type HadithCollection, type HadithDto } from '@matn/contracts';
import { and, asc, eq, ilike, sql, type SQL } from 'drizzle-orm';
import { toContainsPattern } from '../common/like-pattern.js';
import type { Database } from '../database/database.js';
import { hadiths, quranAyat } from '../database/schema.js';

const hadithColumns = {
  collection: hadiths.collection,
  number: hadiths.number,
  variant: hadiths.variant,
  label: hadiths.label,
  text: hadiths.text,
};

/** The Quran and the six books, as loaded by sources-loader.ts. Read only. */
@Injectable()
export class SourcesRepository {
  constructor(@InjectDrizzle() private readonly db: Database) {}

  async findAyah(surah: number, ayah: number): Promise<AyahDto[]> {
    const rows = await this.db
      .select()
      .from(quranAyat)
      .where(and(eq(quranAyat.surah, surah), eq(quranAyat.ayah, ayah)));
    return rows.map(toAyah);
  }

  /** Ayat whose text contains the words, ignoring harakat and hamza forms, in mushaf order. */
  async searchAyat(query: string): Promise<AyahDto[]> {
    const rows = await this.db
      .select()
      .from(quranAyat)
      .where(matches(quranAyat.text, query))
      .orderBy(asc(quranAyat.surah), asc(quranAyat.ayah))
      .limit(SOURCE_RESULTS_LIMIT);
    return rows.map(toAyah);
  }

  /** Every chain under the number, or one of them when `variant` is given. */
  async findHadith(collection: HadithCollection, number: number, variant?: number): Promise<HadithDto[]> {
    const rows = await this.db
      .select(hadithColumns)
      .from(hadiths)
      .where(
        and(
          eq(hadiths.collection, collection),
          eq(hadiths.number, number),
          variant === undefined ? undefined : eq(hadiths.variant, variant),
        ),
      )
      .orderBy(asc(hadiths.variant))
      .limit(SOURCE_RESULTS_LIMIT);
    return rows.map(toHadith);
  }

  async searchHadiths(collection: HadithCollection, query: string): Promise<HadithDto[]> {
    const rows = await this.db
      .select(hadithColumns)
      .from(hadiths)
      .where(and(eq(hadiths.collection, collection), matches(hadiths.text, query)))
      .orderBy(asc(hadiths.number), asc(hadiths.variant))
      .limit(SOURCE_RESULTS_LIMIT);
    return rows.map(toHadith);
  }
}

/** Uses the normalize_arabic() trigram index on the column. */
function matches(column: typeof quranAyat.text | typeof hadiths.text, query: string): SQL {
  return ilike(sql`normalize_arabic(${column})`, toContainsPattern(query));
}

function toAyah(row: typeof quranAyat.$inferSelect): AyahDto {
  return { kind: 'ayah', surah: row.surah, ayah: row.ayah, surahName: SURAH_NAMES[row.surah - 1], text: row.text };
}

function toHadith(row: typeof hadiths.$inferSelect): HadithDto {
  return { kind: 'hadith', ...row };
}
