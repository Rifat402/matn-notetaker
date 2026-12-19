import { Injectable } from '@nestjs/common';
import { InjectDrizzle } from '@nestjs/drizzle';
import type { TagDto } from '@matn/contracts';
import { asc, eq, inArray } from 'drizzle-orm';
import type { Database } from '../database/database.js';
import { annotationTags, tags } from '../database/schema.js';

type Executor = Pick<Database, 'insert' | 'delete'>;

@Injectable()
export class AnnotationTagsRepository {
  constructor(@InjectDrizzle() private readonly db: Database) {}

  /** The tags of each annotation, in one query for the whole list. */
  async findByAnnotationIds(annotationIds: readonly string[]): Promise<Map<string, TagDto[]>> {
    const byAnnotation = new Map<string, TagDto[]>(annotationIds.map((id) => [id, []]));
    if (annotationIds.length === 0) return byAnnotation;
    const rows = await this.db
      .select({ annotationId: annotationTags.annotationId, id: tags.id, name: tags.name })
      .from(annotationTags)
      .innerJoin(tags, eq(tags.id, annotationTags.tagId))
      .where(inArray(annotationTags.annotationId, [...annotationIds]))
      .orderBy(asc(tags.name));
    for (const { annotationId, ...tag } of rows) byAnnotation.get(annotationId)?.push(tag);
    return byAnnotation;
  }

  /** Makes `tagIds` the annotation's tags; run it inside the caller's transaction. */
  async replace(executor: Executor, annotationId: string, tagIds: readonly string[]): Promise<void> {
    await executor.delete(annotationTags).where(eq(annotationTags.annotationId, annotationId));
    if (tagIds.length === 0) return;
    const unique = [...new Set(tagIds)];
    await executor.insert(annotationTags).values(unique.map((tagId) => ({ annotationId, tagId })));
  }
}
