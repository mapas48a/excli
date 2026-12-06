# CLI verification report

## Commands

- `bun run typecheck` — passed
- `bun run check:specs` — passed (9 module specs; all acceptance criteria map to tests)
- `bun run check:arch` — passed
- `bun run test` — passed (47 tests)
- `bun run build` — passed
- `bun run pack:smoke` — passed (packed CLI runs through `npm exec`)
- `bun run e2e` — passed (30 clean project runs)
- Registry check — every dependency version in `src/modules/catalog/versions.ts` resolved with `npm view <pkg>@<version> version`

## E2E matrix

Each row installed the packed CLI and generated project with the listed package manager, installed project dependencies, typechecked, ran generated tests and build, booted the server and checked `/health`, `/users`, and 404 behavior, then exercised component generation and idempotent route wiring. ORM rows also POST a user and verify the same ID appears in two later GET requests; Mongoose uses a MongoDB memory server in tests and E2E.

| Package manager | Combo | Result |
| --- | --- | --- |
| npm | rest-mvc-ts-zod | PASS |
| npm | rest-mvvm-ts-prisma | PASS |
| npm | rest-sdd-ts-drizzle-valibot | PASS |
| npm | api-layered-ts-typeorm-joi | PASS |
| npm | mongo-mvc-ts-mongoose-class-validator | PASS |
| npm | rest-mvc-js-esm-none | PASS |
| npm | rest-mvvm-js-esm-valibot | PASS |
| npm | rest-sdd-js-esm-joi | PASS |
| npm | api-layered-js-esm | PASS |
| npm | rest-mvc-js-cjs-zod | PASS |
| pnpm | rest-mvc-ts-zod | PASS |
| pnpm | rest-mvvm-ts-prisma | PASS |
| pnpm | rest-sdd-ts-drizzle-valibot | PASS |
| pnpm | api-layered-ts-typeorm-joi | PASS |
| pnpm | mongo-mvc-ts-mongoose-class-validator | PASS |
| pnpm | rest-mvc-js-esm-none | PASS |
| pnpm | rest-mvvm-js-esm-valibot | PASS |
| pnpm | rest-sdd-js-esm-joi | PASS |
| pnpm | api-layered-js-esm | PASS |
| pnpm | rest-mvc-js-cjs-zod | PASS |
| bun | rest-mvc-ts-zod | PASS |
| bun | rest-mvvm-ts-prisma | PASS |
| bun | rest-sdd-ts-drizzle-valibot | PASS |
| bun | api-layered-ts-typeorm-joi | PASS |
| bun | mongo-mvc-ts-mongoose-class-validator | PASS |
| bun | rest-mvc-js-esm-none | PASS |
| bun | rest-mvvm-js-esm-valibot | PASS |
| bun | rest-sdd-js-esm-joi | PASS |
| bun | api-layered-js-esm | PASS |
| bun | rest-mvc-js-cjs-zod | PASS |

## Known gaps

The sample users repository uses the selected ORM for Prisma, Drizzle, TypeORM, and Mongoose; Prisma and Drizzle use SQLite by default and generated scripts create their schema before dev, test, and start. Mongoose requires a reachable MongoDB server at runtime; generated `docker-compose.yml` provides a local MongoDB service and startup reports how to configure it when the connection fails.
