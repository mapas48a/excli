# cli
Purpose: parse command line arguments, dispatch commands, and report errors.
Inputs/outputs: argv -> command behavior and exit status.
Acceptance criteria:
1. AC-cli-01: parses positional arguments and named flags without consuming later positionals.
2. AC-cli-02: handles aliases and negative flags.
3. AC-cli-05: `new --compile` opts in; without a TTY or the flag it is off.
4. AC-cli-06: the wizard asks about the standalone binary, defaulting to no, only when `--compile` is absent.
Edge cases: unknown command and invalid flags produce concise errors without stack traces.
