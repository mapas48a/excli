import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { dirname, join, relative } from 'node:path';
export type PlannedFile={path:string;content:string;mode:'create'|'update'};
export function atomicWrite(path:string,content:string):void{mkdirSync(dirname(path),{recursive:true});const temp=`${path}.excli-tmp`;writeFileSync(temp,content);renameSync(temp,path);}
export function planFile(root:string,path:string,content:string,force:boolean):PlannedFile{const full=join(root,path);if(existsSync(full)&&!force)throw new Error(`Refusing to overwrite ${relative(root,full)}; use --force`);return {path:full,content,mode:existsSync(full)?'update':'create'};}
export function applyPlan(plan:PlannedFile[],dryRun=false):string[]{const out:string[]=[];for(const f of plan){out.push(`${dryRun?'Would write':f.mode==='create'?'Created':'Updated'} ${f.path}`);if(!dryRun)atomicWrite(f.path,f.content);}return out;}
export function readText(path:string):string|undefined{return existsSync(path)?readFileSync(path,'utf8'):undefined;}
