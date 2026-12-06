# CLI e2e verification

200/200 rows passed static or dynamic verification. Mode: full. Static phase: 249s; dynamic phase: 720s; total: 991s.

Timing comparison: the previous sequential full run took 2h36m (coordinator measurement); the optimized --fast run completed in 126s on 2026-12-06. This full run records its own elapsed time above.

Dynamic rows installed dependencies from a shared cache, tested the HTTP server, verified POST/GET persistence across restart, generated components, and ran generated tests. Static rows checked bare imports, local source syntax, generated file width, ORM config paths, and TypeScript typechecking for each unique TS source hash.

| Package manager | Stack combo | Result | Seconds | Details |
| --- | --- | --- | ---: | --- |
| npm | generator-mvc-js-esm-none | STATIC | 8s | 14 component types checked |
| npm | generator-mvc-js-cjs-none | STATIC | 11s | 14 component types checked |
| npm | generator-mvc-js-esm-prisma | STATIC | 10s | 14 component types checked |
| npm | generator-mvc-js-cjs-prisma | STATIC | 11s | 14 component types checked |
| npm | generator-mvc-ts-esm-none | STATIC | 23s | 14 component types checked |
| npm | generator-mvc-js-esm-drizzle | STATIC | 8s | 14 component types checked |
| npm | generator-mvc-js-cjs-drizzle | STATIC | 11s | 14 component types checked |
| npm | generator-mvc-ts-esm-prisma | STATIC | 40s | 14 component types checked |
| npm | generator-mvc-ts-esm-drizzle | STATIC | 22s | 14 component types checked |
| npm | generator-mvc-ts-esm-typeorm | STATIC | 14s | 14 component types checked |
| npm | generator-mvc-js-esm-mongoose | STATIC | 8s | 14 component types checked |
| npm | generator-mvc-js-cjs-mongoose | STATIC | 11s | 14 component types checked |
| npm | generator-mvvm-ts-esm-none | STATIC | 12s | 14 component types checked |
| npm | generator-mvc-ts-esm-mongoose | STATIC | 23s | 14 component types checked |
| npm | generator-mvvm-js-esm-none | STATIC | 12s | 14 component types checked |
| npm | generator-mvvm-js-cjs-none | STATIC | 12s | 14 component types checked |
| npm | generator-mvvm-js-esm-prisma | STATIC | 13s | 14 component types checked |
| npm | generator-mvvm-js-cjs-prisma | STATIC | 14s | 14 component types checked |
| npm | generator-mvvm-ts-esm-prisma | STATIC | 17s | 14 component types checked |
| npm | generator-mvvm-ts-esm-drizzle | STATIC | 13s | 14 component types checked |
| npm | generator-mvvm-js-esm-drizzle | STATIC | 11s | 14 component types checked |
| npm | generator-mvvm-js-cjs-drizzle | STATIC | 10s | 14 component types checked |
| npm | generator-mvvm-ts-esm-typeorm | STATIC | 12s | 14 component types checked |
| npm | generator-mvvm-js-esm-mongoose | STATIC | 12s | 14 component types checked |
| npm | generator-mvvm-ts-esm-mongoose | STATIC | 16s | 14 component types checked |
| npm | generator-mvvm-js-cjs-mongoose | STATIC | 12s | 14 component types checked |
| npm | generator-sdd-ts-esm-none | STATIC | 13s | 14 component types checked |
| npm | generator-sdd-js-esm-none | STATIC | 10s | 14 component types checked |
| npm | generator-sdd-js-cjs-none | STATIC | 12s | 14 component types checked |
| npm | generator-sdd-js-esm-prisma | STATIC | 9s | 14 component types checked |
| npm | generator-sdd-ts-esm-prisma | STATIC | 12s | 14 component types checked |
| npm | generator-sdd-js-cjs-prisma | STATIC | 10s | 14 component types checked |
| npm | generator-sdd-ts-esm-drizzle | STATIC | 10s | 14 component types checked |
| npm | generator-sdd-js-esm-drizzle | STATIC | 9s | 14 component types checked |
| npm | generator-sdd-js-cjs-drizzle | STATIC | 10s | 14 component types checked |
| npm | generator-sdd-ts-esm-typeorm | STATIC | 10s | 14 component types checked |
| npm | generator-sdd-js-esm-mongoose | STATIC | 9s | 14 component types checked |
| npm | generator-sdd-ts-esm-mongoose | STATIC | 13s | 14 component types checked |
| npm | generator-sdd-js-cjs-mongoose | STATIC | 9s | 14 component types checked |
| npm | generator-layered-ts-esm-none | STATIC | 10s | 14 component types checked |
| npm | generator-layered-js-esm-none | STATIC | 9s | 14 component types checked |
| npm | generator-layered-js-cjs-none | STATIC | 10s | 14 component types checked |
| npm | generator-layered-ts-esm-prisma | STATIC | 10s | 14 component types checked |
| npm | generator-layered-js-esm-prisma | STATIC | 9s | 14 component types checked |
| npm | generator-layered-js-cjs-prisma | STATIC | 10s | 14 component types checked |
| npm | generator-layered-ts-esm-drizzle | STATIC | 10s | 14 component types checked |
| npm | generator-layered-js-esm-drizzle | STATIC | 10s | 14 component types checked |
| npm | generator-layered-js-cjs-drizzle | STATIC | 10s | 14 component types checked |
| npm | generator-layered-ts-esm-typeorm | STATIC | 9s | 14 component types checked |
| npm | generator-layered-js-esm-mongoose | STATIC | 8s | 14 component types checked |
| npm | generator-layered-js-cjs-mongoose | STATIC | 9s | 14 component types checked |
| npm | generator-layered-ts-esm-mongoose | STATIC | 13s | 14 component types checked |
| pnpm | mvc-ts-none-memory-class-validator | STATIC | 5s |  |
| npm | mvc-ts-none-memory-joi | STATIC | 7s |  |
| pnpm | mvc-ts-typeorm-sqlite-class-validator | STATIC | 14s |  |
| npm | mvc-ts-typeorm-sqlite-joi | STATIC | 19s |  |
| npm | mvc-ts-drizzle-sqlite-class-validator | STATIC | 21s |  |
| bun | mvvm-ts-none-memory-class-validator | STATIC | 6s |  |
| pnpm | mvvm-ts-none-memory-joi | STATIC | 9s |  |
| npm | mvc-ts-mongoose-mongodb-joi | STATIC | 28s |  |
| pnpm | mvvm-ts-drizzle-sqlite-class-validator | STATIC | 11s |  |
| pnpm | mvc-ts-mongoose-mongodb-class-validator | STATIC | 20s |  |
| pnpm | mvvm-ts-typeorm-sqlite-joi | STATIC | 10s |  |
| bun | sdd-ts-none-memory-joi | STATIC | 3s |  |
| bun | mvvm-ts-typeorm-sqlite-class-validator | STATIC | 7s |  |
| bun | sdd-ts-drizzle-sqlite-class-validator | STATIC | 6s |  |
| bun | mvvm-ts-mongoose-mongodb-class-validator | STATIC | 14s |  |
| bun | sdd-ts-typeorm-sqlite-joi | STATIC | 6s |  |
| pnpm | mvvm-ts-mongoose-mongodb-joi | STATIC | 18s |  |
| npm | sdd-ts-none-memory-class-validator | STATIC | 17s |  |
| npm | layered-ts-none-memory-joi | STATIC | 4s |  |
| bun | sdd-ts-mongoose-mongodb-joi | STATIC | 12s |  |
| pnpm | layered-ts-none-memory-class-validator | STATIC | 6s |  |
| npm | layered-ts-drizzle-sqlite-class-validator | STATIC | 3s |  |
| npm | sdd-ts-typeorm-sqlite-class-validator | STATIC | 20s |  |
| npm | layered-ts-typeorm-sqlite-joi | STATIC | 4s |  |
| pnpm | layered-ts-typeorm-sqlite-class-validator | STATIC | 7s |  |
| npm | layered-ts-mongoose-mongodb-joi | STATIC | 13s |  |
| npm | sdd-ts-mongoose-mongodb-class-validator | STATIC | 30s |  |
| pnpm | layered-ts-mongoose-mongodb-class-validator | STATIC | 13s |  |
| bun | mvc-js-cjs-none-memory | PASS | 9s |  |
| pnpm | mvc-js-esm-none-memory | PASS | 12s |  |
| npm | mvc-ts-none-memory | PASS | 17s |  |
| bun | mvc-js-cjs-prisma-sqlite | PASS | 41s |  |
| pnpm | mvc-js-esm-prisma-sqlite | PASS | 48s |  |
| npm | mvc-ts-prisma-sqlite | PASS | 69s |  |
| npm | mvc-ts-prisma-postgres | PASS | 64s |  |
| pnpm | mvc-js-esm-prisma-postgres | PASS | 33s |  |
| bun | mvc-js-cjs-prisma-postgres | PASS | 34s |  |
| pnpm | mvc-js-esm-prisma-mysql | PASS | 35s |  |
| bun | mvc-js-cjs-prisma-mysql | PASS | 35s |  |
| npm | mvc-ts-prisma-mysql | PASS | 71s |  |
| npm | mvc-ts-prisma-mongodb | PASS | 56s |  |
| pnpm | mvc-js-esm-prisma-mongodb | PASS | 35s |  |
| bun | mvc-js-cjs-prisma-mongodb | PASS | 33s |  |
| bun | mvc-js-cjs-drizzle-sqlite | PASS | 10s |  |
| pnpm | mvc-js-esm-drizzle-sqlite | PASS | 16s |  |
| npm | mvc-ts-drizzle-sqlite | PASS | 29s |  |
| bun | mvc-js-cjs-drizzle-postgres | PASS | 12s |  |
| pnpm | mvc-js-esm-drizzle-postgres | PASS | 16s |  |
| npm | mvc-ts-drizzle-postgres | PASS | 30s |  |
| bun | mvc-js-cjs-drizzle-mysql | PASS | 13s |  |
| pnpm | mvc-js-esm-drizzle-mysql | PASS | 17s |  |
| npm | mvc-ts-drizzle-mysql | PASS | 29s |  |
| bun | mvc-ts-typeorm-mysql | PASS | 9s |  |
| pnpm | mvc-ts-typeorm-postgres | PASS | 13s |  |
| npm | mvc-ts-typeorm-sqlite | PASS | 20s |  |
| pnpm | mvc-js-esm-mongoose-mongodb | PASS | 11s |  |
| pnpm | mvvm-ts-none-memory | PASS | 9s |  |
| bun | mvc-js-cjs-mongoose-mongodb | PASS | 12s |  |
| bun | mvvm-js-esm-none-memory | PASS | 7s |  |
| npm | mvvm-js-cjs-none-memory | PASS | 10s |  |
| npm | mvc-ts-mongoose-mongodb | PASS | 26s |  |
| bun | mvvm-js-esm-prisma-sqlite | PASS | 34s |  |
| pnpm | mvvm-ts-prisma-sqlite | PASS | 44s |  |
| pnpm | mvvm-ts-prisma-postgres | PASS | 42s |  |
| npm | mvvm-js-cjs-prisma-sqlite | PASS | 44s |  |
| bun | mvvm-js-esm-prisma-postgres | PASS | 34s |  |
| bun | mvvm-js-esm-prisma-mysql | PASS | 36s |  |
| pnpm | mvvm-ts-prisma-mysql | PASS | 42s |  |
| npm | mvvm-js-cjs-prisma-postgres | PASS | 50s |  |
| bun | mvvm-js-esm-prisma-mongodb | PASS | 22s |  |
| npm | mvvm-js-cjs-prisma-mysql | PASS | 46s |  |
| pnpm | mvvm-ts-prisma-mongodb | PASS | 43s |  |
| bun | mvvm-js-esm-drizzle-sqlite | PASS | 14s |  |
| pnpm | mvvm-ts-drizzle-sqlite | PASS | 19s |  |
| npm | mvvm-js-cjs-prisma-mongodb | PASS | 43s |  |
| bun | mvvm-js-esm-drizzle-postgres | PASS | 14s |  |
| pnpm | mvvm-ts-drizzle-postgres | PASS | 21s |  |
| npm | mvvm-js-cjs-drizzle-sqlite | PASS | 23s |  |
| npm | mvvm-js-cjs-drizzle-postgres | PASS | 24s |  |
| pnpm | mvvm-ts-drizzle-mysql | PASS | 19s |  |
| bun | mvvm-js-esm-drizzle-mysql | PASS | 14s |  |
| pnpm | mvvm-ts-typeorm-sqlite | PASS | 11s |  |
| bun | mvvm-ts-typeorm-postgres | PASS | 11s |  |
| npm | mvvm-js-cjs-drizzle-mysql | PASS | 24s |  |
| bun | mvvm-js-esm-mongoose-mongodb | PASS | 12s |  |
| npm | mvvm-ts-typeorm-mysql | PASS | 23s |  |
| pnpm | mvvm-ts-mongoose-mongodb | PASS | 20s |  |
| npm | mvvm-js-cjs-mongoose-mongodb | PASS | 17s |  |
| bun | sdd-ts-none-memory | PASS | 6s |  |
| pnpm | sdd-js-cjs-none-memory | PASS | 6s |  |
| npm | sdd-js-esm-none-memory | PASS | 10s |  |
| pnpm | sdd-js-cjs-prisma-sqlite | PASS | 30s |  |
| bun | sdd-ts-prisma-sqlite | PASS | 36s |  |
| bun | sdd-ts-prisma-postgres | PASS | 31s |  |
| npm | sdd-js-esm-prisma-sqlite | PASS | 48s |  |
| bun | sdd-ts-prisma-mysql | PASS | 30s |  |
| pnpm | sdd-js-cjs-prisma-postgres | PASS | 38s |  |
| npm | sdd-js-esm-prisma-postgres | PASS | 48s |  |
| npm | sdd-js-esm-prisma-mysql | PASS | 48s |  |
| pnpm | sdd-js-cjs-prisma-mysql | PASS | 35s |  |
| npm | sdd-js-esm-prisma-mongodb | PASS | 22s |  |
| bun | sdd-ts-prisma-mongodb | PASS | 36s |  |
| bun | sdd-ts-drizzle-sqlite | PASS | 17s |  |
| pnpm | sdd-js-cjs-drizzle-sqlite | PASS | 14s |  |
| pnpm | sdd-js-cjs-prisma-mongodb | PASS | 33s |  |
| npm | sdd-js-esm-drizzle-sqlite | PASS | 29s |  |
| bun | sdd-ts-drizzle-postgres | PASS | 17s |  |
| pnpm | sdd-js-cjs-drizzle-postgres | PASS | 15s |  |
| bun | sdd-ts-drizzle-mysql | PASS | 17s |  |
| npm | sdd-js-esm-drizzle-postgres | PASS | 25s |  |
| pnpm | sdd-js-cjs-drizzle-mysql | PASS | 14s |  |
| bun | sdd-ts-typeorm-sqlite | PASS | 11s |  |
| npm | sdd-js-esm-drizzle-mysql | PASS | 25s |  |
| pnpm | sdd-ts-typeorm-mysql | PASS | 13s |  |
| npm | sdd-ts-typeorm-postgres | PASS | 22s |  |
| bun | sdd-ts-mongoose-mongodb | PASS | 15s |  |
| npm | sdd-js-esm-mongoose-mongodb | PASS | 17s |  |
| npm | layered-ts-none-memory | PASS | 9s |  |
| pnpm | layered-js-esm-none-memory | PASS | 7s |  |
| pnpm | sdd-js-cjs-mongoose-mongodb | PASS | 10s |  |
| bun | layered-js-cjs-none-memory | PASS | 5s |  |
| bun | layered-js-cjs-prisma-sqlite | PASS | 21s |  |
| npm | layered-ts-prisma-sqlite | PASS | 25s |  |
| pnpm | layered-js-esm-prisma-sqlite | PASS | 28s |  |
| npm | layered-ts-prisma-postgres | PASS | 27s |  |
| bun | layered-js-cjs-prisma-postgres | PASS | 21s |  |
| pnpm | layered-js-esm-prisma-postgres | PASS | 29s |  |
| npm | layered-ts-prisma-mysql | PASS | 25s |  |
| pnpm | layered-js-esm-prisma-mysql | PASS | 27s |  |
| bun | layered-js-cjs-prisma-mysql | PASS | 21s |  |
| npm | layered-ts-prisma-mongodb | PASS | 25s |  |
| bun | layered-js-cjs-prisma-mongodb | PASS | 19s |  |
| pnpm | layered-js-esm-prisma-mongodb | PASS | 29s |  |
| npm | layered-ts-drizzle-sqlite | PASS | 15s |  |
| bun | layered-js-cjs-drizzle-sqlite | PASS | 10s |  |
| pnpm | layered-js-esm-drizzle-sqlite | PASS | 15s |  |
| pnpm | layered-js-esm-drizzle-postgres | PASS | 16s |  |
| npm | layered-ts-drizzle-postgres | PASS | 17s |  |
| bun | layered-js-cjs-drizzle-postgres | PASS | 12s |  |
| npm | layered-ts-drizzle-mysql | PASS | 16s |  |
| npm | layered-ts-typeorm-sqlite | PASS | 9s |  |
| bun | layered-js-cjs-drizzle-mysql | PASS | 11s |  |
| pnpm | layered-js-esm-drizzle-mysql | PASS | 16s |  |
| bun | layered-ts-typeorm-mysql | PASS | 9s |  |
| pnpm | layered-ts-typeorm-postgres | PASS | 12s |  |
| pnpm | layered-js-esm-mongoose-mongodb | PASS | 10s |  |
| npm | layered-ts-mongoose-mongodb | PASS | 15s |  |
| bun | layered-js-cjs-mongoose-mongodb | PASS | 6s |  |
