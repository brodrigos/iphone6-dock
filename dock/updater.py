"""Self-update from GitHub releases."""

from __future__ import annotations

import hashlib
import io
import json
import os
import shutil
import subprocess
import sys
import tarfile
import tempfile
import time
import urllib.error
import urllib.request
from pathlib import Path

from . import APP_DIR, read_version

REPO = os.environ.get("DOCK_GITHUB_REPO", "brodrigos/iphone6-dock")
API_LATEST = f"https://api.github.com/repos/{REPO}/releases/latest"
ASSET_NAME = "iphone6-dock.tar.gz"
INSTALLED_FILE = APP_DIR / ".installed_release"
UPDATE_ITEMS = ("dock", "web", "deploy", "scripts", "requirements.txt", "VERSION")

# Only these top-level entries are replaced. Config, .venv, .git and HANDOFF.md stay.


def _get(url: str, timeout: int = 20) -> bytes:
    req = urllib.request.Request(url, headers={"User-Agent": f"iphone6-dock/{read_version()}"})
    with urllib.request.urlopen(req, timeout=timeout) as resp:
        return resp.read()


def latest_release() -> dict:
    data = json.loads(_get(API_LATEST).decode("utf-8"))
    assets = [
        {"name": a.get("name"), "url": a.get("browser_download_url"), "size": a.get("size")}
        for a in data.get("assets", [])
    ]
    return {
        "tag": data.get("tag_name") or "",
        "name": data.get("name") or "",
        "published_at": data.get("published_at") or "",
        "notes": data.get("body") or "",
        "assets": assets,
    }


def installed_tag() -> str:
    try:
        return INSTALLED_FILE.read_text(encoding="utf-8").strip()
    except OSError:
        return ""


def pending_update(release: dict | None = None) -> dict:
    release = release or latest_release()
    current = installed_tag()
    latest = release.get("tag", "")
    return {
        "current": current or f"v{read_version()}",
        "latest": latest,
        "available": bool(latest) and latest != current,
        "release": release,
    }


def _safe_extract(archive: bytes, target: Path) -> None:
    with tarfile.open(fileobj=io.BytesIO(archive), mode="r:gz") as tar:
        root = target.resolve()
        for member in tar.getmembers():
            name = member.name
            while name.startswith("./"):
                name = name[2:]
            if not name or name == ".":
                continue
            if name.startswith("/") or ".." in Path(name).parts:
                raise RuntimeError(f"Caminho invalido no pacote: {member.name}")
            dest = (target / name).resolve()
            if not str(dest).startswith(str(root) + os.sep) and dest != root:
                raise RuntimeError(f"Caminho invalido no pacote: {member.name}")
            if member.issym() or member.islnk() or member.isdev():
                raise RuntimeError(f"Entrada invalida no pacote: {member.name}")
        try:
            tar.extractall(target, filter="data")
        except TypeError:
            tar.extractall(target)
        except tarfile.TarError as exc:
            raise RuntimeError(f"Pacote invalido: {exc}") from exc


def _install_from_dir(src_root: Path) -> None:
    backup = APP_DIR / ".update-backup"
    if backup.exists():
        shutil.rmtree(backup)
    backup.mkdir(parents=True, exist_ok=True)
    # Backup old files first, so a failed copy can roll back.
    for item in UPDATE_ITEMS:
        src = APP_DIR / item
        if src.exists():
            dst = backup / item
            dst.parent.mkdir(parents=True, exist_ok=True)
            if src.is_dir():
                shutil.copytree(src, dst)
            else:
                shutil.copy2(src, dst)
    try:
        for item in UPDATE_ITEMS:
            new = src_root / item
            if not new.exists():
                continue
            dest = APP_DIR / item
            if dest.is_dir():
                shutil.rmtree(dest)
            elif dest.exists():
                dest.unlink()
            if new.is_dir():
                shutil.copytree(new, dest)
            else:
                shutil.copy2(new, dest)
    except Exception:
        for item in UPDATE_ITEMS:
            old = backup / item
            dest = APP_DIR / item
            if old.exists():
                if dest.is_dir():
                    shutil.rmtree(dest)
                elif dest.exists():
                    dest.unlink()
                if old.is_dir():
                    shutil.copytree(old, dest)
                else:
                    shutil.copy2(old, dest)
        raise
    finally:
        shutil.rmtree(backup, ignore_errors=True)


