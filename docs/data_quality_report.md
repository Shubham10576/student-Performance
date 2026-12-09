# Data Quality Report

| Check | Count |
|---|---|
| Messy student IDs (spaces/lowercase) fixed in marks | 6 |
| Absent marks (AB / blank) converted to NULL + flag | 14 |
| Duplicate marks rows removed | 5 |
| Out-of-range marks (set to NULL and flagged is_absent=Y, needs review) | 1 |
| Students with marks but no attendance record | 1 |

Students after cleaning: 200
Pass count (Python): 127
Low-attendance students (Python): 56
Rank ties (students sharing a rank): 114

## Notes and Known Limitations

- **Orphan student (`S1199`, Neha Khan, Section B):** Exists in `students.csv` and `marks.csv` (all 5 subjects), but has zero rows in `attendance.csv`. Both Python (`NaN`) and Oracle (`NULL`) leave `attendance_pct` blank, and comparisons against the 75% threshold evaluate to false, so `low_attendance_flag` is `'N'`. Attendance records for `S1199` should be collected from the department register before final sign-off.
- **Out-of-range mark (`105`):** One mark row exceeded the maximum of `100` (`105`). Rather than clipping to `100`, `clean_data.py` sets it to `NULL` with `is_absent = 'Y'` so the student does not receive an inflated pass/grade until the raw score sheet is re-checked. That brings total `is_absent = 'Y'` entries in `data/clean/marks.csv` to 15 (14 original `AB`/`ab`/blank + 1 flagged out-of-range entry).
