import os, sys
from pathlib import Path
import oracledb
import pandas as pd

ROOT = Path(__file__).resolve().parents[1]
clean = ROOT / "data" / "clean"

conn = oracledb.connect(user=os.environ["ORA_USER"],
                        password=os.environ["ORA_PASSWORD"],
                        dsn=os.environ["ORA_DSN"])
cur = conn.cursor()

def none(v): return None if pd.isna(v) else v

st = pd.read_csv(clean / "students.csv", dtype=str)
cur.executemany("INSERT INTO student VALUES (:1,:2,:3)",
                [tuple(r) for r in st[["student_id", "student_name", "section"]].values.tolist()])

mk = pd.read_csv(clean / "marks.csv")
cur.executemany("INSERT INTO marks (student_id, subject_code, marks, is_absent) VALUES (:1,:2,:3,:4)",
                [(r.student_id, r.subject_code, none(r.marks), r.is_absent) for r in mk.itertuples()])

at = pd.read_csv(clean / "attendance.csv")
cur.executemany("INSERT INTO attendance VALUES (:1,:2,:3,:4)",
                [(r.student_id, r.subject_code, int(r.classes_held), int(r.classes_attended))
                 for r in at.itertuples()])
conn.commit()
for t in ("student", "marks", "attendance"):
    cur.execute(f"SELECT COUNT(*) FROM {t}")
    print(t, cur.fetchone()[0])
conn.close()
