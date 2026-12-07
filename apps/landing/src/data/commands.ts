import type { InstallCommand } from './types';

export const installCommands: InstallCommand[] = [
  { id: 'npm', logo: 'npm', label: 'npx', command: 'npx @mapache47/excli new my-api' },
  { id: 'pnpm', logo: 'pnpm', label: 'pnpm dlx', command: 'pnpm dlx @mapache47/excli new my-api' },
  { id: 'bun', logo: 'bun', label: 'bunx', command: 'bunx @mapache47/excli new my-api' },
];

export const install = {
  id: 'install',
  title: 'One command. Your stack, your call.',
  lead: 'The wizard asks for language, architecture, ORM and validation. Flags skip every question.',
  requirement: 'Needs Node 20 or newer. Works with npm, pnpm and Bun.',
} as const;
