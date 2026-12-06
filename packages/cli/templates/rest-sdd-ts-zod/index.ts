import { defineTemplate } from '../../src/modules/catalog/template.js';
const template = defineTemplate({ id: 'rest-sdd-ts-zod', name: 'REST spec-driven TypeScript', description: 'A TypeScript API organized around feature specs, acceptance criteria, and Zod validation.', tags: ['rest', 'sdd', 'typescript'], selection: { lang: 'ts', arch: 'sdd', orm: 'none', validation: 'zod' } });
export default template;
