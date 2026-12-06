import { relative, resolve } from 'node:path';
export function displayPath(path:string,cwd=process.cwd()):string{return relative(resolve(cwd),resolve(path))||'.';}
