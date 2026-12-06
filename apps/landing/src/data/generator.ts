import type { Heading, TreeNode } from './types';

export const generatorHeading: Heading = {
  id: 'generate',
  title: 'Generate the next piece. Keep it in its place.',
  lead: 'Components follow your architecture, detected language and project conventions.',
};

export const generator = {
  title: 'One command adds a component.',
  body:
    'Generate a controller, service, route, model, schema, repository, viewmodel, test, ' +
    'or a full resource.',
  command: 'excli g controller users',
  detection: 'Detection checks your package.json, source files and excli.json before choosing a style.',
  beforeLabel: 'Before',
  afterLabel: 'After',
} as const;

export const before: TreeNode[] = [{ name: 'src/controllers/', children: [{ name: 'index.ts' }] }];

export const after: TreeNode[] = [{
  name: 'src/controllers/',
  children: [
    { name: 'index.ts' },
    { name: 'users/', children: [{ name: 'users.controller.ts' }, { name: 'index.ts' }] },
  ],
}];

export interface Feature {
  id: string;
  title: string;
  body: string;
  code: string[];
}

export const features: Feature[] = [
  {
    id: 'exports',
    title: 'Exports itself',
    body:
      'Interfaces and classes join the project entry in a sorted, repeat-safe export block. ' +
      'Pass --no-export to skip it.',
    code: ['// src/index.ts', '// excli:exports', "export * from './classes/mailer/mailer.class';"],
  },
  {
    id: 'detection',
    title: 'TS and JS detection',
    body: 'Detects TypeScript or JavaScript, including ESM and CommonJS. Output follows the module style.',
    code: ['.ts with types', '.js as ESM', '.js as CommonJS'],
  },
  {
    id: 'wiring',
    title: 'Safe auto-wiring',
    body:
      'Routes and barrels update through markers. A missing marker produces a hint ' +
      'and leaves the file alone.',
    code: ['--dry-run', '--force', '--flat'],
  },
];
