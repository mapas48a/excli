# CLI e2e verification

All 60 package-manager and stack combinations passed. Each run installed the packed CLI, scaffolded with the selected language, architecture, ORM, validation, and module style, installed dependencies through the selected project package manager (pnpm 12 cannot add a local tarball, so that runner used npm for the CLI tarball and pnpm for the scaffold), ran tests, built, typechecked, booted the API, and checked HTTP behavior. ORM cases verified POST/GET persistence and the same created record after a server restart; component generation then added resources and verified their tests and typecheck.

The readability scan covered CLI-authored TypeScript and JavaScript files, including component output, and excluded dependencies and Prisma's generated client. Prisma's generator emits a 123-column line in its own client file, which is outside excli's generated templates.

| Package manager | Stack combo | Result |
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
