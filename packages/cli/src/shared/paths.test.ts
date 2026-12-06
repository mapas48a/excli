import { expect, test } from 'bun:test';
import { displayPath } from './paths.js';
test('generated file output paths are relative to the project working directory',()=>{expect(displayPath('/project/src/a.ts','/project')).toBe('src/a.ts');});
