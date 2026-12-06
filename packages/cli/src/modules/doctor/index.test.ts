import { expect, test } from 'bun:test';
import { doctorReport } from './index.js';
test('AC-doctor-01: reports stack and runtime details',()=>{const r=doctorReport({root:'.',isExpress:false,lang:'js',module:'cjs',arch:'mvc',orm:'none',validation:'none',pm:'npm',sourceRoot:'src',entry:'src/index.js',db:''});expect(r.problems.length).toBeGreaterThan(0);});
