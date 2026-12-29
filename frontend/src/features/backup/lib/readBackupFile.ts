import { BACKUP_FORMAT, BACKUP_MAX_BYTES, BACKUP_VERSION, backupFileSchema, type BackupFile } from '@matn/contracts';

export type ReadBackupResult = { ok: true; file: BackupFile } | { ok: false; problem: string };

/**
 * Reads a file the student chose and checks it is a backup this app can take
 * back, so that a wrong file is caught before anything is sent, with a
 * reason the student can act on.
 */
export async function readBackupFile(chosen: File): Promise<ReadBackupResult> {
  if (chosen.size > BACKUP_MAX_BYTES) {
    return { ok: false, problem: `This file is larger than ${BACKUP_MAX_BYTES / 1024 / 1024} MB, the most a backup can be.` };
  }
  let data: unknown;
  try {
    data = JSON.parse(await chosen.text());
  } catch {
    return { ok: false, problem: 'This isn’t a Matn Notetaker backup: it can’t be read as one. Choose the .json file “Download backup” saved.' };
  }
  const header = typeof data === 'object' && data !== null ? (data as { format?: unknown; version?: unknown }) : {};
  if (header.format !== BACKUP_FORMAT) {
    return { ok: false, problem: 'This isn’t a Matn Notetaker backup. Choose the .json file “Download backup” saved.' };
  }
  if (typeof header.version === 'number' && header.version > BACKUP_VERSION) {
    return { ok: false, problem: 'This backup was made by a newer version of Matn Notetaker. Update this server, then try again.' };
  }
  const parsed = backupFileSchema.safeParse(data);
  return parsed.success ? { ok: true, file: parsed.data } : { ok: false, problem: 'This backup file is damaged, so it can’t be restored.' };
}