def _install_deps() -> None:
    req = APP_DIR / "requirements.txt"
    venv_pip = APP_DIR / ".venv" / "bin" / "pip"
    if not req.exists() or not venv_pip.exists():
        return
    subprocess.run(
        [str(venv_pip), "install", "--quiet", "--disable-pip-version-check", "-r", str(req)],
        cwd=str(APP_DIR),
        timeout=180,
        check=False,
    )


def _restart_service() -> bool:
    if os.environ.get("DOCK_NO_RESTART") == "1":
        return False
    if not shutil.which("systemctl"):
        return False
    try:
        unit = os.environ.get("DOCK_SERVICE", "iphone6-dock.service")
        res = subprocess.run(["systemctl", "--user", "restart", unit], timeout=30, check=False)
        return res.returncode == 0
    except (OSError, subprocess.SubprocessError):
        return False


def update(force: bool = False) -> dict:
    result = {"updated": False, "restarted": False, "message": ""}
    info = pending_update()
    if not info["available"] and not force:
        result["message"] = f"Ja esta na versao mais recente ({info['current']})."
        return result
    release = info["release"]
    tag = release["tag"]
    asset = next((a for a in release["assets"] if a["name"] == ASSET_NAME), None)
    if not asset:
        result["message"] = f"Release {tag} sem o arquivo {ASSET_NAME}."
        return result
    archive = _get(asset["url"], timeout=60)
    sha_asset = next((a for a in release["assets"] if a["name"] == ASSET_NAME + ".sha256"), None)
    if sha_asset:
        expected = _get(sha_asset["url"]).decode("utf-8").split()[0].strip().lower()
        actual = hashlib.sha256(archive).hexdigest().lower()
        if expected and expected != actual:
            raise RuntimeError("Falha na verificacao SHA-256 do pacote.")
    staging = Path(tempfile.mkdtemp(prefix="iphone6-dock-update-"))
    try:
        _safe_extract(archive, staging)
        candidates = [p for p in staging.iterdir() if (p / "dock").is_dir()]
        if candidates:
            src_root = candidates[0]
        elif (staging / "dock").is_dir():
            src_root = staging
        else:
            raise RuntimeError("Pacote invalido: pasta dock/ nao encontrada.")
        _install_from_dir(src_root)
    finally:
        shutil.rmtree(staging, ignore_errors=True)
    INSTALLED_FILE.write_text(tag + "\n", encoding="utf-8")
    _install_deps()
    result["updated"] = True
    result["restarted"] = _restart_service()
    result["tag"] = tag
    result["message"] = f"Atualizado para {tag} em {time.strftime('%Y-%m-%d %H:%M:%S')}."
    return result


def _log(message: str) -> None:
    try:
        data_dir = Path(os.environ.get("DOCK_CONFIG_DIR", str(Path.home() / ".config" / "iphone6-dock")))
        data_dir.mkdir(parents=True, exist_ok=True)
        with open(data_dir / "update.log", "a", encoding="utf-8") as fh:
            fh.write(f"{time.strftime('%Y-%m-%d %H:%M:%S')} {message}\n")
    except OSError:
        pass


def main(argv: list[str]) -> int:
    force = "--force" in argv
    check_only = "--check" in argv
    try:
        if check_only:
            info = pending_update()
            print(json.dumps({k: v for k, v in info.items() if k != "release"}, ensure_ascii=False))
            return 0
        res = update(force=force)
        _log(res["message"])
        print(res["message"])
        return 0
    except (urllib.error.URLError, TimeoutError, OSError, RuntimeError, ValueError) as exc:
        msg = f"Falha na atualizacao: {exc}"
        _log(msg)
        print(msg, file=sys.stderr)
        return 1
