# Insights Summary

Based on the cleaned cohort of 200 students (`SEED = 42`, `data/clean/student_summary_python.csv` and `data/clean/marks.csv`):

1. **Overall Performance and Attendance Correlation**
   - Across the 200 students, **127 passed (63.5%)** and **73 failed (36.5%)**, with a class mean percentage of **57.4%** and a top score of **87.8%** (`S1048`, Rahul Gupta, Section A). No student reached the `90%+` (`O`) band; the top 5 students earned `A+`.
   - Average attendance across the 199 students with attendance records is **81.27%**. Pearson correlation between `attendance_pct` and overall `percentage` is positive (**r = 0.1255**), reflecting that higher attendance nudges scores upward while individual academic ability remains the larger driver.

2. **Low-Attendance Cohort (< 75%)**
   - **56 of 200 students (28.0%)** fall below the 75% attendance threshold.
   - Their pass rate is **62.50%** (35 of 56 passed), compared with **63.89%** (92 of 144 passed) among students at or above 75% attendance. Even where students manage to scrape above 40 in all subjects, low attendance clusters many of them near the lower `C`/`D`/`F` border and flags them in `v_low_attendance` for early faculty intervention.

3. **Subject-Level Bottlenecks (English & Computer Science)**
   - **English (`ENG101`)** recorded the highest failure count (**31 failures**, including **8 absences** out of 15 total `is_absent = 'Y'` rows across all subjects), even though its mean score among non-absent entries (`58.09`) is slightly above Chemistry (`57.61`) and Computer Science (`57.21`).
   - **Computer Science (`CSC101`)** had the lowest mean score (**57.21**) and the second-highest failure count (**24 failures**, 1 absence), followed by **Physics (`PHY101`)** with **23 failures** (3 absences, mean `59.48`).
   - **Mathematics (`MAT101`)** was the strongest overall subject by pass count with only **15 failures** (1 absence, mean `58.96`).

4. **Section-Wise Comparison**
   - **Section C** leads with a **68.18% pass rate** (45 / 66 passed, avg `57.79%`, avg attendance `81.33%`).
   - **Section A** (41 / 67 passed, **61.19%**, avg `57.02%`) and **Section B** (41 / 67 passed, **61.19%**, avg `57.38%`) are tied at the bottom on pass rate, though Section B has slightly lower average attendance (`80.80%` vs `81.68%` in Section A) and includes the orphan attendance case (`S1199`).

5. **Rank Ties**
   - Because total marks are out of 500 (so percentages step in increments of `0.2`), **114 students share a rank** with at least one peer. The injected tie between `S1010` and `S1011` both lands at `71.4%` (`class_rank = 25`, grade `A`), skipping rank `26` under `RANK()` semantics.
