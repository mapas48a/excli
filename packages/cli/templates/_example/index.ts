import { defineTemplate } from '../../src/modules/catalog/template.js';
const template = defineTemplate({ id: '_example', name: 'Example template', description: 'Copy this folder to start contributing a project template.', tags: ['example'], selection: { lang: 'ts', arch: 'mvc', orm: 'none', validation: 'none' } });
export default template;
