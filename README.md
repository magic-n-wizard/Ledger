# Local Ledger (GitHub Safe)

로컬에서 동작하는 간단한 장부/분석 웹앱입니다.
Python 내장 HTTP 서버(`server.py`)로 정적 페이지를 제공하고, 장부 데이터는 JSON으로 저장됩니다.

## 구성

포함 항목:

- `server.py`
- `static/` (앱 화면: `index.html`, 분석 화면: `analytics.html`)
- `deploy/backup/` (백업/타이머 설치 스크립트)

기본적으로 민감 데이터는 저장소에 포함하지 않는 것을 권장합니다.

## 주요 기능

- 다중 장부 생성/전환/제거
- 거래 입력/수정/삭제 및 일괄 수정
- 필터/검색/정렬/열 표시 제어
- CSV 내보내기, JSON 백업/불러오기
- 분석 페이지(장부별/기간별 지표, 월/주/일 흐름, 균형 차트)
- 서버 모드 우선 + 파일 직접 실행 시 로컬 스토리지 폴백

## 빠른 시작

요구사항:

- Python 3.9+

실행:

```bash
python3 server.py
```

브라우저에서 접속:

- `http://127.0.0.1:8000`

외부 기기에서 접속해야 하면:

```bash
LEDGER_HOST=0.0.0.0 LEDGER_PORT=8000 python3 server.py
```

## 데이터 저장 구조

- 메인 매니페스트: `data/ledger.json`
- 장부 파일들: `data/ledgers/*.json`

앱은 스토리지 레이아웃 버전을 관리하며, 필요 시 서버 재시작 기반의 자동 업그레이드를 시도합니다.

## 백업

기본값:

- 백업 경로: `~/backups/local-ledger`
- 보관 기간: 14일
- 자동 백업 주기: 6시간

1회 백업:

```bash
./deploy/backup/backup_ledger.sh
```

주기 백업 타이머 설치(systemd --user):

```bash
./deploy/backup/install_backup_timer.sh
```

예시: 하루 1회로 설치

```bash
RUN_EVERY=1d ./deploy/backup/install_backup_timer.sh
```

상태 확인:

```bash
systemctl --user status local-ledger-backup.timer
systemctl --user list-timers local-ledger-backup.timer
```

## 배포/공유 전 체크리스트

- `data/` 내부 실제 장부 JSON 포함 여부 확인
- `backups/` 또는 개인 백업 산출물 포함 여부 확인
- `.env`, 로그, 캐시 파일 포함 여부 확인

빠른 점검:

```bash
git status --short
```

## 라이선스 및 책임 고지

이 프로젝트 문서/구성은 Fully AI Oriented 방식으로 정리되었으며, 포함된 코드/리소스의 라이선스 적합성은 별도로 확인하지 않았습니다.
실사용 또는 외부 배포 전에는 사용자가 직접 라이선스와 법적 적합성을 검토해야 합니다.

