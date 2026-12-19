#!/bin/sh
# Runs in the `backup` service: dumps the database when it starts and then every
# BACKUP_INTERVAL_HOURS, and deletes dumps older than BACKUP_KEEP_DAYS.
# Connection settings come from the standard PG* environment variables.
set -eu

# Dumps hold password hashes and private notes: readable by their owner only.
umask 077

BACKUP_ROOT=/backups
INTERVAL_SECONDS=$(( ${BACKUP_INTERVAL_HOURS:-24} * 3600 ))
KEEP_DAYS=${BACKUP_KEEP_DAYS:-14}

# Writes under a temporary name and renames on success, so a dump that is cut
# short never looks like a good one.
dump_database() {
  stamp=$(date -u +%Y-%m-%dT%H%M%SZ)
  target="$BACKUP_ROOT/matn-$stamp.dump"
  partial="$BACKUP_ROOT/.matn-$stamp.partial"
  if pg_dump --format=custom --file="$partial"; then
    mv "$partial" "$target"
    echo "Backed up the database to $(basename "$target")"
  else
    rm -f "$partial"
    echo "Database backup failed; retrying at the next interval" >&2
  fi
}

prune_old_dumps() {
  find "$BACKUP_ROOT" -maxdepth 1 -name 'matn-*.dump' -mtime +"$KEEP_DAYS" -print -delete
}

while true; do
  dump_database
  prune_old_dumps
  sleep "$INTERVAL_SECONDS"
done
