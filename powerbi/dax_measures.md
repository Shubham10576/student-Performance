# Power BI DAX Measures

These measures assume the data model uses `v_student_result` (or `student_summary_python.csv` when loading cleaned CSVs directly) and `marks`.

```DAX
Total Students = DISTINCTCOUNT(v_student_result[STUDENT_ID])
Students Passed = CALCULATE([Total Students], v_student_result[FINAL_RESULT] = "PASS")
Pass Rate % = DIVIDE([Students Passed], [Total Students])
Average Percentage = AVERAGE(v_student_result[PERCENTAGE])
Low Attendance Count = CALCULATE([Total Students], v_student_result[LOW_ATTENDANCE_FLAG] = "Y")
Avg Attendance % = AVERAGE(v_student_result[ATTENDANCE_PCT])
Absent Entries = CALCULATE(COUNTROWS(marks), marks[IS_ABSENT] = "Y")
Top Score = MAX(v_student_result[PERCENTAGE])
```

## Model Relationships (One-to-Many, Single Direction)

- `student[student_id]` -> `marks[student_id]`
- `student[student_id]` -> `attendance[student_id]`
- `subject[subject_code]` -> `marks[subject_code]`
- `subject[subject_code]` -> `attendance[subject_code]`
- `student[student_id]` -> `v_student_result[student_id]` (1:1 or 1:many depending on source)

## Dashboard Layout

1. **Overview**: KPI cards (`Total Students`, `Pass Rate %`, `Average Percentage`, `Low Attendance Count`), slicers (`Section`, `Final Result`, `Subject`), donut chart of `overall_grade` distribution.
2. **Class Results**: Clustered column chart of average marks by subject, pass rate by section, and a drill-down matrix (`Section` -> `Student`).
3. **Toppers**: Top 10 table ordered by `class_rank` (ties visible), bar chart of top 10 percentages, `Top Score` card.
4. **Attendance Risk**: Table sourced from `v_low_attendance`, scatter plot of `attendance_pct` (X) vs `percentage` (Y) with a constant reference line at `75`.
