import os, sys
from pathlib import Path
import oracledb
import pandas as pd

ROOT = Path(__file__).resolve().parents[1]
py = pd.read_csv(ROOT / "data/clean/student_summary_python.csv")

conn = oracledb.connect(user=os.environ["ORA_USER"], password=os.environ["ORA_PASSWORD"],
                        dsn=os.environ["ORA_DSN"])
ora = pd.read_sql("SELECT * FROM student_result", conn)
ora.columns = [c.lower() for c in ora.columns]
conn.close()

j = py.merge(ora, on="student_id", suffixes=("_py", "_ora"))
checks = {
    "student count": len(py) == len(ora),
    "pass count": (py.final_result == "PASS").sum() == (ora.final_result == "PASS").sum(),
    "percentage": (j.percentage_py - j.percentage_ora).abs().max() < 0.01,
    "grade": (j.overall_grade_py == j.overall_grade_ora).all(),
    "rank": (j.class_rank_py == j.class_rank_ora).all(),
    "low attendance count": (py.low_attendance_flag == "Y").sum() == (ora.low_attendance_flag == "Y").sum(),
}
for k, v in checks.items():
    print(f"{'OK  ' if v else 'FAIL'} {k}")
sys.exit(0 if all(checks.values()) else 1)
