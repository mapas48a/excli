# CLI e2e verification

79/79 rows passed static or dynamic verification. Mode: fast. Static phase: 167s; dynamic phase: 61s; total: 244s.

The generator matrix scaffolds each valid architecture, language/module, and ORM stack, generates every component type, validates imports and syntax, and typechecks TypeScript stacks from a shared dependency cache. The full runtime matrix installs packages, builds, starts servers, checks health and CRUD persistence across restart, and runs generated tests.

| Package manager | Stack combo | Result | Seconds | Details |
| --- | --- | --- | ---: | --- |
| npm | generator-mvc-js-esm-none | STATIC | 8s | 14 component types checked |
| npm | generator-mvc-js-cjs-none | STATIC | 11s | 14 component types checked |
| npm | generator-mvc-js-esm-prisma | STATIC | 10s | 14 component types checked |
| npm | generator-mvc-js-cjs-prisma | STATIC | 10s | 14 component types checked |
| npm | generator-mvc-ts-esm-none | STATIC | 24s | 14 component types checked |
| npm | generator-mvc-js-esm-drizzle | STATIC | 10s | 14 component types checked |
| npm | generator-mvc-js-cjs-drizzle | STATIC | 13s | 14 component types checked |
| npm | generator-mvc-ts-esm-drizzle | STATIC | 25s | 14 component types checked |
| npm | generator-mvc-ts-esm-prisma | STATIC | 43s | 14 component types checked |
| npm | generator-mvc-ts-esm-typeorm | STATIC | 15s | 14 component types checked |
| npm | generator-mvc-js-esm-mongoose | STATIC | 8s | 14 component types checked |
| npm | generator-mvc-js-cjs-mongoose | STATIC | 11s | 14 component types checked |
| npm | generator-mvvm-ts-esm-none | STATIC | 12s | 14 component types checked |
| npm | generator-mvc-ts-esm-mongoose | STATIC | 23s | 14 component types checked |
| npm | generator-mvvm-js-esm-none | STATIC | 11s | 14 component types checked |
| npm | generator-mvvm-js-cjs-none | STATIC | 11s | 14 component types checked |
| npm | generator-mvvm-js-esm-prisma | STATIC | 13s | 14 component types checked |
| npm | generator-mvvm-js-cjs-prisma | STATIC | 13s | 14 component types checked |
| npm | generator-mvvm-ts-esm-prisma | STATIC | 18s | 14 component types checked |
| npm | generator-mvvm-ts-esm-drizzle | STATIC | 12s | 14 component types checked |
| npm | generator-mvvm-js-esm-drizzle | STATIC | 11s | 14 component types checked |
| npm | generator-mvvm-js-cjs-drizzle | STATIC | 11s | 14 component types checked |
| npm | generator-mvvm-ts-esm-typeorm | STATIC | 12s | 14 component types checked |
| npm | generator-mvvm-ts-esm-mongoose | STATIC | 13s | 14 component types checked |
| npm | generator-mvvm-js-esm-mongoose | STATIC | 12s | 14 component types checked |
| npm | generator-mvvm-js-cjs-mongoose | STATIC | 12s | 14 component types checked |
| npm | generator-sdd-ts-esm-none | STATIC | 12s | 14 component types checked |
| npm | generator-sdd-js-esm-none | STATIC | 13s | 14 component types checked |
| npm | generator-sdd-js-cjs-none | STATIC | 12s | 14 component types checked |
| npm | generator-sdd-js-esm-prisma | STATIC | 10s | 14 component types checked |
| npm | generator-sdd-ts-esm-prisma | STATIC | 12s | 14 component types checked |
| npm | generator-sdd-js-cjs-prisma | STATIC | 10s | 14 component types checked |
| npm | generator-sdd-ts-esm-drizzle | STATIC | 10s | 14 component types checked |
| npm | generator-sdd-js-esm-drizzle | STATIC | 9s | 14 component types checked |
| npm | generator-sdd-js-cjs-drizzle | STATIC | 11s | 14 component types checked |
| npm | generator-sdd-ts-esm-typeorm | STATIC | 11s | 14 component types checked |
| npm | generator-sdd-js-esm-mongoose | STATIC | 9s | 14 component types checked |
| npm | generator-sdd-ts-esm-mongoose | STATIC | 12s | 14 component types checked |
| npm | generator-sdd-js-cjs-mongoose | STATIC | 10s | 14 component types checked |
| npm | generator-layered-ts-esm-none | STATIC | 11s | 14 component types checked |
| npm | generator-layered-js-esm-none | STATIC | 9s | 14 component types checked |
| npm | generator-layered-js-cjs-none | STATIC | 10s | 14 component types checked |
| npm | generator-layered-ts-esm-prisma | STATIC | 11s | 14 component types checked |
| npm | generator-layered-js-cjs-prisma | STATIC | 8s | 14 component types checked |
| npm | generator-layered-js-esm-prisma | STATIC | 11s | 14 component types checked |
| npm | generator-layered-ts-esm-drizzle | STATIC | 10s | 14 component types checked |
| npm | generator-layered-js-esm-drizzle | STATIC | 11s | 14 component types checked |
| npm | generator-layered-js-cjs-drizzle | STATIC | 10s | 14 component types checked |
| npm | generator-layered-ts-esm-typeorm | STATIC | 11s | 14 component types checked |
| npm | generator-layered-ts-esm-mongoose | STATIC | 10s | 14 component types checked |
| npm | generator-layered-js-esm-mongoose | STATIC | 9s | 14 component types checked |
| npm | generator-layered-js-cjs-mongoose | STATIC | 9s | 14 component types checked |
| npm | mvc-ts-typeorm-sqlite | STATIC | 1s |  |
| npm | mvc-ts-drizzle-sqlite | STATIC | 1s |  |
| pnpm | mvvm-ts-none-memory | STATIC | 1s |  |
| npm | mvc-ts-mongoose-mongodb | STATIC | 1s |  |
| pnpm | mvvm-ts-prisma-sqlite | STATIC | 1s |  |
| pnpm | mvvm-ts-drizzle-sqlite | STATIC | 1s |  |
| pnpm | mvvm-ts-mongoose-mongodb | STATIC | 1s |  |
| pnpm | mvvm-ts-typeorm-sqlite | STATIC | 1s |  |
| bun | sdd-ts-prisma-sqlite | STATIC | 1s |  |
| bun | sdd-ts-none-memory | STATIC | 1s |  |
| bun | sdd-ts-drizzle-sqlite | STATIC | 1s |  |
| bun | sdd-ts-typeorm-sqlite | STATIC | 1s |  |
| npm | layered-ts-none-memory | STATIC | 1s |  |
| bun | sdd-ts-mongoose-mongodb | STATIC | 1s |  |
| npm | layered-ts-prisma-sqlite | STATIC | 1s |  |
| npm | layered-ts-drizzle-sqlite | STATIC | 1s |  |
| npm | layered-ts-typeorm-sqlite | STATIC | 1s |  |
| npm | layered-ts-mongoose-mongodb | STATIC | 1s |  |
| bun | mvc-js-cjs-none-memory | PASS | 6s |  |
| pnpm | mvc-js-esm-none-memory | PASS | 7s |  |
| npm | mvc-ts-none-memory | PASS | 12s |  |
| npm | mvc-ts-none-memory-joi | PASS | 12s |  |
| pnpm | mvc-ts-none-memory-class-validator | PASS | 11s |  |
| bun | mvc-js-cjs-mongoose-mongodb | PASS | 24s |  |
| npm | mvc-ts-prisma-sqlite | PASS | 42s |  |
| npm | compile-mvc-ts-none | PASS | 8s |  |
| npm | compile-layered-ts-drizzle | PASS | 12s |  |
