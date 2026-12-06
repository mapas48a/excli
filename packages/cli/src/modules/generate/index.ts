import { join } from 'node:path';
import type { Detection } from '../detect/index.js';
import { kebab } from '../../shared/naming.js';
const folders:Record<string,string>={controller:'controllers',service:'services',route:'routes',model:'models',middleware:'middlewares',schema:'schemas',repository:'repositories',viewmodel:'viewmodels',view:'views',spec:'specs',interface:'interfaces',class:'classes',test:'tests',resource:'resources'};
export function componentPath(arch:string,type:string,name:string,sourceRoot:string,lang:'ts'|'js'):string{
 const segment=name.split('/').map(kebab).filter(Boolean);const layerFolder=arch==='sdd'?'modules':arch==='layered'?(type==='controller'?'interfaces/http/controllers':type==='route'?'interfaces/http/routes':type==='model'?'domain/models':type==='service'?'application/use-cases':type==='repository'?'infrastructure/repositories':folders[type]||'interfaces/http'):folders[type]||'components';const folder=join(sourceRoot,layerFolder);const suffix=type==='route'?'routes':type;return join(folder,...segment,`${segment.at(-1)}.${suffix}.${lang}`);
}
export function componentBody(type:string,name:string,d:Detection):string{
 const cls=name.split(/[^a-zA-Z0-9]+/).filter(Boolean).map(x=>x[0]!.toUpperCase()+x.slice(1)).join('');
 if(type==='interface')return `export interface ${cls} {\n  id: string;\n}\n`;
 if(type==='class')return d.lang==='js'&&d.module==='cjs'?`class ${cls} {}\nmodule.exports = { ${cls} };\n`:`export class ${cls} {}\n`;
 if(type==='test')return d.module==='cjs'?`const {test}=require('node:test');const assert=require('node:assert/strict');test('${name} resource contract',()=>assert.ok(true));\n`:`import {test} from 'node:test';import assert from 'node:assert/strict';test('${name} resource contract',()=>assert.ok(true));\n`;
 if(type==='schema'){const lib=d.validation;if(d.module==='cjs'){if(lib==='zod')return `const {z}=require('zod');const schema=z.object({name:z.string()});module.exports={schema};\n`;if(lib==='joi')return `const Joi=require('joi');const schema=Joi.object({name:Joi.string().required()});module.exports={schema};\n`;return `const schema={};module.exports={schema};\n`;}if(lib==='zod')return `import {z} from 'zod';export const schema=z.object({name:z.string()});\n`;if(lib==='joi')return `import Joi from 'joi';export const schema=Joi.object({name:Joi.string().required()});\n`;if(lib==='valibot')return `import * as v from 'valibot';export const schema=v.object({name:v.string()});\n`;return `export const schema={};\n`;}

 if(type==='route')return d.module==='cjs'?`const { Router } = require('express');\nconst ${cls}Router=Router();\nmodule.exports={${cls}Router};\n`:`import { Router } from 'express';\nexport const ${cls}Router=Router();\n`;
 const className=cls+(type==='controller'?'Controller':'');return d.lang==='js'&&d.module==='cjs'?`class ${className} {}\nmodule.exports={${className}};\n`:`export class ${className} {}\n`;
}
export function componentFileName(type:string,name:string,lang:'ts'|'js'):string{return `${kebab(name.split('/').at(-1)||name)}.${type}.${lang}`;}

