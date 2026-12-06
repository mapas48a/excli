import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
export type Detection={root:string;isExpress:boolean;lang:'ts'|'js';module:'esm'|'cjs';arch:string;orm:string;validation:string;pm:'npm'|'pnpm'|'bun';sourceRoot:string;entry:string;db:string};
type Json=Record<string,unknown>;
const object=(v:unknown):Json=>v&&typeof v==='object'?v as Json:{};
function readJson(path:string):Json{try{return object(JSON.parse(readFileSync(path,'utf8')));}catch(e){throw new Error(`Cannot read ${path}: ${e instanceof Error?e.message:String(e)}`);}}
function entryValue(pkg:Json):string|undefined{const exp=object(pkg.exports);const dot=exp['.'];if(typeof dot==='string')return dot;const dotObj=object(dot);return (typeof dotObj.import==='string'?dotObj.import:typeof dotObj.default==='string'?dotObj.default:undefined)|| (typeof pkg.module==='string'?pkg.module:typeof pkg.main==='string'?pkg.main:undefined);}
export function detect(start=process.cwd()):Detection{
 let dir=resolve(start),pkgPath='';while(true){const p=join(dir,'package.json');if(existsSync(p)){pkgPath=p;break;}const up=dirname(dir);if(up===dir)break;dir=up;}
 const pkg=pkgPath?readJson(pkgPath):{},deps={...object(pkg.dependencies),...object(pkg.devDependencies)},cfg=existsSync(join(dir,'excli.json'))?readJson(join(dir,'excli.json')):{};
 const ts=existsSync(join(dir,'tsconfig.json'))||Boolean(deps.typescript)||(existsSync(join(dir,'src'))&&readdirSync(join(dir,'src'),{recursive:true}).some(x=>String(x).endsWith('.ts')));
 const mod=pkg.type==='module'?'esm':'cjs',sourceRoot=typeof cfg.sourceRoot==='string'?cfg.sourceRoot:'src';
 const rawEntry=typeof cfg.entry==='string'?cfg.entry:entryValue(pkg)||`${sourceRoot}/index.${ts?'ts':'js'}`;
 let entry=rawEntry.replace(/^\.\//,'');if(entry.startsWith('dist/'))entry=`${sourceRoot}/${entry.slice(5).replace(/\.m?js$/i,`.${ts?'ts':'js'}`)}`;
 const ua=process.env.npm_config_user_agent||'';const pm:Detection['pm']=ua.startsWith('pnpm')?'pnpm':ua.startsWith('bun')?'bun':existsSync(join(dir,'pnpm-lock.yaml'))?'pnpm':existsSync(join(dir,'bun.lock'))||existsSync(join(dir,'bun.lockb'))?'bun':'npm';
 return {root:dir,isExpress:Boolean(deps.express),lang:ts?'ts':'js',module:mod,arch:String(cfg.arch||'mvc'),orm:String(cfg.orm||(deps.mongoose?'mongoose':deps.typeorm?'typeorm':deps['drizzle-orm']?'drizzle':deps.prisma?'prisma':'none')),validation:String(cfg.validation||(deps.zod?'zod':deps.valibot?'valibot':deps.joi?'joi':deps['class-validator']?'class-validator':'none')),pm,sourceRoot,entry,db:String(cfg.db||'')};
}
