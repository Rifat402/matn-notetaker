import { Module } from '@nestjs/common';
import { FoldersModule } from '../folders/folders.module.js';
import { ShelfModule } from '../shelf/shelf.module.js';
import { NotebooksController } from './notebooks.controller.js';
import { NotebooksRepository } from './notebooks.repository.js';
import { NotebooksService } from './notebooks.service.js';

@Module({
  imports: [FoldersModule, ShelfModule],
  controllers: [NotebooksController],
  providers: [NotebooksRepository, NotebooksService],
  exports: [NotebooksService],
})
export class NotebooksModule {}
