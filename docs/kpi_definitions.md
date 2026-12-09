# KPI Definitions and Business Rules

## Core Business Rules

- **Subjects & Max Marks:** 5 subjects per student (`MAT101`, `PHY101`, `CHE101`, `ENG101`, `CSC101`), each out of `100`.
- **Subject Pass Mark:** `40` out of `100`.
- **Absent Handling (`AB`):** Absent is not recorded as `0`. It is stored as `NULL` in `marks` with `is_absent = 'Y'`, contributes `0` to `total_marks`, and counts as a failed subject.
- **Overall Pass Rule:** A student gets `PASS` only if all 5 subjects have marks `>= 40` and `subjects_absent = 0`. Any failed or absent subject forces `final_result = 'FAIL'` and `overall_grade = 'F'`.
- **Percentage:** `ROUND(total_marks / max_total * 100, 2)`.
- **Grade Scale (applied only when `subjects_failed = 0`):**
  - `>= 90`: `O`
  - `80` to `< 90`: `A+`
  - `70` to `< 80`: `A`
  - `60` to `< 70`: `B`
  - `50` to `< 60`: `C`
  - `40` to `< 50`: `D`
  - `< 40` or any failed subject: `F`
- **Attendance Threshold:** `75.0%` (`ATTENDANCE_THRESHOLD` in `config.py`). Students with `attendance_pct < 75` receive `low_attendance_flag = 'Y'`.
- **Class Rank:** Standard competition ranking (`RANK()`), descending by `percentage`. Tied students share the same rank and the next rank is skipped (e.g., `1, 2, 2, 4`).

## KPI Formulas

| KPI | Definition / Formula | Source |
|---|---|---|
| Total Students | Distinct count of `student_id` | `v_student_result` |
| Students Passed | Count of students with `final_result = 'PASS'` | `v_student_result` |
| Pass Rate % | `Students Passed / Total Students` | `v_class_pass_rate` / DAX |
| Average Percentage | Mean of `percentage` across selected students | `v_student_result` |
| Low Attendance Count | Count of students with `low_attendance_flag = 'Y'` (`attendance_pct < 75`) | `v_low_attendance` |
| Avg Attendance % | Mean of `attendance_pct` across students with attendance records | `v_student_result` |
| Absent Entries | Count of rows in `marks` where `is_absent = 'Y'` | `marks` |
| Top Score | Maximum `percentage` in selection | `v_student_result` |
