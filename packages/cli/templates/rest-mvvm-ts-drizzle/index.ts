import { defineTemplate } from '../../src/modules/catalog/template.js';
const template = defineTemplate({ id: 'rest-mvvm-ts-drizzle', name: 'REST MVVM TypeScript with Drizzle', description: 'A TypeScript MVVM API with Drizzle ORM and SQLite schema files.', tags: ['rest', 'mvvm', 'drizzle'], selection: { lang: 'ts', arch: 'mvvm', orm: 'drizzle', validation: 'zod', db: 'sqlite' } });
export default template;
