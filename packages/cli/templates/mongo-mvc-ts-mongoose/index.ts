import { defineTemplate } from '../../src/modules/catalog/template.js';
const template = defineTemplate({ id: 'mongo-mvc-ts-mongoose', name: 'Mongo MVC TypeScript with Mongoose', description: 'A TypeScript MVC API with Mongoose models and MongoDB connection setup.', tags: ['mongo', 'mvc', 'mongoose'], selection: { lang: 'ts', arch: 'mvc', orm: 'mongoose', validation: 'zod', db: 'mongodb' } });
export default template;
