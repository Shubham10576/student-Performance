# Student Performance and Attendance Dashboard

Merges fragmented student marks and attendance CSVs, cleans edge cases in Python, grades students in Oracle PL/SQL (`sp_compute_results`), reconciles Python vs Oracle outputs, and presents class performance, toppers, and attendance risk in Power BI and a local web dashboard.

## Project Structure

```
.
├── config.py                     # Central thresholds, subjects, grade scale
├── data/
│   ├── raw/                      # Generated messy CSVs (students, marks, attendance)
│   └── clean/                    # Cleaned CSVs + student_summary_python.csv
├── python/
│   ├── generate_data.py          # Synthetic cohort + injected edge cases
│   ├── clean_data.py             # Deduplication, ID cleanup, Python reference grading
│   └── load_to_oracle.py         # Bulk loader into Oracle tables
├── sql/
│   ├── 01_ddl.sql                # Schema + subject seed data
│   ├── 02_grade_procedure.sql    # fn_grade & sp_compute_results
│   └── 03_views.sql              # Dashboard & reconciliation views
├── verification/
│   ├── handcheck.py              # Samples 20 students for manual verification
│   ├── handcheck_20_students.csv # 20/20 verified manual vs Python checks
│   └── reconcile.py              # Compares Python summary against Oracle STUDENT_RESULT
├── powerbi/
│   └── dax_measures.md           # DAX measures & 4-page Power BI spec
├── dashboard/
│   ├── server.py                 # Local HTTP server (no extra framework required)
│   └── static/                   # Hand-built HTML/CSS/JS faculty dashboard
├── docs/
│   ├── kpi_definitions.md
│   ├── data_quality_report.md
│   ├── er_diagram.md
│   └── insights_summary.md
└── demo/
```

## Quick Start

1. **Generate & clean data**
   ```bash
   python python/generate_data.py
   python python/clean_data.py
   python verification/handcheck.py
   ```
2. **Oracle load & grading** (when connected to Oracle 19c+/XE):
   ```bash
   # Run sql/01_ddl.sql in SQLcl / SQL Developer
   set ORA_USER=your_user
   set ORA_PASSWORD=your_password
   set ORA_DSN=localhost:1521/XEPDB1
   python python/load_to_oracle.py
   # Run sql/02_grade_procedure.sql and sql/03_views.sql
   python verification/reconcile.py
   ```
3. **Launch local dashboard**
   ```bash
   python dashboard/server.py
   # Opens on http://localhost:8050
   ```
4. **Live GitHub Pages Deployment**
   - Workflow: `.github/workflows/deploy-pages.yml` builds the static bundle via `python dashboard/build_static.py _site`.
   - Public URL (after enabling **Settings -> Pages -> Source: GitHub Actions**): `https://shubham10576.github.io/student-Performance/`

