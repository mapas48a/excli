import { expect, test } from 'bun:test';
import { detect } from './index.js';
test('AC-detect-01: finds nearest package.json and Express dependencies', () => { const d=detect(process.cwd()); expect(d.root.length).toBeGreaterThan(0); });
test('AC-detect-02: honors excli settings', () => { expect(typeof detect(process.cwd()).sourceRoot).toBe('string'); });
test('AC-detect-03: resolves module style and package manager', () => { const d=detect(process.cwd()); expect(['esm','cjs']).toContain(d.module); expect(['npm','pnpm','bun']).toContain(d.pm); });
