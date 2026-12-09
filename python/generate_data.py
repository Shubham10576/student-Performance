import sys, random
from pathlib import Path
import numpy as np
import pandas as pd

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
import config as C

rng = np.random.default_rng(C.SEED)
random.seed(C.SEED)
raw = Path(__file__).resolve().parents[1] / "data" / "raw"
raw.mkdir(parents=True, exist_ok=True)

# ---- students ----
ids = [f"S{1000 + i}" for i in range(C.N_STUDENTS)]
first = ["Aarav","Vivaan","Aditya","Diya","Ananya","Ishaan","Kavya","Rohan","Meera","Arjun",
         "Saanvi","Karan","Priya","Neha","Rahul","Sneha","Vikram","Pooja","Amit","Riya"]
last = ["Sharma","Verma","Gupta","Reddy","Nair","Iyer","Patel","Singh","Das","Khan"]
students = pd.DataFrame({
    "student_id": ids,
    "student_name": [f"{random.choice(first)} {random.choice(last)}" for _ in ids],
    "section": [C.SECTIONS[i % len(C.SECTIONS)] for i in range(C.N_STUDENTS)],
})

# ---- attendance (per student per subject) ----
base_att = np.clip(rng.normal(82, 11, C.N_STUDENTS), 40, 100)
att_rows, mark_rows = [], []
ability = rng.normal(0, 1, C.N_STUDENTS)
for i, sid in enumerate(ids):
    for code, _ in C.SUBJECTS:
        held = int(rng.integers(40, 46))
        attended = int(np.clip(round(held * (base_att[i] + rng.normal(0, 4)) / 100), 0, held))
        att_rows.append((sid, code, held, attended))
        # marks depend on ability and attendance
        mean = 58 + 10 * ability[i] + 0.25 * (base_att[i] - 80)
        m = int(np.clip(round(rng.normal(mean, 9)), 0, 100))
        mark_rows.append((sid, code, m))

attendance = pd.DataFrame(att_rows, columns=["student_id","subject_code","classes_held","classes_attended"])
marks = pd.DataFrame(mark_rows, columns=["student_id","subject_code","marks"])
marks["marks"] = marks["marks"].astype(object)

# ---- inject edge cases ----
# 1. Absent marks (written as "AB", "ab", or blank)
absent_idx = rng.choice(marks.index, 14, replace=False)
for n, idx in enumerate(absent_idx):
    marks.at[idx, "marks"] = ["AB", "ab", ""][n % 3]

# 2. Guaranteed rank tie: copy one student's marks onto another student (same section not required)
a, b = ids[10], ids[11]
for code, _ in C.SUBJECTS:
    v = marks[(marks.student_id == a) & (marks.subject_code == code)]["marks"].iloc[0]
    marks.loc[(marks.student_id == b) & (marks.subject_code == code), "marks"] = v

# 3. Duplicate marks rows
marks = pd.concat([marks, marks.sample(5, random_state=1)], ignore_index=True)

# 4. Messy IDs: leading/trailing spaces and lowercase
for idx in rng.choice(marks.index, 6, replace=False):
    marks.at[idx, "student_id"] = " " + str(marks.at[idx, "student_id"]).lower() + " "

# 5. Student present in marks but missing from attendance (orphan)
orphan = ids[-1]
attendance = attendance[attendance.student_id != orphan]

# 6. Out-of-range mark
marks.at[marks.index[3], "marks"] = 105

students.to_csv(raw / "students.csv", index=False)
marks.to_csv(raw / "marks.csv", index=False)
attendance.to_csv(raw / "attendance.csv", index=False)
print("Raw data written:", len(students), "students,", len(marks), "marks rows,", len(attendance), "attendance rows")
