"""Local configuration of Jomox Librarian.

Machine-specific settings (folders) live in config.json at the project root.
That file is not versioned: see config.example.json. Missing keys use their
default value.
"""
from __future__ import annotations

import json
import os
from dataclasses import dataclass
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
CONFIG_FILE = ROOT / "config.json"

DEFAULTS = {
    "dataDir": "~/Documents/Jomox Librarian",
    "installDir": "/Applications",
}


@dataclass(frozen=True)
class Config:
    data_dir: Path        # database, Markdown note and .syx backups
    install_dir: Path     # where to install the app


def load() -> Config:
    values = dict(DEFAULTS)
    if CONFIG_FILE.exists():
        values.update(json.loads(CONFIG_FILE.read_text("utf-8")))
    if os.environ.get("SP_DATA_DIR"):  # one-off override, for tests
        values["dataDir"] = os.environ["SP_DATA_DIR"]
    path = lambda k: Path(values[k]).expanduser()
    return Config(path("dataDir"), path("installDir"))
