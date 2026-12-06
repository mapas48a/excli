export type TerminalKind = 'cmd' | 'dim' | 'pick' | 'ok' | 'tree' | 'run';

export interface TerminalLine {
  kind: TerminalKind;
  text: string;
  value?: string;
}

export const terminalTitle = '~/workspace';

export const terminalLines: TerminalLine[] = [
  { kind: 'cmd', text: 'bunx @mapache47/excli new api --lang ts --arch layered' },
  { kind: 'dim', text: 'Choose your stack' },
  { kind: 'pick', text: 'Language', value: 'TypeScript' },
  { kind: 'pick', text: 'Architecture', value: 'Layered' },
  { kind: 'pick', text: 'Validation', value: 'Zod' },
  { kind: 'ok', text: 'Created api' },
  { kind: 'tree', text: 'src/' },
  { kind: 'tree', text: '├─ application/' },
  { kind: 'tree', text: '├─ domain/' },
  { kind: 'tree', text: '├─ infrastructure/' },
  { kind: 'tree', text: '└─ interfaces/http/' },
  { kind: 'run', text: 'cd api && bun run dev' },
  { kind: 'ok', text: 'Server listening at http://localhost:3000' },
];
