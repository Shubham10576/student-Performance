"""Build a static bundle (HTML/CSS/JS + dashboard.json) for GitHub Pages."""

import json
import shutil
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
STATIC_DIR = Path(__file__).resolve().parent / "static"
sys.path.insert(0, str(Path(__file__).resolve().parent))
from server import load_dashboard_payload


def build(out_dir: Path):
    if out_dir.exists():
        shutil.rmtree(out_dir)
    shutil.copytree(STATIC_DIR, out_dir)
    (out_dir / ".nojekyll").write_text("", encoding="utf-8")
    payload = load_dashboard_payload()
    (out_dir / "dashboard.json").write_text(json.dumps(payload), encoding="utf-8")
    print(f"Static dashboard built in {out_dir} ({len(payload['students'])} students)")


if __name__ == "__main__":
    target = Path(sys.argv[1]) if len(sys.argv) > 1 else ROOT / "_site"
    build(target.resolve())
