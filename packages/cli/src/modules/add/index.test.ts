import { expect, test } from 'bun:test';
import { configAfterAdd, planAdd } from './index.js';
test('AC-add-01: updates only requested project configuration',()=>{expect(configAfterAdd({arch:'mvc'},'validation','zod').validation).toBe('zod');});
test('add plans dependency and non-destructive ORM artifacts',()=>{const plan=planAdd({config:{lang:'ts',arch:'mvc',orm:'none'},manifest:{dependencies:{express:'^5'}},kind:'orm',value:'mongoose'});expect(plan.config.orm).toBe('mongoose');expect(plan.manifest.dependencies.mongoose).toMatch(/^\^/);expect(plan.files.has('src/models/user.model.ts')).toBe(true);});
test('add rejects unknown layer values',()=>{expect(()=>planAdd({config:{},manifest:{},kind:'validation',value:'unknown'})).toThrow('Unknown validation');});
test('add applies compatible ORM database defaults and rejects invalid JavaScript stacks',()=>{const plan=planAdd({config:{lang:'ts',arch:'mvc'},manifest:{},kind:'orm',value:'mongoose'});expect(plan.config.db).toBe('mongodb');expect(()=>planAdd({config:{lang:'js'},manifest:{},kind:'orm',value:'typeorm'})).toThrow('requires TypeScript');});
test('add accepts a comma-separated agent selection',()=>{const plan=planAdd({config:{lang:'ts',arch:'mvc'},manifest:{},kind:'agents',value:'agents-md,claude'});expect(plan.files.has('AGENTS.md')).toBe(true);expect(plan.files.has('CLAUDE.md')).toBe(true);});
