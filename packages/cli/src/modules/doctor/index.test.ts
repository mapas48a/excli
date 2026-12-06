import { expect, test } from 'bun:test';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { doctorReport } from './index.js';
test('AC-doctor-01: reports stack and runtime details',()=>{const r=doctorReport({root:'.',isExpress:false,lang:'js',module:'cjs',arch:'mvc',orm:'none',validation:'none',pm:'npm',sourceRoot:'src',entry:'src/index.js',db:''});expect(r.problems.length).toBeGreaterThan(0);});
test('AC-doctor-R3-3: flags unresolved local source imports',()=>{const root=mkdtempSync(join(tmpdir(),'excli-doctor-import-'));try{mkdirSync(join(root,'src'),{recursive:true});writeFileSync(join(root,'src/app.ts'),"import './missing.js';\n");const report=doctorReport({root,hasPackage:true,isExpress:true,lang:'ts',module:'esm',arch:'mvc',orm:'none',validation:'none',pm:'npm',sourceRoot:'src',entry:'src/index.ts',db:''});expect(report.problems.some(problem=>problem.includes('Unresolved local import'))).toBe(true);}finally{rmSync(root,{recursive:true,force:true});}});
