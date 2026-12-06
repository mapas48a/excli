# cli
Purpose: parse command line arguments, dispatch commands, and report errors.
Inputs/outputs: argv -> command behavior and exit status.
Acceptance criteria:
1. AC-cli-01: parses positional arguments and named flags without consuming later positionals.
2. AC-cli-02: handles aliases and negative flags.
Edge cases: unknown command and invalid flags produce concise errors without stack traces.
