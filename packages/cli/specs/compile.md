# compile
Purpose: build a detected Express project as a standalone Bun executable.
Acceptance criteria:
1. AC-compile-01: plans bun build --compile --aot using an Express server entry and default output bin/server(.exe).
2. AC-compile-02: rejects missing/non-Express projects, missing entries, and Bun below 1.5 with actionable errors.
3. AC-compile-03: plans Prisma generation before build, supports outfile, no-aot, target, and Bun passthrough; target requires no-aot.
4. AC-compile-04: dry-run prints commands without execution; executor streams output and propagates exit status.
5. AC-compile-05: success reports binary path/size, ORM schema hint, and cwd resolution note.
6. AC-compile-06: generated TypeScript and JavaScript middleware maps numeric 4xx status/statusCode errors to 400 Invalid request.
7. AC-compile-07: CLI wiring exposes compile in root help and documents its command flags.
8. AC-compile-08: success gives ORM-specific preparation guidance for TypeORM and Mongoose.