import { existsSync, readFileSync } from 'node:fs';
import { dirname, relative, resolve } from 'node:path';
import { atomicWrite } from '../../shared/fs.js';
import { pascal } from '../../shared/naming.js';
import { addExport, exportSpecifier, routeWiring, resolveEntry } from '../wiring/index.js';
export type GenerateOptions={force:boolean;dryRun:boolean;flat:boolean;noBarrel:boolean;noExport:boolean;forceDetect?:boolean;path?:string};
export type GenerateResult={files:string[];hints:string[]};
const validTypes=['controller','service','route','model','middleware','schema','repository','viewmodel','view','spec','interface','class','resource','test'];
export function generateComponent(type:string,name:string,d:Detection,options:GenerateOptions):GenerateResult{
 if(!validTypes.includes(type))throw new Error(`Unsupported component type: ${type}`);if(!d.isExpress&&!options.forceDetect)throw new Error('No Express project detected (express is not a dependency). Use --force-detect to override detection.');if(type==='interface'&&d.lang!=='ts')throw new Error('Interfaces require a TypeScript project.');
 const lang=d.lang,ext=lang==='ts'?'ts':'js',parts=name.split('/').filter(Boolean).map(kebab);if(!parts.length||parts.some(x=>!x))throw new Error('Component name must contain letters or numbers.');
 const stem=parts.at(-1)!,normalized=parts.join('/'),types=type==='resource'?['controller','service','route','model','schema','test']:[type];
 const plan=new Map<string,string>(),safeUpdates=new Set<string>(),hints:string[]=[];
 for(const currentType of types){
  const file=componentPath(d.arch,currentType,normalized,d.sourceRoot,lang);const relativeFile=options.path&&['interface','class'].includes(currentType)?(options.path.endsWith(`.${ext}`)?options.path:join(options.path,`${stem}.${currentType}.${ext}`)):options.flat?join(d.sourceRoot,folders[currentType]||'components',`${stem}.${currentType}.${ext}`):file;const actual=resolve(d.root,relativeFile);
  const body=componentBody(currentType,normalized,d);plan.set(actual,body);
  if(!options.noBarrel&&!['interface','class','test'].includes(currentType)){
   const barrel=join(dirname(actual),`index.${ext}`),current=existsSync(barrel)?readFileSync(barrel,'utf8'):'// excli:exports\n';
   plan.set(barrel,addExport(current,exportSpecifier(barrel,actual,lang,d.module,true),d.module));safeUpdates.add(barrel);
  }
  if(currentType==='route'){
   const app=join(d.root,d.sourceRoot,`app.${ext}`);if(existsSync(app)){
    const importPath=exportSpecifier(app,actual,lang,d.module,true),router=`${pascal(normalized)}Router`,mount=`/${normalized}`;
    const updated=routeWiring(readFileSync(app,'utf8'),d.module==='cjs'?`const { ${router} } = require('${importPath}');`:`import { ${router} } from '${importPath}';`,`app.use('${mount}', ${router});`);
    if(updated){plan.set(app,updated);safeUpdates.add(app);}else hints.push(`Could not auto-mount route: ${app} has no // excli:routes marker.`);
   }
  }
 }
 const defaultPrimary=componentPath(d.arch,type,normalized,d.sourceRoot,lang),primary=type==='resource'?undefined:options.path&&['interface','class'].includes(type)?resolve(d.root,options.path.endsWith(`.${ext}`)?options.path:join(options.path,`${stem}.${type}.${ext}`)):resolve(d.root,defaultPrimary);
 if((type==='interface'||type==='class')&&!options.noExport&&primary){
  const pkgPath=join(d.root,'package.json'),pkg=existsSync(pkgPath)?JSON.parse(readFileSync(pkgPath,'utf8')) as Record<string,unknown>:{};
  const entry=resolveEntry(pkg,d.sourceRoot,lang,d.entry),entryPath=join(d.root,entry),current=existsSync(entryPath)?readFileSync(entryPath,'utf8'):'// excli:exports\n';
  plan.set(entryPath,addExport(current,exportSpecifier(entryPath,primary,lang,d.module,true),d.module));safeUpdates.add(entryPath);
 }
 for(const [path,content]of plan){if(existsSync(path)&&!safeUpdates.has(path)&&!options.force)throw new Error(`Refusing to overwrite ${path}; use --force`);}
 const results:string[]=[];for(const [path,content]of plan){results.push(`${options.dryRun?'Would write':existsSync(path)?'Updated':'Created'} ${path}`);if(!options.dryRun)atomicWrite(path,content);}
 return {files:results,hints};
}
