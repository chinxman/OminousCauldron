"""Copy the shared browser extension into the Firefox folder."""

import json
import shutil
from pathlib import Path

chrome = Path(__file__).resolve().parent
firefox = chrome.parent / "firefox"
manifest = json.loads((chrome / "manifest.json").read_text(encoding="utf-8"))
manifest["background"] = {"scripts": [manifest["background"]["service_worker"]]}
manifest["browser_specific_settings"] = {
    "gecko": {
        "id": "ominouscauldron@chinxman",
        "strict_min_version": "142.0",
        "data_collection_permissions": {"required": ["none"]},
    }
}

firefox.mkdir(exist_ok=True)
for name in ("background.js", "popup.html", "popup.css", "popup.js", "runner.js", *manifest["icons"].values()):
    destination = firefox / name
    destination.parent.mkdir(parents=True, exist_ok=True)
    shutil.copyfile(chrome / name, destination)

(firefox / "manifest.json").write_text(json.dumps(manifest, indent=2) + "\n", encoding="utf-8")
