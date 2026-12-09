PASS_MARK = 40
MAX_MARKS = 100
ATTENDANCE_THRESHOLD = 75.0
SEED = 42
N_STUDENTS = 200
SECTIONS = ["A", "B", "C"]
SUBJECTS = [
    ("MAT101", "Mathematics"),
    ("PHY101", "Physics"),
    ("CHE101", "Chemistry"),
    ("ENG101", "English"),
    ("CSC101", "Computer Science"),
]
# Grade scale: (minimum percentage, grade), checked from the top down
GRADE_SCALE = [(90, "O"), (80, "A+"), (70, "A"), (60, "B"), (50, "C"), (40, "D"), (0, "F")]

# Oracle connection: set these as environment variables, do not hard-code passwords
# ORA_USER, ORA_PASSWORD, ORA_DSN   (example DSN: localhost:1521/XEPDB1)
