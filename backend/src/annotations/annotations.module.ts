import { Module } from '@nestjs/common';
import { BooksModule } from '../books/books.module.js';
import { TagsModule } from '../tags/tags.module.js';
import { AnnotationTagsRepository } from './annotation-tags.repository.js';
import { AnnotationsController, PageAnnotationsController } from './annotations.controller.js';
import { AnnotationsRepository } from './annotations.repository.js';
import { AnnotationsService } from './annotations.service.js';

@Module({
  imports: [BooksModule, TagsModule],
  controllers: [PageAnnotationsController, AnnotationsController],
  providers: [AnnotationsRepository, AnnotationTagsRepository, AnnotationsService],
  exports: [AnnotationsRepository, AnnotationTagsRepository],
})
export class AnnotationsModule {}
