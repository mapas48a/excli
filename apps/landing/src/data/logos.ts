import type { ImageMetadata } from 'astro';
import type { Logo } from './types';

import expressLight from '../assets/logos/express-light.svg';
import expressDark from '../assets/logos/express-dark.svg';
import prismaLight from '../assets/logos/prisma-light.svg';
import prismaDark from '../assets/logos/prisma-dark.svg';
import drizzleLight from '../assets/logos/drizzle-light.svg';
import drizzleDark from '../assets/logos/drizzle-dark.svg';
import typeormLight from '../assets/logos/typeorm-light.svg';
import typeormDark from '../assets/logos/typeorm-dark.svg';
import zodLight from '../assets/logos/zod-light.svg';
import zodDark from '../assets/logos/zod-dark.svg';
import valibotLight from '../assets/logos/valibot-light.svg';
import valibotDark from '../assets/logos/valibot-dark.svg';
import bunLight from '../assets/logos/bun-light.svg';
import bunDark from '../assets/logos/bun-dark.svg';
import pnpmLight from '../assets/logos/pnpm-light.svg';
import pnpmDark from '../assets/logos/pnpm-dark.svg';
import npmLight from '../assets/logos/npm-light.svg';
import npmDark from '../assets/logos/npm-dark.svg';
import typescriptLight from '../assets/logos/typescript-light.svg';
import typescriptDark from '../assets/logos/typescript-dark.svg';
import javascriptLight from '../assets/logos/javascript-light.svg';
import javascriptDark from '../assets/logos/javascript-dark.svg';
import nodejsLight from '../assets/logos/nodejs-light.svg';
import nodejsDark from '../assets/logos/nodejs-dark.svg';
import claudeLight from '../assets/logos/claude-light.svg';
import claudeDark from '../assets/logos/claude-dark.svg';
import cursorLight from '../assets/logos/cursor-light.svg';
import cursorDark from '../assets/logos/cursor-dark.svg';
import githubLight from '../assets/logos/github-light.svg';
import githubDark from '../assets/logos/github-dark.svg';
import copilotLight from '../assets/logos/copilot-light.svg';
import copilotDark from '../assets/logos/copilot-dark.svg';
import mongodbLight from '../assets/logos/mongodb-light.svg';
import mongodbDark from '../assets/logos/mongodb-dark.svg';
import postgresqlLight from '../assets/logos/postgresql-light.svg';
import postgresqlDark from '../assets/logos/postgresql-dark.svg';
import mysqlLight from '../assets/logos/mysql-light.svg';
import mysqlDark from '../assets/logos/mysql-dark.svg';
import sqliteLight from '../assets/logos/sqlite-light.svg';
import sqliteDark from '../assets/logos/sqlite-dark.svg';

const pair = (name: string, light: ImageMetadata, dark: ImageMetadata, tile = false): Logo => ({
  name,
  light,
  dark,
  tile,
});

export const logos = {
  express: pair('Express.js', expressLight, expressDark),
  prisma: pair('Prisma', prismaLight, prismaDark),
  drizzle: pair('Drizzle ORM', drizzleLight, drizzleDark),
  typeorm: pair('TypeORM', typeormLight, typeormDark),
  zod: pair('Zod', zodLight, zodDark),
  valibot: pair('Valibot', valibotLight, valibotDark, true),
  bun: pair('Bun', bunLight, bunDark),
  pnpm: pair('pnpm', pnpmLight, pnpmDark),
  npm: pair('npm', npmLight, npmDark),
  typescript: pair('TypeScript', typescriptLight, typescriptDark),
  javascript: pair('JavaScript', javascriptLight, javascriptDark),
  nodejs: pair('Node.js', nodejsLight, nodejsDark),
  claude: pair('Claude', claudeLight, claudeDark),
  cursor: pair('Cursor', cursorLight, cursorDark),
  github: pair('GitHub', githubLight, githubDark),
  copilot: pair('GitHub Copilot', copilotLight, copilotDark),
  mongodb: pair('MongoDB', mongodbLight, mongodbDark),
  postgresql: pair('PostgreSQL', postgresqlLight, postgresqlDark),
  mysql: pair('MySQL', mysqlLight, mysqlDark),
  sqlite: pair('SQLite', sqliteLight, sqliteDark),
};

export type LogoId = keyof typeof logos;
