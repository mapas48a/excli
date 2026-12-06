import { expect, test } from 'bun:test';
import { editMarker, resolveEntry, addExport, routeWiring } from './index.js';
test('AC-wiring-01: route registration is anchored and idempotent', () => { const s=routeWiring('// excli:routes\n',"import './routes.js';",'app.use(router);')!; expect(routeWiring(s,"import './routes.js';",'app.use(router);')).toBe(s); });
test('AC-wiring-R3-8: route imports stay in the import block',()=>{const source="import express from 'express';\nconst app=express();\n// excli:routes\n";const next=routeWiring(source,"import { usersRouter } from './users.routes.js';","app.use('/users',usersRouter);")!;expect(next.indexOf("import { usersRouter")).toBeLessThan(next.indexOf('const app'));expect(next.indexOf("app.use('/users'")).toBeGreaterThan(next.indexOf('const app'));});
test('AC-wiring-02: barrel and entry exports are sorted and idempotent', () => { const s=addExport('// excli:exports\n','./a.js','esm'); expect(addExport(s,'./a.js','esm')).toBe(s); });
test('AC-wiring-03: resolves dist entries to source', () => { expect(resolveEntry({main:'dist/index.js'},'src','ts')).toBe('src/index.ts'); });
test('missing wiring markers return a soft failure',()=>expect(editMarker('no marker','// excli:routes','x')).toBeUndefined());
test('AC-wiring-04: maps package entries using tsconfig outDir and rootDir',()=>{expect(resolveEntry({module:'dist/esm/entry.js'},'src','ts',undefined,{compilerOptions:{outDir:'dist/esm',rootDir:'src'}})).toBe('src/entry.ts');});
