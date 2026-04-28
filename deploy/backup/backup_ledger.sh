#!/usr/bin/env bash
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
APP_DIR="${APP_DIR:-$(cd "$SCRIPT_DIR/../.." && pwd)}"
BACKUP_DIR="${BACKUP_DIR:-$HOME/backups/local-ledger}"
RETENTION_DAYS="${RETENTION_DAYS:-14}"
TIMESTAMP="$(date -u +%Y%m%dT%H%M%SZ)"

mkdir -p "$BACKUP_DIR"

ARCHIVE_PATH="$BACKUP_DIR/data-$TIMESTAMP.tar.gz"

if [ ! -d "$APP_DIR/data" ]; then
  echo "No data directory found: $APP_DIR/data" >&2
  exit 1
fi

tar -C "$APP_DIR" -czf "$ARCHIVE_PATH" data

find "$BACKUP_DIR" -type f -name 'data-*.tar.gz' -mtime +"$RETENTION_DAYS" -delete

echo "Backup created: $ARCHIVE_PATH"
