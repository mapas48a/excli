import type { Detection } from '../detect/index.js';
export type DoctorReport=Detection&{node:string;bun:string|null;problems:string[]};
export function doctorReport(d:Detection):DoctorReport{return {...d,node:process.version,bun:process.versions.bun||null,problems:!d.hasPackage?['No package.json found in this directory or any parent directory']:d.isExpress?[]:['No Express dependency detected']};}
