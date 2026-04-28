#!/usr/bin/env bash
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
APP_DIR="${APP_DIR:-$(cd "$SCRIPT_DIR/../.." && pwd)}"
BACKUP_SCRIPT="$APP_DIR/deploy/backup/backup_ledger.sh"
BACKUP_DIR="${BACKUP_DIR:-$HOME/backups/local-ledger}"
RETENTION_DAYS="${RETENTION_DAYS:-14}"
RUN_EVERY="${RUN_EVERY:-6h}"
ON_BOOT_DELAY="${ON_BOOT_DELAY:-10min}"
SYSTEMD_USER_DIR="${SYSTEMD_USER_DIR:-$HOME/.config/systemd/user}"

mkdir -p "$SYSTEMD_USER_DIR"

cat > "$SYSTEMD_USER_DIR/local-ledger-backup.service" <<UNIT
[Unit]
Description=Back up Local Ledger data

[Service]
Type=oneshot
Environment=APP_DIR=$APP_DIR
Environment=BACKUP_DIR=$BACKUP_DIR
Environment=RETENTION_DAYS=$RETENTION_DAYS
ExecStart=/usr/bin/env bash $BACKUP_SCRIPT
UNIT

cat > "$SYSTEMD_USER_DIR/local-ledger-backup.timer" <<UNIT
[Unit]
Description=Run Local Ledger data backup periodically

[Timer]
OnBootSec=$ON_BOOT_DELAY
OnUnitActiveSec=$RUN_EVERY
Persistent=true
Unit=local-ledger-backup.service

[Install]
WantedBy=timers.target
UNIT

systemctl --user daemon-reload
systemctl --user enable --now local-ledger-backup.timer

echo "Installed local-ledger-backup.timer"
echo "App: $APP_DIR"
echo "Backup dir: $BACKUP_DIR"
echo "Interval: $RUN_EVERY"
