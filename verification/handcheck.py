import sys
from pathlib import Path
import pandas as pd

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))
import config as C

s = pd.read_csv(ROOT / "data/clean/student_summary_python.csv")
m = pd.read_csv(ROOT / "data/clean/marks.csv")

must = []
must += s[s.subjects_absent > 0].student_id.head(3).tolist()
must += s[s.class_rank.duplicated(keep=False)].student_id.head(2).tolist()
must += s[s.low_attendance_flag == "Y"].student_id.head(3).tolist()
rest = s[~s.student_id.isin(must)].sample(20 - len(set(must)), random_state=C.SEED).student_id.tolist()
pick = list(dict.fromkeys(must + rest))[:20]

rows = []
for sid in pick:
    sm = m[m.student_id == sid].set_index("subject_code")
    r = s[s.student_id == sid].iloc[0]
    rows.append({
        "student_id": sid,
        **{c: ("AB" if sm.loc[c, "is_absent"] == "Y" else int(sm.loc[c, "marks"])) for c, _ in C.SUBJECTS},
        "python_percentage": r.percentage, "python_grade": r.overall_grade,
        "python_result": r.final_result,
        "MANUAL_percentage": "", "MANUAL_grade": "", "MATCH_Y_N": "",
    })
out = ROOT / "verification" / "handcheck_20_students.csv"
pd.DataFrame(rows).to_csv(out, index=False)
print("Written", out, "with", len(rows), "students. Fill the MANUAL_ columns by hand.")
