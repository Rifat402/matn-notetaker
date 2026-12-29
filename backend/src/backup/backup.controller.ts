import { Body, Controller, Get, HttpCode, Post, StreamableFile } from '@nestjs/common';
import { CurrentUser } from '@nestjs/authentication';
import { Throttle } from '@nestjs/throttler';
import { backupFileSchema, type BackupFile, type BackupPreviewDto, type BackupRestoreResultDto, type UserDto } from '@matn/contracts';
import { EXPORT_THROTTLE } from '../rate-limit/route-throttles.js';
import { BackupService } from './backup.service.js';

/** The student's own data: download it all, or put a downloaded copy back. */
@Controller('backup')
export class BackupController {
  constructor(private readonly backup: BackupService) {}

  @Throttle(EXPORT_THROTTLE)
  @Get()
  async download(@CurrentUser() user: UserDto): Promise<StreamableFile> {
    const file = Buffer.from(JSON.stringify(await this.backup.export(user.id)));
    return new StreamableFile(file, {
      type: 'application/json',
      disposition: `attachment; filename="matn-backup-${new Date().toISOString().slice(0, 10)}.json"`,
      length: file.byteLength,
    });
  }

  /** What restoring the file would bring back, without changing anything. */
  @Throttle(EXPORT_THROTTLE)
  @Post('preview')
  @HttpCode(200)
  preview(@CurrentUser() user: UserDto, @Body({ schema: backupFileSchema }) file: BackupFile): Promise<BackupPreviewDto> {
    return this.backup.preview(user.id, file);
  }

  @Throttle(EXPORT_THROTTLE)
  @Post('restore')
  @HttpCode(200)
  restore(@CurrentUser() user: UserDto, @Body({ schema: backupFileSchema }) file: BackupFile): Promise<BackupRestoreResultDto> {
    return this.backup.restore(user.id, file);
  }
}
