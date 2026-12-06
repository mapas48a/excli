# CLI e2e verification

60/60 package-manager and stack combinations passed. Every combination used the packed CLI, installed the scaffold using its selected package manager, ran generated tests before and after component generation, typechecked, built, and exercised HTTP routes. ORM combinations POSTed a user, verified it on subsequent GET requests, restarted the server, then verified the same record remained in the database. Generated TypeScript and JavaScript sources were scanned for lines over 120 columns.

| Package manager | Stack combo | Result | Details |
| --- | --- | --- | --- |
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
| npm | rest-mvc-ts-none | PASS |
| npm | rest-mvvm-ts-none | PASS |
| npm | rest-sdd-ts-none | PASS |
| npm | rest-layered-ts-none | PASS |
| npm | rest-mvc-js-esm-prisma | PASS |
| npm | rest-mvvm-js-esm-drizzle | PASS |
| npm | rest-layered-js-esm-mongoose | PASS |
| npm | rest-sdd-js-cjs-prisma | PASS |
| npm | rest-mvc-js-cjs-drizzle | PASS |
| npm | rest-mvvm-js-cjs-mongoose | PASS |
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
| pnpm | rest-mvc-ts-none | PASS |
| pnpm | rest-mvvm-ts-none | PASS |
| pnpm | rest-sdd-ts-none | PASS |
| pnpm | rest-layered-ts-none | PASS |
| pnpm | rest-mvc-js-esm-prisma | PASS |
| pnpm | rest-mvvm-js-esm-drizzle | PASS |
| pnpm | rest-layered-js-esm-mongoose | PASS |
| pnpm | rest-sdd-js-cjs-prisma | PASS |
| pnpm | rest-mvc-js-cjs-drizzle | PASS |
| pnpm | rest-mvvm-js-cjs-mongoose | PASS |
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
| bun | rest-mvc-ts-none | PASS |
| bun | rest-mvvm-ts-none | PASS |
| bun | rest-sdd-ts-none | PASS |
| bun | rest-layered-ts-none | PASS |
| bun | rest-mvc-js-esm-prisma | PASS |
| bun | rest-mvvm-js-esm-drizzle | PASS |
| bun | rest-layered-js-esm-mongoose | PASS |
| bun | rest-sdd-js-cjs-prisma | PASS |
| bun | rest-mvc-js-cjs-drizzle | PASS |
| bun | rest-mvvm-js-cjs-mongoose | PASS |
