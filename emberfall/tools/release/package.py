"""Export the portable game and two self-contained ZIPs after running the JS build scripts."""
from pathlib import Path
import shutil
import sys
from zipfile import ZIP_DEFLATED, ZIP_STORED, ZipFile, ZipInfo

ROOT = Path(__file__).resolve().parents[2]
PACK = ROOT / "tools" / "release"
WEB = ROOT / "dist"
BUILD = ROOT / "build"
DATA = {".woff2", ".webp", ".png", ".mp3", ".jpg"}
SOURCES = [
    "index.html", ".gitignore", ".prettierrc.json", ".prettierignore",
    "package.json", "package-lock.json", "tsconfig.json", "vite.config.ts", "README.md",
]
DIRECTORIES = ["src", "tests", "public", "tools", "server"]
IGNORED = {"node_modules", ".git", "__pycache__", ".DS_Store", "test-results"}


def add(archive: ZipFile, name: str, content: bytes):
    # A stable timestamp keeps archives of unchanged builds identical.
    entry = ZipInfo(name, (2026, 1, 1, 0, 0, 0))
    entry.create_system = 3
    entry.external_attr = 0o100644 << 16
    entry.compress_type = ZIP_STORED if Path(name).suffix in DATA else ZIP_DEFLATED
    archive.writestr(entry, content)


def add_tree(archive: ZipFile, root: Path, prefix: str):
    for path in sorted(root.rglob("*")):
        relative = path.relative_to(root)
        if (set(relative.parts) & IGNORED or path.is_symlink() or not path.is_file()
                or path.suffix in {".pyc", ".log", ".tmp"}):
            continue
        add(archive, prefix + relative.as_posix(), path.read_bytes())


def main():
    target = Path(sys.argv[1]).resolve() if len(sys.argv) > 1 else BUILD / "release"
    if any(target.is_relative_to(ROOT / subdir) for subdir in [*DIRECTORIES, "dist"]):
        raise SystemExit("Choose a directory outside the packaged source and web trees.")
    for path in (WEB / "index.html", BUILD / "party.cjs", BUILD / "Emberfall.html"):
        if not path.is_file():
            raise SystemExit("Run npm run build, npm run bundle:server and npm run offline first.")
    target.mkdir(exist_ok=True, parents=True)
    with ZipFile(target / "Emberfall-source.zip", "w") as archive:
        for filename in SOURCES:
            add(archive, "emberfall/" + filename, (ROOT / filename).read_bytes())
        for group in DIRECTORIES:
            add_tree(archive, ROOT / group, f"emberfall/{group}/")
    folder = "Emberfall-server/"
    with ZipFile(target / "Emberfall-server.zip", "w") as archive:
        for filename in ["开始游戏.txt", "启动联机.cmd"]:
            text = (PACK / filename).read_text(encoding="utf-8").replace("\n", "\r\n")
            add(archive, folder + filename, text.encode("utf-8-sig" if filename.endswith(".txt") else "ascii"))
        guide = (ROOT / "README.md").read_text(encoding="utf-8").split("## 项目结构")[0]
        add(archive, folder + "README.md", guide.encode("utf-8"))
        add(archive, folder + "party.cjs", (BUILD / "party.cjs").read_bytes())
        add_tree(archive, WEB, folder + "dist/")
    if target != BUILD:
        shutil.copyfile(BUILD / "Emberfall.html", target / "Emberfall.html")
    print("Exported game, server and source to", target)


if __name__ == "__main__":
    main()
