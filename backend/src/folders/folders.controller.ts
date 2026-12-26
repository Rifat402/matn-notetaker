import { Body, Controller, Delete, Get, HttpCode, Param, Patch, Post } from '@nestjs/common';
import { CurrentUser } from '@nestjs/authentication';
import {
  createFolderSchema,
  updateFolderSchema,
  type CreateFolderInput,
  type FolderDto,
  type FolderWithCountDto,
  type UpdateFolderInput,
  type UserDto,
} from '@matn/contracts';
import { z } from 'zod';
import { FoldersService } from './folders.service.js';

const folderIdSchema = z.uuid();

@Controller('folders')
export class FoldersController {
  constructor(private readonly folders: FoldersService) {}

  @Get()
  list(@CurrentUser() user: UserDto): Promise<FolderWithCountDto[]> {
    return this.folders.list(user.id);
  }

  @Post()
  create(
    @CurrentUser() user: UserDto,
    @Body({ schema: createFolderSchema }) body: CreateFolderInput,
  ): Promise<FolderDto> {
    return this.folders.create(user.id, body.name, body.parentId ?? null);
  }

  @Patch(':folderId')
  update(
    @CurrentUser() user: UserDto,
    @Param('folderId', { schema: folderIdSchema }) folderId: string,
    @Body({ schema: updateFolderSchema }) body: UpdateFolderInput,
  ): Promise<FolderDto> {
    return this.folders.update(user.id, folderId, body);
  }

  @Delete(':folderId')
  @HttpCode(204)
  delete(@CurrentUser() user: UserDto, @Param('folderId', { schema: folderIdSchema }) folderId: string) {
    return this.folders.delete(user.id, folderId);
  }
}
