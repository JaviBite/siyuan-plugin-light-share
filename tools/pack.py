"""Build both installation archives and the file list used to verify updates."""
import hashlib
import json
from pathlib import Path
from zipfile import ZIP_DEFLATED, ZipFile

root = Path(__file__).resolve().parents[1]
plugin = json.loads((root / "plugin.json").read_text(encoding="utf-8"))["name"]
out = root / "dist" / (plugin + ".zip")
out.parent.mkdir(exist_ok=True)
files = ["plugin.json", "index.js", "index.css", "icon.png", "preview.png",
         "README.md", "LICENSE", "i18n/en_US.json", "i18n/zh_CN.json"]
checksums = []
with ZipFile(out, "w", ZIP_DEFLATED, compresslevel=9) as archive, \
        ZipFile(out.parent / "package.zip", "w", ZIP_DEFLATED, compresslevel=9) as package:
    for name in sorted(files):
        data = (root / name).read_bytes()
        archive.writestr(f"{plugin}/{name}", data)
        package.writestr(name, data)
        checksums.append(f"{hashlib.sha256(data).hexdigest()}  {name}\n")
(out.parent / "SHA256SUMS").write_bytes("".join(checksums).encode("ascii"))
print(out)
