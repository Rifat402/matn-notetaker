import { Body, Controller, Delete, Get, HttpCode, Param, Patch, Post, Query } from '@nestjs/common';
import { CurrentUser } from '@nestjs/authentication';
import {
  annotationIndexQuerySchema,
  createAnnotationSchema,
  pageIndexSchema,
  updateAnnotationSchema,
  type AnnotationDto,
  type AnnotationIndexItemDto,
  type AnnotationIndexQuery,
  type CreateAnnotationInput,
  type CursorPage,
  type UpdateAnnotationInput,
  type UserDto,
} from '@matn/contracts';
import { z } from 'zod';
import { AnnotationsService } from './annotations.service.js';

const idSchema = z.uuid();

/** Annotations on one page of a book, as the reader shows them. */
@Controller('books/:bookId/pages/:pageIndex/annotations')
export class PageAnnotationsController {
  constructor(private readonly annotations: AnnotationsService) {}

  @Get()
  list(
    @CurrentUser() user: UserDto,
    @Param('bookId', { schema: idSchema }) bookId: string,
    @Param('pageIndex', { schema: pageIndexSchema }) pageIndex: number,
  ): Promise<AnnotationDto[]> {
    return this.annotations.listForPage(user.id, { bookId, pageIndex });
  }

  @Post()
  create(
    @CurrentUser() user: UserDto,
    @Param('bookId', { schema: idSchema }) bookId: string,
    @Param('pageIndex', { schema: pageIndexSchema }) pageIndex: number,
    @Body({ schema: createAnnotationSchema }) body: CreateAnnotationInput,
  ): Promise<AnnotationDto> {
    return this.annotations.create(user.id, { bookId, pageIndex }, body);
  }
}

/** A student's annotations across every book: the notes index. */
@Controller('annotations')
export class AnnotationsController {
  constructor(private readonly annotations: AnnotationsService) {}

  @Get()
  search(
    @CurrentUser() user: UserDto,
    @Query({ schema: annotationIndexQuerySchema }) query: AnnotationIndexQuery,
  ): Promise<CursorPage<AnnotationIndexItemDto>> {
    return this.annotations.search(user.id, query);
  }

  @Patch(':annotationId')
  update(
    @CurrentUser() user: UserDto,
    @Param('annotationId', { schema: idSchema }) annotationId: string,
    @Body({ schema: updateAnnotationSchema }) body: UpdateAnnotationInput,
  ): Promise<AnnotationDto> {
    return this.annotations.update(user.id, annotationId, body);
  }

  @Delete(':annotationId')
  @HttpCode(204)
  delete(
    @CurrentUser() user: UserDto,
    @Param('annotationId', { schema: idSchema }) annotationId: string,
  ): Promise<void> {
    return this.annotations.delete(user.id, annotationId);
  }
}
