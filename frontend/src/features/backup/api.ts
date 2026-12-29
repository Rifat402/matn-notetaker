import type { BackupFile, BackupPreviewDto, BackupRestoreResultDto } from '@matn/contracts';
import { apiDownload, apiRequest } from '../../shared/api/http';

export const downloadBackup = () => apiDownload('/backup');

export const previewBackup = (file: BackupFile) => apiRequest<BackupPreviewDto>('/backup/preview', { method: 'POST', body: file });

export const restoreBackup = (file: BackupFile) => apiRequest<BackupRestoreResultDto>('/backup/restore', { method: 'POST', body: file });
