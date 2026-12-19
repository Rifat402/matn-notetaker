import { ConflictException, Injectable } from '@nestjs/common';
import { InjectDrizzle } from '@nestjs/drizzle';
import type { TagDto, TagWithUsageDto } from '@matn/contracts';
import { and, asc, eq, inArray, sql } from 'drizzle-orm';
import type { Database } from '../database/database.js';
import { isUniqueViolation } from '../database/postgres-errors.js';
import { annotationTags, tags } from '../database/schema.js';

const tagColumns = { id: tags.id, name: tags.name };

@Injectable()
export class TagsRepository {
  constructor(@InjectDrizzle() private readonly db: Database) {}

  list(userId: string): Promise<TagWithUsageDto[]> {
    return this.db
      .select({ ...tagColumns, annotationCount: sql<number>`count(${annotationTags.tagId})::int` })
      .from(tags)
      .leftJoin(annotationTags, eq(annotationTags.tagId, tags.id))
      .where(eq(tags.userId, userId))
      .groupBy(tags.id)
      .orderBy(asc(sql`lower(${tags.name})`));
  }

  async create(userId: string, name: string): Promise<TagDto> {
    try {
      const [tag] = await this.db.insert(tags).values({ userId, name }).returning(tagColumns);
      return tag;
    } catch (error) {
      throw mapDuplicateName(error);
    }
  }

  /** The renamed tag, or null when the user has no such tag. */
  async rename(userId: string, tagId: string, name: string): Promise<TagDto | null> {
    try {
      const [tag] = await this.db
        .update(tags)
        .set({ name })
        .where(and(eq(tags.id, tagId), eq(tags.userId, userId)))
        .returning(tagColumns);
      return tag ?? null;
    } catch (error) {
      throw mapDuplicateName(error);
    }
  }

  /** Whether the user had the tag. */
  async delete(userId: string, tagId: string): Promise<boolean> {
    const deleted = await this.db
      .delete(tags)
      .where(and(eq(tags.id, tagId), eq(tags.userId, userId)))
      .returning({ id: tags.id });
    return deleted.length > 0;
  }

  /** How many of these tag ids belong to the user. */
  async countOwned(userId: string, tagIds: readonly string[]): Promise<number> {
    if (tagIds.length === 0) return 0;
    const [{ count }] = await this.db
      .select({ count: sql<number>`count(*)::int` })
      .from(tags)
      .where(and(eq(tags.userId, userId), inArray(tags.id, [...tagIds])));
    return count;
  }
}

function mapDuplicateName(error: unknown): unknown {
  return isUniqueViolation(error) ? new ConflictException('You already have a tag with this name') : error;
}
