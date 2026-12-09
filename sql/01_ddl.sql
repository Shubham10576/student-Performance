BEGIN
  FOR t IN (SELECT table_name FROM user_tables
            WHERE table_name IN ('STUDENT_RESULT','ATTENDANCE','MARKS','SUBJECT','STUDENT')) LOOP
    EXECUTE IMMEDIATE 'DROP TABLE ' || t.table_name || ' CASCADE CONSTRAINTS PURGE';
  END LOOP;
END;
/

CREATE TABLE student (
  student_id    VARCHAR2(10)  PRIMARY KEY,
  student_name  VARCHAR2(100) NOT NULL,
  section       VARCHAR2(2)   NOT NULL
);

CREATE TABLE subject (
  subject_code  VARCHAR2(10) PRIMARY KEY,
  subject_name  VARCHAR2(60) NOT NULL,
  max_marks     NUMBER(3)    DEFAULT 100 NOT NULL,
  pass_marks    NUMBER(3)    DEFAULT 40  NOT NULL
);

CREATE TABLE marks (
  student_id    VARCHAR2(10) NOT NULL REFERENCES student(student_id),
  subject_code  VARCHAR2(10) NOT NULL REFERENCES subject(subject_code),
  marks         NUMBER(5,2),                       -- NULL when absent
  is_absent     CHAR(1) DEFAULT 'N' NOT NULL CHECK (is_absent IN ('Y','N')),
  CONSTRAINT pk_marks PRIMARY KEY (student_id, subject_code)
);

CREATE TABLE attendance (
  student_id        VARCHAR2(10) NOT NULL REFERENCES student(student_id),
  subject_code      VARCHAR2(10) NOT NULL REFERENCES subject(subject_code),
  classes_held      NUMBER(4) NOT NULL,
  classes_attended  NUMBER(4) NOT NULL,
  CONSTRAINT pk_att PRIMARY KEY (student_id, subject_code),
  CONSTRAINT ck_att CHECK (classes_attended <= classes_held)
);

CREATE TABLE student_result (
  student_id           VARCHAR2(10) PRIMARY KEY REFERENCES student(student_id),
  total_marks          NUMBER(6,2),
  max_total            NUMBER(6),
  percentage           NUMBER(5,2),
  subjects_failed      NUMBER(2),
  subjects_absent      NUMBER(2),
  final_result         VARCHAR2(4),
  overall_grade        VARCHAR2(2),
  attendance_pct       NUMBER(5,2),
  low_attendance_flag  CHAR(1),
  class_rank           NUMBER(4)
);

INSERT INTO subject VALUES ('MAT101','Mathematics',100,40);
INSERT INTO subject VALUES ('PHY101','Physics',100,40);
INSERT INTO subject VALUES ('CHE101','Chemistry',100,40);
INSERT INTO subject VALUES ('ENG101','English',100,40);
INSERT INTO subject VALUES ('CSC101','Computer Science',100,40);
COMMIT;
