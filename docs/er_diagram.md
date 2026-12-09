# Entity-Relationship Diagram

The Oracle schema (`sql/01_ddl.sql`) separates master dimensions (`STUDENT`, `SUBJECT`) from per-subject transactional tables (`MARKS`, `ATTENDANCE`) and the computed summary table (`STUDENT_RESULT`).

```mermaid
erDiagram
    STUDENT ||--o{ MARKS : has
    STUDENT ||--o{ ATTENDANCE : has
    STUDENT ||--|| STUDENT_RESULT : summarised_in
    SUBJECT ||--o{ MARKS : graded_in
    SUBJECT ||--o{ ATTENDANCE : tracked_in

    STUDENT {
        varchar2 student_id PK
        varchar2 student_name
        varchar2 section
    }
    SUBJECT {
        varchar2 subject_code PK
        varchar2 subject_name
        number max_marks
        number pass_marks
    }
    MARKS {
        varchar2 student_id PK,FK
        varchar2 subject_code PK,FK
        number marks
        char is_absent
    }
    ATTENDANCE {
        varchar2 student_id PK,FK
        varchar2 subject_code PK,FK
        number classes_held
        number classes_attended
    }
    STUDENT_RESULT {
        varchar2 student_id PK,FK
        number total_marks
        number max_total
        number percentage
        number subjects_failed
        number subjects_absent
        varchar2 final_result
        varchar2 overall_grade
        number attendance_pct
        char low_attendance_flag
        number class_rank
    }
```
