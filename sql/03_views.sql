CREATE OR REPLACE VIEW v_student_result AS
SELECT s.student_id, s.student_name, s.section,
       r.total_marks, r.max_total, r.percentage, r.subjects_failed, r.subjects_absent,
       r.final_result, r.overall_grade, r.attendance_pct, r.low_attendance_flag, r.class_rank
FROM   student s JOIN student_result r ON r.student_id = s.student_id;

CREATE OR REPLACE VIEW v_low_attendance AS
SELECT student_id, student_name, section, attendance_pct, percentage, final_result
FROM   v_student_result
WHERE  low_attendance_flag = 'Y'
ORDER  BY attendance_pct;

CREATE OR REPLACE VIEW v_toppers AS
SELECT * FROM v_student_result WHERE class_rank <= 10 ORDER BY class_rank, student_id;

CREATE OR REPLACE VIEW v_class_pass_rate AS
SELECT section,
       COUNT(*)                                             AS students,
       SUM(CASE WHEN final_result = 'PASS' THEN 1 ELSE 0 END) AS passed,
       ROUND(100 * SUM(CASE WHEN final_result = 'PASS' THEN 1 ELSE 0 END) / COUNT(*), 2) AS pass_rate_pct
FROM   v_student_result
GROUP  BY section;

CREATE OR REPLACE VIEW v_subject_summary AS
SELECT sub.subject_code, sub.subject_name,
       ROUND(AVG(m.marks), 2) AS avg_marks,
       SUM(CASE WHEN m.is_absent = 'Y' THEN 1 ELSE 0 END) AS absent_count,
       SUM(CASE WHEN m.is_absent = 'Y' OR m.marks < sub.pass_marks THEN 1 ELSE 0 END) AS failed_count,
       COUNT(*) AS appeared_or_absent
FROM   marks m JOIN subject sub ON sub.subject_code = m.subject_code
GROUP  BY sub.subject_code, sub.subject_name;

-- Tie-aware rank comparison: RANK vs DENSE_RANK
CREATE OR REPLACE VIEW v_rank_compare AS
SELECT student_id, percentage,
       RANK()       OVER (ORDER BY percentage DESC) AS rank_with_gaps,
       DENSE_RANK() OVER (ORDER BY percentage DESC) AS rank_dense
FROM   student_result;
