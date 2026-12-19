# catalog
Purpose: enumerate layer IDs, presets, and package versions.
Inputs/outputs: none -> typed catalog.
Acceptance criteria:
1. AC-catalog-01: every preset resolves to valid existing layer directories.
2. AC-catalog-02: exposes supported choices and package versions.
3. AC-catalog-03: automatically discovers a valid new template folder.
4. AC-catalog-04: validates template metadata and stack combinations.
5. AC-catalog-05: the excli version written into scaffolded projects equals the package version.
Edge cases: unknown layer names are rejected.
