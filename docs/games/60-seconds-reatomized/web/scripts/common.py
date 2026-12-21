"""Paths and input helpers. Everything is local to the project directory."""
import hashlib
import json
from pathlib import Path
import re
import sys, os
import zipfile

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / '.deps'))
PACKAGE = Path(os.environ.get('APK_PATH', ROOT / 'original/app.bin'))
WORK = Path(os.environ.get('UNITY_CACHE', ROOT / '.work'))
WORK.mkdir(exist_ok=True)
ASSETS = ROOT / 'assets'
DATA = ROOT / 'data'
UNITY = 'assets/bin/Data/'
META = UNITY + 'Managed/Metadata/global-metadata.dat'
ARM = 'lib/arm64-v8a/libil2cpp.so'


def dump(path, obj, pretty=True):
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(json.dumps(obj, ensure_ascii=False, indent=2 if pretty else None,
                               separators=None if pretty else (',', ':')) + '\n', encoding='utf-8')


def read(path):
    return json.loads(path.read_text(encoding='utf-8'))


def digest(path):
    with path.open('rb') as f:
        return hashlib.file_digest(f, 'sha256').hexdigest()


def unity_files(z):
    """Yield each serialized file once, joining Unity's split pieces in numeric order."""
    names = set(z.namelist())
    for name in sorted(names):
        if not name.startswith(UNITY):
            continue
        base = name[len(UNITY):]
        if base.endswith('.split0'):
            base = base[:-7]
            parts = []
            while (part := UNITY + base + '.split' + str(len(parts))) in names:
                parts.append(part)
        elif re.fullmatch(r'level\d+|[a-f0-9]{32}|sharedassets\d+\.assets|globalgamemanagers(?:.assets)?|resources.assets|unity default resources|Resources/unity_builtin_extra', base):
            parts = [name]
        else:
            continue
        yield base, parts, b''.join(z.read(p) for p in parts)


def safe_name(name):
    return re.sub(r'[^\w.-]+', '_', name).strip('._') or 'unnamed'
