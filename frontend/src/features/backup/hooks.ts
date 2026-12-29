import type { BackupFile } from '@matn/contracts';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { downloadBlob } from '../../shared/lib/downloadBlob';
import { downloadBackup, previewBackup, restoreBackup } from './api';

/** The name the backup is saved under, dated so that several can sit side by side. */
export function backupFilename(now = new Date()): string {
  const day = [now.getFullYear(), now.getMonth() + 1, now.getDate()].map((part) => String(part).padStart(2, '0')).join('-');
  return `matn-backup-${day}.json`;
}

export function useDownloadBackup() {
  return useMutation({
    mutationFn: async () => {
      const filename = backupFilename();
      downloadBlob(await downloadBackup(), filename);
      return filename;
    },
  });
}

export function usePreviewBackup() {
  return useMutation({ mutationFn: previewBackup });
}

export function useRestoreBackup() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (file: BackupFile) => restoreBackup(file),
    // A restore may touch every part of the account.
    onSuccess: () => void queryClient.invalidateQueries(),
  });
}
