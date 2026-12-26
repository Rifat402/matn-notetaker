import { Body, Controller, Delete, Get, HttpCode, Param, Patch, Post, Put } from '@nestjs/common';
import { CurrentUser } from '@nestjs/authentication';
import {
  addShelfEntrySchema,
  moveToFolderSchema,
  updateReadingPositionSchema,
  type AddShelfEntryInput,
  type MoveToFolderInput,
  type ShelfEntryDto,
  type UpdateReadingPositionInput,
  type UserDto,
} from '@matn/contracts';
import { z } from 'zod';
import { ShelfService } from './shelf.service.js';

const idSchema = z.uuid();

/**
 * Routes by book act on the book wherever it sits (all its places, and its
 * shared reading position); routes under /shelf/entries act on one place.
 */
@Controller('shelf')
export class ShelfController {
  constructor(private readonly shelf: ShelfService) {}

  @Get()
  list(@CurrentUser() user: UserDto): Promise<ShelfEntryDto[]> {
    return this.shelf.list(user.id);
  }

  @Post('entries')
  addEntry(
    @CurrentUser() user: UserDto,
    @Body({ schema: addShelfEntrySchema }) body: AddShelfEntryInput,
  ): Promise<{ id: string }> {
    return this.shelf.addEntry(user.id, body.bookId, body.folderId);
  }

  @Put('entries/:entryId/folder')
  @HttpCode(204)
  moveEntry(
    @CurrentUser() user: UserDto,
    @Param('entryId', { schema: idSchema }) entryId: string,
    @Body({ schema: moveToFolderSchema }) body: MoveToFolderInput,
  ) {
    return this.shelf.moveEntry(user.id, entryId, body.folderId);
  }

  @Delete('entries/:entryId')
  @HttpCode(204)
  removeEntry(@CurrentUser() user: UserDto, @Param('entryId', { schema: idSchema }) entryId: string) {
    return this.shelf.removeEntry(user.id, entryId);
  }

  @Put(':bookId')
  @HttpCode(204)
  add(@CurrentUser() user: UserDto, @Param('bookId', { schema: idSchema }) bookId: string) {
    return this.shelf.add(user.id, bookId);
  }

  @Delete(':bookId')
  @HttpCode(204)
  remove(@CurrentUser() user: UserDto, @Param('bookId', { schema: idSchema }) bookId: string) {
    return this.shelf.remove(user.id, bookId);
  }

  @Patch(':bookId')
  @HttpCode(204)
  updatePosition(
    @CurrentUser() user: UserDto,
    @Param('bookId', { schema: idSchema }) bookId: string,
    @Body({ schema: updateReadingPositionSchema }) body: UpdateReadingPositionInput,
  ) {
    return this.shelf.updatePosition(user.id, bookId, body.lastPageIndex);
  }
}
