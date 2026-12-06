import type { Heading } from './types';
import type { LogoId } from './logos';

export interface Db {
  name: string;
  logo: LogoId;
}

export interface OrmRow {
  orm: string;
  logo?: LogoId;
  layer: string;
  databases: Db[];
  notes: string;
}

export const stackHeading: Heading = {
  id: 'stack',
  title: 'A stack that fits the project.',
  lead:
    'Mix supported databases, ORMs and validation libraries. ' +
    'Invalid combinations get a clear explanation.',
};

const pg: Db = { name: 'postgres', logo: 'postgresql' };
const my: Db = { name: 'mysql', logo: 'mysql' };
const lite: Db = { name: 'sqlite', logo: 'sqlite' };
const mongo: Db = { name: 'mongodb', logo: 'mongodb' };

export const ormRows: OrmRow[] = [
  { orm: 'none', layer: 'None', databases: [], notes: 'In-memory example repository' },
  {
    orm: 'prisma', logo: 'prisma', layer: 'Relational and document',
    databases: [pg, my, lite, mongo], notes: 'Default: sqlite',
  },
  {
    orm: 'drizzle', logo: 'drizzle', layer: 'Relational',
    databases: [pg, my, lite], notes: 'Default: sqlite',
  },
  {
    orm: 'typeorm', logo: 'typeorm', layer: 'Relational',
    databases: [pg, my, lite], notes: 'Default: sqlite',
  },
  { orm: 'mongoose', layer: 'Document', databases: [mongo], notes: 'Model and connection' },
];

export const validationLabel = 'Validation';
export interface ValidationLib {
  name: string;
  logo?: LogoId;
}

/** Libraries without a logo in svgl render as plain text. */
export const validationLibs: ValidationLib[] = [
  { name: 'zod', logo: 'zod' },
  { name: 'valibot', logo: 'valibot' },
  { name: 'joi' },
  { name: 'class-validator' },
  { name: 'none' },
];

export const stackColumns = {
  orm: 'ORM',
  layer: 'Data layer',
  databases: 'Databases',
  notes: 'Notes',
} as const;
