import { defineTemplate } from '../../src/modules/catalog/template.js';
const template = defineTemplate({ id: 'rest-mvc-ts-prisma', name: 'REST MVC TypeScript with Prisma', description: 'A TypeScript MVC API using Prisma and SQLite for a quick local database setup.', tags: ['rest', 'mvc', 'prisma'], selection: { lang: 'ts', arch: 'mvc', orm: 'prisma', validation: 'zod', db: 'sqlite' } });
export default template;
