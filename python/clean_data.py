import sys
from pathlib import Path
import numpy as np
import pandas as pd

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))
import config as C

raw, clean, docs = ROOT / "data/raw", ROOT / "data/clean", ROOT / "docs"
clean.mkdir(parents=True, exist_ok=True)
docs.mkdir(parents=True, exist_ok=True)
issues = []

students = pd.read_csv(raw / "students.csv", dtype=str)
marks = pd.read_csv(raw / "marks.csv", dtype=str)
att = pd.read_csv(raw / "attendance.csv")

# --- standardise IDs ---
def norm(s): return s.astype(str).str.strip().str.upper()
n_messy = (marks.student_id != norm(marks.student_id)).sum()
marks["student_id"] = norm(marks.student_id)
students["student_id"] = norm(students.student_id)
att["student_id"] = norm(att.student_id)
issues.append(("Messy student IDs (spaces/lowercase) fixed in marks", int(n_messy)))

# --- absent handling ---
raw_marks = marks["marks"].fillna("").astype(str).str.strip().str.upper()
marks["is_absent"] = np.where(raw_marks.isin(["AB", ""]), "Y", "N")
marks["marks"] = pd.to_numeric(raw_marks.where(marks["is_absent"] == "N"), errors="coerce")
issues.append(("Absent marks (AB / blank) converted to NULL + flag", int((marks.is_absent == "Y").sum())))

# --- duplicates ---
before = len(marks)
marks = marks.drop_duplicates(subset=["student_id", "subject_code"], keep="first")
issues.append(("Duplicate marks rows removed", before - len(marks)))

# --- range check ---
bad = marks["marks"].gt(C.MAX_MARKS) | marks["marks"].lt(0)
issues.append(("Out-of-range marks (set to NULL and flagged is_absent=Y, needs review)", int(bad.sum())))
marks.loc[bad, "marks"] = np.nan
marks.loc[bad, "is_absent"] = "Y"   # conservative: treated as no valid mark

# --- orphans ---
no_att = sorted(set(marks.student_id) - set(att.student_id))
issues.append(("Students with marks but no attendance record", len(no_att)))
att = att.drop_duplicates(subset=["student_id", "subject_code"])

# --- merge ---
merged = marks.merge(att, on=["student_id", "subject_code"], how="left")
merged = merged.merge(students, on="student_id", how="left")
merged["max_marks"] = C.MAX_MARKS
merged["subject_failed"] = ((merged.is_absent == "Y") | (merged.marks < C.PASS_MARK)).astype(int)

# --- student-level summary (independent Python calculation) ---
def grade_of(p):
    for lo, g in C.GRADE_SCALE:
        if p >= lo: return g

g = merged.groupby("student_id")
summary = pd.DataFrame({
    "total_marks": g["marks"].sum(min_count=0).fillna(0),
    "max_total": g["max_marks"].sum(),
    "subjects_failed": g["subject_failed"].sum(),
    "subjects_absent": g["is_absent"].apply(lambda s: (s == "Y").sum()),
    "held": g["classes_held"].sum(min_count=1),
    "attended": g["classes_attended"].sum(min_count=1),
}).reset_index()
summary["percentage"] = (summary.total_marks / summary.max_total * 100).round(2)
summary["attendance_pct"] = (summary.attended / summary.held * 100).round(2)
summary["final_result"] = np.where(summary.subjects_failed == 0, "PASS", "FAIL")
summary["overall_grade"] = [
    "F" if f > 0 else grade_of(p) for f, p in zip(summary.subjects_failed, summary.percentage)
]
summary["low_attendance_flag"] = np.where(summary.attendance_pct < C.ATTENDANCE_THRESHOLD, "Y", "N")
summary["class_rank"] = summary.percentage.rank(method="min", ascending=False).astype(int)
summary = summary.merge(students, on="student_id", how="left")

# --- write outputs ---
students.to_csv(clean / "students.csv", index=False)
marks[["student_id", "subject_code", "marks", "is_absent"]].to_csv(clean / "marks.csv", index=False)
att.to_csv(clean / "attendance.csv", index=False)
summary.to_csv(clean / "student_summary_python.csv", index=False)

# --- data quality report ---
lines = ["# Data Quality Report", "", "| Check | Count |", "|---|---|"]
lines += [f"| {k} | {v} |" for k, v in issues]
lines += ["", f"Students after cleaning: {len(summary)}",
          f"Pass count (Python): {(summary.final_result == 'PASS').sum()}",
          f"Low-attendance students (Python): {(summary.low_attendance_flag == 'Y').sum()}",
          f"Rank ties (students sharing a rank): {summary.class_rank.duplicated(keep=False).sum()}"]
(docs / "data_quality_report.md").write_text("\n".join(lines), encoding="utf-8")
print("\n".join(lines))
