import { Body, Controller, Delete, Get, HttpCode, Param, Patch, Put } from '@nestjs/common';
import { CurrentUser } from '@nestjs/authentication';
import {
  updateReadingPositionSchema,
  type ShelfEntryDto,
  type UpdateReadingPositionInput,
  type UserDto,
} from '@matn/contracts';
import { z } from 'zod';
import { ShelfService } from './shelf.service.js';

const bookIdSchema = z.uuid();

@Controller('shelf')
export class ShelfController {
  constructor(private readonly shelf: ShelfService) {}

  @Get()
  list(@CurrentUser() user: UserDto): Promise<ShelfEntryDto[]> {
    return this.shelf.list(user.id);
  }

  @Put(':bookId')
  @HttpCode(204)
  add(@CurrentUser() user: UserDto, @Param('bookId', { schema: bookIdSchema }) bookId: string) {
    return this.shelf.add(user.id, bookId);
  }

  @Delete(':bookId')
  @HttpCode(204)
  remove(@CurrentUser() user: UserDto, @Param('bookId', { schema: bookIdSchema }) bookId: string) {
    return this.shelf.remove(user.id, bookId);
  }

  @Patch(':bookId')
  @HttpCode(204)
  updatePosition(
    @CurrentUser() user: UserDto,
    @Param('bookId', { schema: bookIdSchema }) bookId: string,
    @Body({ schema: updateReadingPositionSchema }) body: UpdateReadingPositionInput,
  ) {
    return this.shelf.updatePosition(user.id, bookId, body.lastPageIndex);
  }
}
