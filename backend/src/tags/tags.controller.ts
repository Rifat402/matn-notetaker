import { Body, Controller, Delete, Get, HttpCode, Param, Patch, Post } from '@nestjs/common';
import { CurrentUser } from '@nestjs/authentication';
import {
  createTagSchema,
  renameTagSchema,
  type CreateTagInput,
  type RenameTagInput,
  type TagDto,
  type TagWithUsageDto,
  type UserDto,
} from '@matn/contracts';
import { z } from 'zod';
import { TagsService } from './tags.service.js';

const tagIdSchema = z.uuid();

@Controller('tags')
export class TagsController {
  constructor(private readonly tags: TagsService) {}

  @Get()
  list(@CurrentUser() user: UserDto): Promise<TagWithUsageDto[]> {
    return this.tags.list(user.id);
  }

  @Post()
  create(
    @CurrentUser() user: UserDto,
    @Body({ schema: createTagSchema }) body: CreateTagInput,
  ): Promise<TagDto> {
    return this.tags.create(user.id, body.name);
  }

  @Patch(':tagId')
  rename(
    @CurrentUser() user: UserDto,
    @Param('tagId', { schema: tagIdSchema }) tagId: string,
    @Body({ schema: renameTagSchema }) body: RenameTagInput,
  ): Promise<TagDto> {
    return this.tags.rename(user.id, tagId, body.name);
  }

  @Delete(':tagId')
  @HttpCode(204)
  delete(@CurrentUser() user: UserDto, @Param('tagId', { schema: tagIdSchema }) tagId: string) {
    return this.tags.delete(user.id, tagId);
  }
}
