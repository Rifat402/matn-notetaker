import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import type { TagDto, TagWithUsageDto } from '@matn/contracts';
import { TagsRepository } from './tags.repository.js';

@Injectable()
export class TagsService {
  constructor(private readonly tags: TagsRepository) {}

  list(userId: string): Promise<TagWithUsageDto[]> {
    return this.tags.list(userId);
  }

  create(userId: string, name: string): Promise<TagDto> {
    return this.tags.create(userId, name);
  }

  async rename(userId: string, tagId: string, name: string): Promise<TagDto> {
    const tag = await this.tags.rename(userId, tagId, name);
    if (!tag) throw tagNotFound();
    return tag;
  }

  async delete(userId: string, tagId: string): Promise<void> {
    if (!(await this.tags.delete(userId, tagId))) throw tagNotFound();
  }

  /** Rejects tag ids that are unknown or belong to someone else. */
  async assertOwned(userId: string, tagIds: readonly string[]): Promise<void> {
    const unique = new Set(tagIds);
    if ((await this.tags.countOwned(userId, [...unique])) !== unique.size) {
      throw new BadRequestException('Unknown tag');
    }
  }
}

function tagNotFound(): NotFoundException {
  return new NotFoundException('Tag not found');
}
