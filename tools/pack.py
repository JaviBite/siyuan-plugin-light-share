"""Build the manual installation archive with the manifest's folder name."""
import json
from pathlib import Path
from zipfile import ZIP_DEFLATED, ZipFile

root = Path(__file__).resolve().parents[1]
plugin = json.loads((root / "plugin.json").read_text(encoding="utf-8"))["name"]
out = root / "dist" / (plugin + ".zip")
out.parent.mkdir(exist_ok=True)
files = ["plugin.json", "index.js", "index.css", "icon.png", "preview.png",
         "README.md", "LICENSE", "i18n/en_US.json", "i18n/zh_CN.json"]
with ZipFile(out, "w", ZIP_DEFLATED, compresslevel=9) as archive:
    for name in files:
        archive.write(root / name, f"{plugin}/{name}")
print(out)
