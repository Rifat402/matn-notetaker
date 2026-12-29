import { Module } from '@nestjs/common';
import { BooksModule } from '../books/books.module.js';
import { ImportsModule } from '../imports/imports.module.js';
import { BackupExportRepository } from './backup-export.repository.js';
import { BackupRestoreRepository } from './backup-restore.repository.js';
import { BackupController } from './backup.controller.js';
import { BackupService } from './backup.service.js';

@Module({
  imports: [BooksModule, ImportsModule],
  controllers: [BackupController],
  providers: [BackupExportRepository, BackupRestoreRepository, BackupService],
})
export class BackupModule {}
