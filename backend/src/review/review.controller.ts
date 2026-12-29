import { Body, Controller, Delete, Get, HttpCode, Param, Post, Query } from '@nestjs/common';
import { CurrentUser } from '@nestjs/authentication';
import {
  addReviewCardsSchema,
  reviewAnswerSchema,
  reviewDeckQuerySchema,
  type AddReviewCardsInput,
  type AddReviewCardsResultDto,
  type ReviewAnswerInput,
  type ReviewCardDto,
  type ReviewDeckQuery,
  type ReviewSummaryDto,
  type UserDto,
} from '@matn/contracts';
import { z } from 'zod';
import { ReviewService } from './review.service.js';

const annotationIdSchema = z.uuid();

/** Revision cards made from the student's highlights, underlines and notes. */
@Controller('review')
export class ReviewController {
  constructor(private readonly review: ReviewService) {}

  @Get('summary')
  summary(@CurrentUser() user: UserDto, @Query({ schema: reviewDeckQuerySchema }) deck: ReviewDeckQuery): Promise<ReviewSummaryDto> {
    return this.review.summary(user.id, deck);
  }

  /** The cards due now, for one sitting. */
  @Get('due')
  due(@CurrentUser() user: UserDto, @Query({ schema: reviewDeckQuerySchema }) deck: ReviewDeckQuery): Promise<ReviewCardDto[]> {
    return this.review.due(user.id, deck);
  }

  @Post('cards')
  add(@CurrentUser() user: UserDto, @Body({ schema: addReviewCardsSchema }) body: AddReviewCardsInput): Promise<AddReviewCardsResultDto> {
    return this.review.add(user.id, body);
  }

  @Delete('cards/:annotationId')
  @HttpCode(204)
  async remove(@CurrentUser() user: UserDto, @Param('annotationId', { schema: annotationIdSchema }) annotationId: string): Promise<void> {
    await this.review.remove(user.id, annotationId);
  }

  @Post('cards/:annotationId/answer')
  @HttpCode(200)
  answer(
    @CurrentUser() user: UserDto,
    @Param('annotationId', { schema: annotationIdSchema }) annotationId: string,
    @Body({ schema: reviewAnswerSchema }) body: ReviewAnswerInput,
  ): Promise<ReviewCardDto> {
    return this.review.answer(user.id, annotationId, body.grade);
  }
}
