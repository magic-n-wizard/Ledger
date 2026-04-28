#!/usr/bin/env python3
import json
import os
import shlex
import subprocess
import sys
import threading
import time
from http import HTTPStatus
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import urlparse


BASE_DIR = Path(__file__).resolve().parent
STATIC_DIR = BASE_DIR / "static"
DATA_DIR = BASE_DIR / "data"
DATA_FILE = DATA_DIR / "ledger.json"
LEDGERS_DIR = DATA_DIR / "ledgers"
HOST = os.environ.get("LEDGER_HOST", "127.0.0.1")
PORT = int(os.environ.get("LEDGER_PORT", "8000"))
STORAGE_LAYOUT_VERSION = 2


DEFAULT_DATA = {
    "version": 2,
    "storageLayoutVersion": STORAGE_LAYOUT_VERSION,
    "activeLedgerId": "",
    "ledgers": [],
}


def ensure_data_file():
    DATA_DIR.mkdir(parents=True, exist_ok=True)
    LEDGERS_DIR.mkdir(parents=True, exist_ok=True)
    if not DATA_FILE.exists():
        DATA_FILE.write_text(
            json.dumps(DEFAULT_DATA, ensure_ascii=False, indent=2),
            encoding="utf-8",
        )


def slugify_filename(value):
    text = "".join(char.lower() if char.isalnum() else "-" for char in value.strip())
    text = "-".join(part for part in text.split("-") if part)
    return text or "ledger"


def get_workspace_defaults():
    return {
        "version": 2,
        "storageLayoutVersion": STORAGE_LAYOUT_VERSION,
        "activeLedgerId": "",
        "ledgers": [],
    }


def get_default_ledger(name="기본 장부"):
    return {
        "id": slugify_filename(name),
        "name": name,
        "storageFile": "",
        "entries": [],
        "meta": {
            "defaultCurrency": "KRW",
            "supportedForeignCurrencies": ["USD", "EUR"],
            "favorites": {
                "paymentMethod": [],
                "vendor": [],
                "requester": [],
            },
        },
    }


def normalize_ledger(raw_ledger, fallback_name):
    defaults = get_default_ledger(fallback_name)
    meta = raw_ledger.get("meta") if isinstance(raw_ledger.get("meta"), dict) else {}
    favorites = meta.get("favorites") if isinstance(meta.get("favorites"), dict) else {}
    return {
        "id": raw_ledger.get("id") or defaults["id"],
        "name": raw_ledger.get("name") or fallback_name,
        "storageFile": raw_ledger.get("storageFile", ""),
        "entries": raw_ledger.get("entries") if isinstance(raw_ledger.get("entries"), list) else [],
        "meta": {
            **defaults["meta"],
            **meta,
            "favorites": {
                **defaults["meta"]["favorites"],
                **favorites,
            },
        },
    }


def normalize_workspace(raw_workspace):
    defaults = get_workspace_defaults()
    raw_ledgers = raw_workspace.get("ledgers") if isinstance(raw_workspace.get("ledgers"), list) else []
    ledgers = []
    seen_ids = set()
    seen_storage_files = set()
    for index, raw_ledger in enumerate(raw_ledgers):
        if not isinstance(raw_ledger, dict):
            continue
        ledger = normalize_ledger(raw_ledger, raw_ledger.get("name") or f"장부 {index + 1}")
        storage_file = ledger.get("storageFile", "")
        dedupe_key = storage_file or ledger["id"]
        if dedupe_key in seen_ids or (storage_file and storage_file in seen_storage_files):
            continue
        seen_ids.add(dedupe_key)
        if storage_file:
            seen_storage_files.add(storage_file)
        ledgers.append(ledger)

    active_ledger_id = raw_workspace.get("activeLedgerId")
    if active_ledger_id not in {ledger["id"] for ledger in ledgers}:
        active_ledger_id = ledgers[0]["id"] if ledgers else ""

    return {
        **defaults,
        "version": raw_workspace.get("version") or defaults["version"],
        "storageLayoutVersion": STORAGE_LAYOUT_VERSION,
        "activeLedgerId": active_ledger_id,
        "ledgers": ledgers,
    }


def get_unique_storage_file(name, ledger_id, used_files):
    base_name = slugify_filename(name) or slugify_filename(ledger_id) or "ledger"
    candidate = f"{base_name}.json"
    suffix = 2
    while candidate in used_files or (LEDGERS_DIR / candidate).exists():
        candidate = f"{base_name}-{suffix}.json"
        suffix += 1
    used_files.add(candidate)
    return candidate


def read_manifest():
    ensure_data_file()
    try:
        with DATA_FILE.open("r", encoding="utf-8") as file:
            payload = json.load(file)
    except (FileNotFoundError, json.JSONDecodeError):
        return get_workspace_defaults()
    return normalize_workspace(payload if isinstance(payload, dict) else {})


def discover_ledgers():
    discovered_ledgers = []
    for ledger_path in sorted(LEDGERS_DIR.glob("*.json")):
        try:
            with ledger_path.open("r", encoding="utf-8") as file:
                stored = json.load(file)
        except json.JSONDecodeError:
            continue
        if not isinstance(stored, dict):
            continue
        discovered = normalize_ledger(stored, stored.get("name") or ledger_path.stem)
        discovered["storageFile"] = ledger_path.name
        discovered_ledgers.append(discovered)
    return discovered_ledgers


