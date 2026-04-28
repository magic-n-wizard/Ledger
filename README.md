# Local Ledger GitHub Safe Package

이 폴더는 GitHub에 올려도 되는 최소 실행 묶음입니다.

포함:

- `server.py`
- `static/`
- `deploy/backup/` 백업 스크립트

제외:

- `data/` 안의 실제 장부 JSON
- `backups/` 안의 백업 압축 파일
- 로그, 캐시, `.env`

## 실행

```bash
python3 server.py
```

외부 기기에서 접속해야 하면 서버에서 아래처럼 실행합니다.

```bash
LEDGER_HOST=0.0.0.0 LEDGER_PORT=8000 python3 server.py
```

## 데이터 백업

기본 백업 위치는 `~/backups/local-ledger`이고, 보관 기간은 14일입니다.

한 번만 백업:

```bash
./deploy/backup/backup_ledger.sh
```

6시간마다 자동 백업을 설치:

```bash
./deploy/backup/install_backup_timer.sh
```

주기를 바꾸려면 예를 들어 하루 한 번으로 설치할 수 있습니다.

```bash
RUN_EVERY=1d ./deploy/backup/install_backup_timer.sh
```

백업 설정 확인:

```bash
systemctl --user status local-ledger-backup.timer
systemctl --user list-timers local-ledger-backup.timer
```

## GitHub 업로드 전 확인

이 폴더 안에서 아래 명령을 실행했을 때 `data/*.json`이나 `backups/*.tar.gz`가 보이면 안 됩니다.

```bash
git status --short
```

