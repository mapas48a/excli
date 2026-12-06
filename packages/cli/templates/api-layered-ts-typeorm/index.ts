import { defineTemplate } from '../../src/modules/catalog/template.js';
const template = defineTemplate({ id: 'api-layered-ts-typeorm', name: 'Layered TypeScript API with TypeORM', description: 'A layered TypeScript API with TypeORM and PostgreSQL configuration.', tags: ['api', 'layered', 'typeorm'], selection: { lang: 'ts', arch: 'layered', orm: 'typeorm', validation: 'zod', db: 'postgres' } });
export default template;
