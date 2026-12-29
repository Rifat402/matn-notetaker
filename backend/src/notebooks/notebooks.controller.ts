import { Body, Controller, Delete, Get, HttpCode, Param, Patch, Post } from '@nestjs/common';
import { CurrentUser } from '@nestjs/authentication';
import {
  createNotebookSchema,
  updateNotebookSchema,
  type CreateNotebookInput,
  type NotebookDto,
  type UpdateNotebookInput,
  type UserDto,
} from '@matn/contracts';
import { z } from 'zod';
import { NotebooksService } from './notebooks.service.js';

const notebookIdSchema = z.uuid();

@Controller('notebooks')
export class NotebooksController {
  constructor(private readonly notebooks: NotebooksService) {}

  @Post()
  create(
    @CurrentUser() user: UserDto,
    @Body({ schema: createNotebookSchema }) body: CreateNotebookInput,
  ): Promise<NotebookDto> {
    return this.notebooks.create(user.id, body);
  }

  @Get(':notebookId')
  get(
    @CurrentUser() user: UserDto,
    @Param('notebookId', { schema: notebookIdSchema }) notebookId: string,
  ): Promise<NotebookDto> {
    return this.notebooks.get(user.id, notebookId);
  }

  @Patch(':notebookId')
  update(
    @CurrentUser() user: UserDto,
    @Param('notebookId', { schema: notebookIdSchema }) notebookId: string,
    @Body({ schema: updateNotebookSchema }) body: UpdateNotebookInput,
  ): Promise<NotebookDto> {
    return this.notebooks.update(user.id, notebookId, body);
  }

  @Delete(':notebookId')
  @HttpCode(204)
  delete(@CurrentUser() user: UserDto, @Param('notebookId', { schema: notebookIdSchema }) notebookId: string) {
    return this.notebooks.delete(user.id, notebookId);
  }
}
