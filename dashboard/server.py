"""Local HTTP server for the Student Performance and Attendance Dashboard."""

import csv
import json
import mimetypes
import os
import sys
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import urlparse

ROOT = Path(__file__).resolve().parents[1]
STATIC_DIR = Path(__file__).resolve().parent / "static"
CLEAN_DIR = ROOT / "data" / "clean"

sys.path.insert(0, str(ROOT))
import config as C


def _read_csv(path: Path) -> list[dict]:
    with path.open("r", encoding="utf-8", newline="") as f:
        return list(csv.DictReader(f))


def _to_float(val, default=None):
    if val is None or val == "":
        return default
    try:
        return float(val)
    except ValueError:
        return default


def _to_int(val, default=0):
    if val is None or val == "":
        return default
    try:
        return int(float(val))
    except ValueError:
        return default


def load_dashboard_payload() -> dict:
    """Load cleaned CSV data and metadata matching the Oracle views."""
    summary_rows = _read_csv(CLEAN_DIR / "student_summary_python.csv")
    marks_rows = _read_csv(CLEAN_DIR / "marks.csv")
    att_rows = _read_csv(CLEAN_DIR / "attendance.csv")

    subject_names = dict(C.SUBJECTS)
    students = []
    for r in summary_rows:
        students.append({
            "student_id": r["student_id"],
            "student_name": r["student_name"],
            "section": r["section"],
            "total_marks": _to_float(r["total_marks"], 0.0),
            "max_total": _to_int(r["max_total"], 500),
            "percentage": _to_float(r["percentage"], 0.0),
            "subjects_failed": _to_int(r["subjects_failed"], 0),
            "subjects_absent": _to_int(r["subjects_absent"], 0),
            "final_result": r["final_result"],
            "overall_grade": r["overall_grade"],
            "attendance_pct": _to_float(r["attendance_pct"], None),
            "low_attendance_flag": r["low_attendance_flag"],
            "class_rank": _to_int(r["class_rank"], 0),
            "held": _to_int(r["held"], 0),
            "attended": _to_int(r["attended"], 0),
        })

    marks = []
    for r in marks_rows:
        marks.append({
            "student_id": r["student_id"],
            "subject_code": r["subject_code"],
            "subject_name": subject_names.get(r["subject_code"], r["subject_code"]),
            "marks": _to_float(r["marks"], None),
            "is_absent": r["is_absent"],
        })

    attendance = []
    for r in att_rows:
        held = _to_int(r["classes_held"], 0)
        attended = _to_int(r["classes_attended"], 0)
        attendance.append({
            "student_id": r["student_id"],
            "subject_code": r["subject_code"],
            "classes_held": held,
            "classes_attended": attended,
            "attendance_pct": round(attended / held * 100, 2) if held else None,
        })

    return {
        "config": {
            "pass_mark": C.PASS_MARK,
            "max_marks": C.MAX_MARKS,
            "attendance_threshold": C.ATTENDANCE_THRESHOLD,
            "sections": C.SECTIONS,
            "subjects": [{"code": code, "name": name} for code, name in C.SUBJECTS],
            "grade_order": [g for _, g in C.GRADE_SCALE],
        },
        "students": students,
        "marks": marks,
        "attendance": attendance,
    }


class DashboardHandler(BaseHTTPRequestHandler):
    def log_message(self, format, *args):
        # Keep console output quiet except for startup banner.
        pass

    def _send_json(self, payload: dict, status: int = 200):
        body = json.dumps(payload).encode("utf-8")
        self.send_response(status)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(body)))
        self.send_header("Cache-Control", "no-store")
        self.end_headers()
        self.wfile.write(body)

    def _send_file(self, path: Path):
        if not path.is_file():
            self.send_error(404, "Not found")
            return
        mime, _ = mimetypes.guess_type(str(path))
        data = path.read_bytes()
        self.send_response(200)
        self.send_header("Content-Type", f"{mime or 'application/octet-stream'}; charset=utf-8")
        self.send_header("Content-Length", str(len(data)))
        self.end_headers()
        self.wfile.write(data)

    def do_GET(self):
        parsed = urlparse(self.path)
        if parsed.path == "/api/dashboard":
            self._send_json(load_dashboard_payload())
            return

        rel = parsed.path.lstrip("/") or "index.html"
        target = (STATIC_DIR / rel).resolve()
        if not str(target).startswith(str(STATIC_DIR.resolve())):
            self.send_error(403, "Forbidden")
            return
        if target.is_dir():
            target = target / "index.html"
        self._send_file(target)


def main():
    port = int(os.environ.get("PORT", "8050"))
    server = ThreadingHTTPServer(("127.0.0.1", port), DashboardHandler)
    print(f"Student Performance Dashboard running at http://localhost:{port}")
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        print("\nStopping server.")
        server.server_close()


if __name__ == "__main__":
    main()
