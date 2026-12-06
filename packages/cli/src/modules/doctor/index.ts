import type { Detection } from '../detect/index.js';
import { spawnSync } from 'node:child_process';
export type DoctorReport=Detection&{node:string;bun:string|null;problems:string[]};
export function doctorReport(d:Detection):DoctorReport{const result=spawnSync('bun',['--version'],{encoding:'utf8',stdio:'pipe'});const bun=result.status===0?result.stdout.trim()||null:null;return {...d,node:process.version,bun,problems:!d.hasPackage?['No package.json found in this directory or any parent directory']:d.isExpress?[]:['No Express dependency detected']};}