def load_workspace():
    ensure_data_file()
    manifest = read_manifest()
    ledgers = discover_ledgers()

    if not ledgers and manifest["ledgers"]:
        save_workspace(manifest)
        ledgers = discover_ledgers()

    active_ledger_id = manifest.get("activeLedgerId")
    if active_ledger_id not in {ledger["id"] for ledger in ledgers}:
        active_ledger_id = ledgers[0]["id"] if ledgers else ""

    workspace = {
        "version": manifest["version"],
        "storageLayoutVersion": STORAGE_LAYOUT_VERSION,
        "activeLedgerId": active_ledger_id,
        "ledgers": ledgers,
    }

    manifest_needs_update = (
        manifest.get("activeLedgerId") != workspace["activeLedgerId"]
        or len(manifest.get("ledgers", [])) != len(workspace["ledgers"])
        or any(
            manifest_ledger.get("storageFile") != ledger.get("storageFile")
            or manifest_ledger.get("id") != ledger.get("id")
            for manifest_ledger, ledger in zip(manifest.get("ledgers", []), workspace["ledgers"])
        )
    )
    if manifest_needs_update:
        save_workspace(workspace)

    return workspace


def save_workspace(workspace):
    ensure_data_file()
    normalized = normalize_workspace(workspace if isinstance(workspace, dict) else {})

    existing_manifest = {}
    for ledger_meta in read_manifest().get("ledgers", []):
        if isinstance(ledger_meta, dict) and ledger_meta.get("id") and ledger_meta.get("storageFile"):
            existing_manifest[ledger_meta["id"]] = ledger_meta["storageFile"]

    used_files = set()
    manifest_ledgers = []
    for ledger in normalized["ledgers"]:
        storage_file = (
            ledger.get("storageFile")
            or existing_manifest.get(ledger["id"])
            or get_unique_storage_file(ledger["name"], ledger["id"], used_files)
        )
        used_files.add(storage_file)

        ledger_payload = {
            "id": ledger["id"],
            "name": ledger["name"],
            "storageFile": storage_file,
            "entries": ledger["entries"],
            "meta": ledger["meta"],
        }

        with (LEDGERS_DIR / storage_file).open("w", encoding="utf-8") as file:
            json.dump(ledger_payload, file, ensure_ascii=False, indent=2)

        manifest_ledgers.append(
            {
                "id": ledger["id"],
                "name": ledger["name"],
                "storageFile": storage_file,
                "entries": ledger["entries"],
                "meta": ledger["meta"],
            }
        )

    for ledger_path in LEDGERS_DIR.glob("*.json"):
        if ledger_path.name not in used_files:
            ledger_path.unlink()

    manifest_payload = {
        "version": normalized["version"],
        "storageLayoutVersion": STORAGE_LAYOUT_VERSION,
        "activeLedgerId": normalized["activeLedgerId"],
        "ledgers": manifest_ledgers,
    }
    with DATA_FILE.open("w", encoding="utf-8") as file:
        json.dump(manifest_payload, file, ensure_ascii=False, indent=2)


class LedgerHandler(SimpleHTTPRequestHandler):
    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=str(STATIC_DIR), **kwargs)

    def end_headers(self):
        self.send_header("Cache-Control", "no-store, no-cache, must-revalidate, max-age=0")
        self.send_header("Pragma", "no-cache")
        self.send_header("Expires", "0")
        super().end_headers()

    def _send_json(self, payload, status=HTTPStatus.OK):
        body = json.dumps(payload, ensure_ascii=False).encode("utf-8")
        self.send_response(status)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def _read_json_body(self):
        content_length = int(self.headers.get("Content-Length", "0"))
        raw = self.rfile.read(content_length) if content_length else b""
        return json.loads(raw.decode("utf-8") or "{}")

    def do_GET(self):
        path = urlparse(self.path).path
        if path == "/api/ledger":
            payload = load_workspace()
            self._send_json(payload)
            return
        if path in {"/", "/index.html"}:
            self.path = "/index.html"
        return super().do_GET()

    def do_POST(self):
        path = urlparse(self.path).path
        if path == "/api/restart":
            self._send_json({"ok": True, "message": "Server restarting."})
            threading.Thread(target=restart_server_process, args=(self.server,), daemon=True).start()
            return

        if path == "/api/shutdown":
            self._send_json({"ok": True, "message": "Server shutting down."})
            threading.Thread(target=self.server.shutdown, daemon=True).start()
            return

        if path != "/api/ledger":
            self._send_json({"error": "Not found"}, status=HTTPStatus.NOT_FOUND)
            return

        try:
            payload = self._read_json_body()
            if not isinstance(payload, dict):
                raise ValueError("Payload must be a JSON object.")
            save_workspace(payload)

            self._send_json({"ok": True})
        except json.JSONDecodeError:
            self._send_json(
                {"error": "Invalid JSON body."},
                status=HTTPStatus.BAD_REQUEST,
            )
        except ValueError as error:
            self._send_json({"error": str(error)}, status=HTTPStatus.BAD_REQUEST)


def restart_server_process(server):
    command = (
        f"sleep 1; "
        f"LEDGER_HOST={shlex.quote(HOST)} "
        f"LEDGER_PORT={shlex.quote(str(PORT))} "
        f"{shlex.quote(sys.executable)} {shlex.quote(str(BASE_DIR / 'server.py'))} "
        f">/dev/null 2>&1"
    )
    subprocess.Popen(
        ["/bin/sh", "-c", command],
        cwd=str(BASE_DIR),
        start_new_session=True,
    )
    time.sleep(0.1)
    server.shutdown()


def main():
    ensure_data_file()
    server = ThreadingHTTPServer((HOST, PORT), LedgerHandler)
    print(f"Ledger app running at http://{HOST}:{PORT}")
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        pass
    finally:
        server.server_close()


if __name__ == "__main__":
    main()
