CREATE OR REPLACE FUNCTION fn_grade (p_pct NUMBER, p_failed NUMBER) RETURN VARCHAR2 IS
BEGIN
  IF p_failed > 0 THEN RETURN 'F'; END IF;
  RETURN CASE
    WHEN p_pct >= 90 THEN 'O'
    WHEN p_pct >= 80 THEN 'A+'
    WHEN p_pct >= 70 THEN 'A'
    WHEN p_pct >= 60 THEN 'B'
    WHEN p_pct >= 50 THEN 'C'
    WHEN p_pct >= 40 THEN 'D'
    ELSE 'F'
  END;
END fn_grade;
/

CREATE OR REPLACE PROCEDURE sp_compute_results (p_att_threshold IN NUMBER DEFAULT 75) IS
BEGIN
  DELETE FROM student_result;

  FOR r IN (
    SELECT s.student_id,
           SUM(NVL(m.marks, 0))                                              AS total_marks,
           SUM(sub.max_marks)                                                AS max_total,
           SUM(CASE WHEN m.is_absent = 'Y' OR m.marks < sub.pass_marks
                    THEN 1 ELSE 0 END)                                       AS subjects_failed,
           SUM(CASE WHEN m.is_absent = 'Y' THEN 1 ELSE 0 END)                AS subjects_absent
    FROM   student s
    JOIN   marks   m   ON m.student_id   = s.student_id
    JOIN   subject sub ON sub.subject_code = m.subject_code
    GROUP  BY s.student_id
  ) LOOP
    DECLARE
      v_pct  NUMBER(5,2) := ROUND(r.total_marks / r.max_total * 100, 2);
      v_att  NUMBER(5,2);
    BEGIN
      SELECT ROUND(SUM(classes_attended) / NULLIF(SUM(classes_held), 0) * 100, 2)
      INTO   v_att
      FROM   attendance
      WHERE  student_id = r.student_id;

      INSERT INTO student_result
        (student_id, total_marks, max_total, percentage, subjects_failed, subjects_absent,
         final_result, overall_grade, attendance_pct, low_attendance_flag)
      VALUES
        (r.student_id, r.total_marks, r.max_total, v_pct, r.subjects_failed, r.subjects_absent,
         CASE WHEN r.subjects_failed = 0 THEN 'PASS' ELSE 'FAIL' END,
         fn_grade(v_pct, r.subjects_failed),
         v_att,
         CASE WHEN v_att < p_att_threshold THEN 'Y' ELSE 'N' END);
    END;
  END LOOP;

  -- Rank with ties: RANK() gives 1,2,2,4
  MERGE INTO student_result t
  USING (SELECT student_id, RANK() OVER (ORDER BY percentage DESC) AS rk FROM student_result) x
  ON (t.student_id = x.student_id)
  WHEN MATCHED THEN UPDATE SET t.class_rank = x.rk;

  COMMIT;
END sp_compute_results;
/

BEGIN sp_compute_results(75); END;
/
