"""Repackage the art and recording projects, preserving the original contents."""
import sys
from pathlib import Path
from zipfile import ZipFile, ZipInfo

base = Path(sys.argv[1])
with ZipFile(base / 'Emberfall-Running-Complete.zip') as source:
    for package, prefixes in [('artwork', ('artwork/',)), ('video-projects', ('video-project/', 'comparison-project/'))]:
        with ZipFile(base / f'Emberfall-{package}.zip', 'w') as dst:
            for name in sorted(source.namelist()):
                rel = name.removeprefix('Emberfall-Running/')
                if rel.startswith(prefixes) and not name.endswith('/'):
                    info = ZipInfo(rel, (2026, 12, 12, 0, 0, 0))
                    info.external_attr = 0o100644 << 16
                    dst.writestr(info, source.read(name))
