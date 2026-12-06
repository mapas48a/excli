import { expect, test } from 'bun:test';
import { helpText } from './index.js';
test('command entrypoint prints a version when invoked directly',()=>{const r=Bun.spawnSync(['bun','src/index.ts','--version'],{cwd:import.meta.dir+'/../..',stdout:'pipe',stderr:'pipe'});expect(r.exitCode).toBe(0);expect(new TextDecoder().decode(r.stdout)).toContain('0.1.0');});
test('each command has focused help',()=>{expect(helpText('generate')).toContain('generate');expect(helpText('doctor')).toContain('doctor');});
