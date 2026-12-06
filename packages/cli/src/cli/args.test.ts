import { expect, test } from 'bun:test';
import { parseArgs } from './args.js';
test('AC-cli-01: parses positional arguments and named flags without consuming later positionals',()=>{const a=parseArgs(['g','controller','users','--dry-run','--name','one']);expect(a._).toEqual(['g','controller','users']);expect(a['dry-run']).toBe(true);expect(a.name).toBe('one');});
test('AC-cli-02: handles aliases and negative flags',()=>{const a=parseArgs(['g','service','-n','profile','--no-install']);expect(a.n).toBe('profile');expect(a['no-install']).toBe(true);});
