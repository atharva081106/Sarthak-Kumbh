#!/usr/bin/env sh
set -eu

TIMESTAMP=$(date +%Y%m%d_%H%M%S)
BACKUP_DIR="${BACKUP_DIR:-./backups}"
mkdir -p "$BACKUP_DIR"

pg_dump "${DATABASE_URL:?DATABASE_URL must be set}" \
  --format=custom \
  --file="$BACKUP_DIR/sarthak_kumbh_$TIMESTAMP.dump"

echo "Backup saved to $BACKUP_DIR/sarthak_kumbh_$TIMESTAMP.dump"
