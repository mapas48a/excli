# Logos

Every file here was fetched with the `svgl` CLI from the svgl library (https://svgl.app).
Each logo belongs to its trademark owner. They appear only to name the technology
that excli supports or generates for.

Naming: `<id>-light.svg` is used on the light theme, `<id>-dark.svg` on the dark theme.
When svgl has no separate dark artwork the two files are identical and only one image renders.

| id | svgl title |
| --- | --- |
| express | Express.js |
| prisma | Prisma |
| drizzle | Drizzle ORM |
| typeorm | TypeORM |
| zod | Zod |
| valibot | Valibot |
| bun | Bun |
| pnpm | Pnpm |
| npm | NPM |
| typescript | TypeScript |
| javascript | JavaScript |
| nodejs | Node.js |
| claude | Claude AI |
| cursor | Cursor |
| github | GitHub |
| copilot | GitHub Copilot |
| mongodb | MongoDB |
| postgresql | PostgreSQL |
| mysql | MySQL |
| sqlite | SQLite |

Not in svgl, so shown as plain text: Mongoose, Joi, class-validator.

Refresh one logo:

```sh
svgl get "Express.js" -o src/assets/logos/express-light.svg
svgl get "Express.js" --dark -o src/assets/logos/express-dark.svg
```

Logos are registered in `src/data/logos.ts`; render them with `components/BrandLogo`.
