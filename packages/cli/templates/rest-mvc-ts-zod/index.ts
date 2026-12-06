import { defineTemplate } from '../../src/modules/catalog/template.js';
const template = defineTemplate({ id: 'rest-mvc-ts-zod', name: 'REST MVC TypeScript with Zod', description: 'A TypeScript MVC API with Zod request validation and a ready-to-run Express server.', tags: ['rest', 'mvc', 'typescript'], selection: { lang: 'ts', arch: 'mvc', orm: 'none', validation: 'zod' } });
export default template;
