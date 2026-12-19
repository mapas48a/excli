# doctor
Purpose: report detected stack and actionable project problems.
Inputs/outputs: project -> text or JSON report.
Acceptance criteria:
1. AC-doctor-01: reports stack, entry, runtime versions, and problems in text and JSON.
2. AC-doctor-02: reports "compile needs Bun >= 1.5" when excli.json has compile true and Bun is missing or older.
Edge cases: no Express dependency is reported as a problem.
