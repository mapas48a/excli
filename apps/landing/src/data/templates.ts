import type { Heading } from './types';

export const templatesHeading: Heading = {
  id: 'templates',
  title: 'Good combinations, already named.',
  lead: 'List every preset and layer option with excli templates --json.',
};

export const templateIds = [
  'rest-mvc-ts-zod',
  'rest-mvc-ts-prisma',
  'rest-mvvm-ts-drizzle',
  'rest-sdd-ts-zod',
  'api-layered-ts-typeorm',
  'rest-mvc-js',
  'mongo-mvc-ts-mongoose',
];

export const templateCommand = 'excli new api --template rest-sdd-ts-zod';
