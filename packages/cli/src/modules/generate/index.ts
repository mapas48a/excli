import { existsSync, readFileSync } from 'node:fs';
import { dirname, join, relative, resolve, sep } from 'node:path';
import { atomicWrite } from '../../shared/fs.js';
import { camel, kebab, pascal } from '../../shared/naming.js';
import type { Detection } from '../detect/index.js';
import { addExport, exportSpecifier, routeWiring, resolveEntry } from '../wiring/index.js';

export type GenerateOptions={force:boolean;dryRun:boolean;flat:boolean;noBarrel:boolean;noExport:boolean;forceDetect?:boolean;path?:string};
export type GenerateResult={files:string[];hints:string[]};
const validTypes=['controller','service','route','model','middleware','schema','repository','viewmodel','view','spec','interface','class','resource','test'];
const folders:Record<string,string>={controller:'controllers',service:'services',route:'routes',model:'models',middleware:'middlewares',schema:'schemas',repository:'repositories',viewmodel:'viewmodels',view:'views',interface:'interfaces',class:'classes'};

export function componentPath(arch:string,type:string,name:string,sourceRoot:string,lang:'ts'|'js'):string{
 const parts=name.split('/').map(kebab).filter(Boolean),stem=parts.at(-1)||'component';
 if(type==='test')return join('test',...parts.slice(0,-1),`${stem}.test.${lang}`);
 if(type==='spec')return join('specs',...parts,`${stem}.spec.md`);
 if(type==='schema'){
  const folder=arch==='sdd'?'modules':arch==='layered'?'interfaces/http/routes':'routes';
  return join(sourceRoot,folder,...parts,`${stem}.schema.${lang}`);
 }
 let layerFolder:string;
 if(arch==='sdd')layerFolder='modules';
 else if(arch==='layered')layerFolder=type==='controller'?'interfaces/http/controllers':type==='route'?'interfaces/http/routes':type==='model'?'domain/models':type==='service'?'application/use-cases':type==='repository'?'infrastructure/repositories':folders[type]||'interfaces/http';
 else layerFolder=folders[type]||'components';
 const suffix=type==='route'?'routes':type;
 return join(sourceRoot,layerFolder,...parts,`${stem}.${suffix}.${lang}`);
}

function importPath(from:string,to:string,d:Detection):string{
 const raw=relative(dirname(from),to).split(sep).join('/').replace(/\.(ts|js|mjs)$/,'');
 const spec=raw.startsWith('.')?raw:`./${raw}`;
 return d.module==='esm'?`${spec}.js`:spec;
}
function moduleStart(d:Detection,imported:string,from:string):string{
 const spec=importPath(from,imported,d);
 return d.module==='cjs'?`const {${''}}=require('${spec}');\n`:'';
}
function exportFunctions(d:Detection,code:string,names:string[]):string{
 if(d.module==='esm')return code;
 return `${code.replaceAll('export ','')}module.exports={${names.join(',')}};\n`;
}
function schemaBody(name:string,d:Detection):string{
 const stem=pascal(name.split('/').at(-1)||name),input=`${stem}Input`;
 if(d.validation==='zod')return d.module==='cjs'?`const {z}=require('zod');const schema=z.object({name:z.string().min(1)});function parse${stem}(input){return schema.parse(input);}module.exports={schema,parse${stem}};\n`:`import {z} from 'zod';\nexport const schema=z.object({name:z.string().min(1)});\nexport function parse${stem}(input${d.lang==='ts'?':unknown':''}){return schema.parse(input);}\n`;
 if(d.validation==='valibot')return d.module==='cjs'?`const v=require('valibot');const schema=v.object({name:v.pipe(v.string(),v.minLength(1))});function parse${stem}(input){return v.parse(schema,input);}module.exports={schema,parse${stem}};\n`:`import * as v from 'valibot';\nexport const schema=v.object({name:v.pipe(v.string(),v.minLength(1))});\nexport function parse${stem}(input${d.lang==='ts'?':unknown':''}){return v.parse(schema,input);}\n`;
 if(d.validation==='joi')return d.module==='cjs'?`const Joi=require('joi');const schema=Joi.object({name:Joi.string().required()}).unknown(true);function parse${stem}(input){const result=schema.validate(input);if(result.error)throw result.error;return result.value;}module.exports={schema,parse${stem}};\n`:`import Joi from 'joi';\nexport const schema=Joi.object({name:Joi.string().required()}).unknown(true);\nexport function parse${stem}(input${d.lang==='ts'?':unknown':''}){const result=schema.validate(input);if(result.error)throw result.error;return result.value;}\n`;
 if(d.validation==='class-validator')return `import 'reflect-metadata';\nimport {IsString,validateOrReject} from 'class-validator';\nclass ${input}{@IsString() name!${d.lang==='ts'?':string':''};}\nexport const schema=${input};\nexport async function parse${stem}(input:unknown){const value=Object.assign(new ${input}(),input);await validateOrReject(value);return value;}\n`;
 return d.module==='cjs'?`function parse${stem}(input){return input;}module.exports={parse${stem}};\n`:`export function parse${stem}(input${d.lang==='ts'?':unknown':''}){return input;}\n`;
}
function repositoryBody(name:string,d:Detection):string{
 const stem=pascal(name.split('/').at(-1)||name),noun=stem.replace(/s$/i,''),typeName=`${noun}`,type=d.lang==='ts'?`type ${typeName}={id:string;name:string};\n`:'';
 const annotation=d.lang==='ts'?`:${typeName}[]`:'';
 const text=`${type}const records${annotation}=[];\nexport async function list${stem}(){return records;}\nexport async function create${noun}(name${d.lang==='ts'?':string':''}){const item${d.lang==='ts'?`:${typeName}`:''}={id:crypto.randomUUID(),name};records.push(item);return item;}\n`;
 const imports=d.module==='cjs'?`const crypto=require('node:crypto');\n`:`import crypto from 'node:crypto';\n`;
 const code=d.module==='cjs'?text.replaceAll('export ',''):text;
 return imports+code+(d.module==='cjs'?`module.exports={list${stem},create${noun}};\n`:'' );
}
function serviceBody(name:string,d:Detection,sourceFile:string):string{
 const stem=pascal(name.split('/').at(-1)||name),noun=stem.replace(/s$/i,''),records=d.lang==='ts'?`const ${camel(stem)}Records:Array<{id:string;name:string}>=[];\n`:`const ${camel(stem)}Records=[];\n`;
 const code=`export async function list${stem}(){return ${camel(stem)}Records;}\nexport async function create${noun}(name${d.lang==='ts'?':string':''}){const item={id:crypto.randomUUID(),name};${camel(stem)}Records.push(item);return item;}\n`;
 const imports=d.module==='cjs'?`const crypto=require('node:crypto');\n`:`import crypto from 'node:crypto';\n`;
 return imports+records+exportFunctions(d,code,[`list${stem}`,`create${noun}`]);
}
function viewmodelBody(name:string,d:Detection,sourceFile:string):string{
 const stem=pascal(name.split('/').at(-1)||name),noun=stem.replace(/s$/i,''),records=d.lang==='ts'?`const ${camel(stem)}Records:Array<{id:string;name:string}>=[];\n`:`const ${camel(stem)}Records=[];\n`;
 const imports=d.module==='cjs'?`const crypto=require('node:crypto');\n`:`import crypto from 'node:crypto';\n`;
 const code=`export async function get${stem}(){return ${camel(stem)}Records;}\nexport async function create${noun}View(name${d.lang==='ts'?':string':''}){const item={id:crypto.randomUUID(),name};${camel(stem)}Records.push(item);return item;}\n`;
 return imports+records+exportFunctions(d,code,[`get${stem}`,`create${noun}View`]);
}
function controllerBody(name:string,d:Detection,sourceFile:string):string{
 const stem=pascal(name.split('/').at(-1)||name),noun=stem.replace(/s$/i,'');
 const typ=d.lang==='ts'?`import type {Request,Response} from 'express';\n`:'';
 const records=d.lang==='ts'?`const ${camel(stem)}Records:Array<{id:string;name:string}>=[];\n`:`const ${camel(stem)}Records=[];\n`;
 const code=`export async function list${stem}(_req${d.lang==='ts'?':Request':''},res${d.lang==='ts'?':Response':''}){res.json(${camel(stem)}Records);}\nexport async function create${noun}(req${d.lang==='ts'?':Request':''},res${d.lang==='ts'?':Response':''}){const name=req.body&&req.body.name;if(typeof name!=='string'||!name.trim())return res.status(400).json({error:'Invalid request'});const item={id:crypto.randomUUID(),name};${camel(stem)}Records.push(item);res.status(201).json(item);}\n`;
 const imports=d.module==='cjs'?`const crypto=require('node:crypto');\n`: `import crypto from 'node:crypto';\n`;
 return imports+(d.module==='cjs'?typ.replace("import type {Request,Response} from 'express';\n",''):typ)+records+exportFunctions(d,code,[`list${stem}`,`create${noun}`]);
}
function routeBody(name:string,d:Detection,sourceFile:string):string{
 const stem=pascal(name.split('/').at(-1)||name),controller=componentPath(d.arch,'controller',name,d.sourceRoot,d.lang),controllerSpec=importPath(sourceFile,join(d.root,controller),d);
 if(d.module==='cjs')return `const {Router}=require('express');const {list${stem},create${stem.replace(/s$/i,'')}}=require('${controllerSpec}');const ${stem}Router=Router();${stem}Router.get('/',list${stem});${stem}Router.post('/',create${stem.replace(/s$/i,'')});module.exports={${stem}Router};\n`;
 return `import {Router} from 'express';\nimport {list${stem},create${stem.replace(/s$/i,'')}} from '${controllerSpec}';\nexport const ${stem}Router=Router();\n${stem}Router.get('/',list${stem});\n${stem}Router.post('/',create${stem.replace(/s$/i,'')});\n`;
}
function componentBody(type:string,name:string,d:Detection,sourceFile:string,symbol?:string):string{
 const stem=pascal(name.split('/').at(-1)||name),noun=stem.replace(/s$/i,''),className=symbol||stem;
 if(type==='schema')return schemaBody(name,d);
 if(type==='repository')return repositoryBody(name,d);
 if(type==='service')return serviceBody(name,d,sourceFile);
 if(type==='view')return d.module==='cjs'?`function present${stem}(rows){return rows;}module.exports={present${stem}};\n`:`export function present${stem}(rows${d.lang==='ts'?':unknown':''}){return rows;}\n`;
 if(type==='viewmodel')return viewmodelBody(name,d,sourceFile);
 if(type==='controller')return controllerBody(name,d,sourceFile);
 if(type==='route')return routeBody(name,d,sourceFile);
 if(type==='middleware'){if(d.module==='cjs')return `function ${camel(stem)}(req,res,next){if(req.headers['x-excli-block'])return res.status(403).json({error:'Forbidden'});next();}module.exports={${camel(stem)}};\n`;return d.lang==='ts'?`import type {RequestHandler} from 'express';\nexport const ${camel(stem)}:RequestHandler=(req,res,next)=>{if(req.headers['x-excli-block'])return res.status(403).json({error:'Forbidden'});next();};\n`:`export const ${camel(stem)}=(req,res,next)=>{if(req.headers['x-excli-block'])return res.status(403).json({error:'Forbidden'});next();};\n`;}
 if(type==='model')return d.lang==='ts'?`export type ${stem}={id:string;name:string};\n`:d.module==='cjs'?`class ${stem}Model{constructor(id,name){this.id=id;this.name=name;}}module.exports={${stem}Model};\n`:`export class ${stem}Model{constructor(id,name){this.id=id;this.name=name;}}\n`;
 if(type==='interface')return `export interface ${className} {\n  id: string;\n  name: string;\n}\n`;
 if(type==='class')return d.module==='cjs'?`class ${className} {constructor(name){this.name=name;}}\nmodule.exports={${className}};\n`:`export class ${className} {constructor(public name${d.lang==='ts'?':string':''}){}}\n`;
 if(type==='spec')return `# ${stem} API\n\n## Purpose\nManage ${name}.\n\n## Acceptance criteria\n- AC-${kebab(stem)}-01: GET returns the current collection.\n- AC-${kebab(stem)}-02: POST validates and creates a record.\n`;
 if(type==='test')return httpTestBody(name,d);
 return `export const ${camel(stem)}='${name}';\n`;
}
function httpTestBody(name:string,d:Detection):string{
 const stem=pascal(name.split('/').at(-1)||name),modulePath=relative(join(d.root,'test'),join(d.root,d.sourceRoot,`app.${d.lang}`)).split(sep).join('/').replace(/\.(ts|js)$/,'');
 const appSpec=d.module==='esm'?`${modulePath.startsWith('.')?modulePath:`./${modulePath}`}.js`:`${modulePath.startsWith('.')?modulePath:`./${modulePath}`}.js`;
 const base=d.module==='cjs'?`const {test}=require('node:test');const assert=require('node:assert/strict');const {app}=require('${appSpec}');\n`:`import {test} from 'node:test';import assert from 'node:assert/strict';import {app} from '${appSpec}';\n`;
 const invalid=d.validation==='none'?'':`const invalid=await fetch(url,{method:'POST',headers:{'content-type':'application/json'},body:'{}'});assert.equal(invalid.status,400);`;
 return `${base}test('AC-${kebab(name)}-01: ${stem} endpoint persists records through HTTP',async()=>{const server=app.listen(0);try{await new Promise(resolve=>server.once('listening',resolve));const address=server.address();if(!address||typeof address==='string')throw new Error('server did not bind');const url='http://127.0.0.1:'+address.port+'/${kebab(name)}';${invalid}const createdResponse=await fetch(url,{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({name:'Generated test record'})});assert.equal(createdResponse.status,201);const created=await createdResponse.json();assert.ok(created.id);assert.equal(created.name,'Generated test record');const rows=await(await fetch(url)).json();assert.ok(rows.some(user=>String(user.id)===String(created.id)));}finally{await new Promise((resolve,reject)=>server.close(error=>error?reject(error):resolve()));}});\n`;
}
function resourceTypes(arch:string):string[]{return arch==='mvvm'?['repository','model','service','view','viewmodel','schema','controller','route','test']:['repository','model','service','schema','controller','route','test'];}

export function generateComponent(type:string,name:string,d:Detection,options:GenerateOptions):GenerateResult{
 if(!validTypes.includes(type))throw new Error(`Unsupported component type: ${type}`);
 if(d.hasPackage===false)throw new Error('No package.json found in this directory or any parent directory.');
 if(!d.isExpress&&!options.forceDetect)throw new Error('No Express project detected (express is not a dependency). Use --force-detect to override detection.');
 if(type==='interface'&&d.lang!=='ts')throw new Error('Interfaces require a TypeScript project.');
 const lang=d.lang,ext=lang==='ts'?'ts':'js',parts=name.split('/').filter(Boolean).map(kebab);
 if(!parts.length||parts.some(x=>!x))throw new Error('Component name must contain letters or numbers.');
 const normalized=parts.join('/'),stem=parts.at(-1)!,types=type==='resource'?resourceTypes(d.arch):[type];
 const plan=new Map<string,string>(),safeUpdates=new Set<string>(),hints:string[]=[];
 for(const currentType of types){
  const defaultFile=componentPath(d.arch,currentType,normalized,d.sourceRoot,lang);
  const relativeFile=options.path&&['interface','class'].includes(currentType)?(options.path.endsWith(`.${ext}`)?options.path:join(options.path,`${stem}.${currentType}.${ext}`)):options.flat&&currentType!=='test'&&currentType!=='spec'?join(d.sourceRoot,folders[currentType]||'components',`${stem}.${currentType}.${ext}`):defaultFile;
  const actual=resolve(d.root,relativeFile),sibling=currentType==='class'?'interface':currentType==='interface'?'class':'';
  const siblingFile=sibling?join(d.root,componentPath(d.arch,sibling,normalized,d.sourceRoot,lang)):'';
  const symbol=sibling&&existsSync(siblingFile)?`${pascal(stem)}${currentType==='class'?'Class':'Interface'}`:undefined;
  const body=componentBody(currentType,normalized,d,actual,symbol);plan.set(actual,body);
  if(!options.noBarrel&&!options.flat&&!['interface','class','test','spec','controller','route','repository','service','model','schema'].includes(currentType)){
   const barrel=join(dirname(actual),`index.${ext}`),current=plan.get(barrel)||(existsSync(barrel)?readFileSync(barrel,'utf8'):'// excli:exports\n');
   plan.set(barrel,addExport(current,exportSpecifier(barrel,actual,lang,d.module,true),d.module));safeUpdates.add(barrel);
  }
  if(currentType==='route'){
   const app=join(d.root,d.sourceRoot,`app.${ext}`);
   if(!existsSync(app))hints.push(`Could not auto-mount route: ${app} was not found.`);
   else{const importPath=exportSpecifier(app,actual,lang,d.module,true),router=`${pascal(stem)}Router`,mount=`/${normalized}`;const updated=routeWiring(readFileSync(app,'utf8'),d.module==='cjs'?`const { ${router} } = require('${importPath}');`:`import { ${router} } from '${importPath}';`,`app.use('${mount}', ${router});`);if(updated){plan.set(app,updated);safeUpdates.add(app);}else hints.push(`Could not auto-mount route: ${app} has no // excli:routes marker.`);}
  }
 }
 const primary=type==='resource'?undefined:options.path&&['interface','class'].includes(type)?resolve(d.root,options.path.endsWith(`.${ext}`)?options.path:join(options.path,`${stem}.${type}.${ext}`)):resolve(d.root,componentPath(d.arch,type,normalized,d.sourceRoot,lang));
 if((type==='interface'||type==='class')&&!options.noExport&&primary){const pkgPath=join(d.root,'package.json'),pkg=existsSync(pkgPath)?JSON.parse(readFileSync(pkgPath,'utf8')) as Record<string,unknown>:{};const tsconfigPath=join(d.root,'tsconfig.json'),tsconfig=existsSync(tsconfigPath)?JSON.parse(readFileSync(tsconfigPath,'utf8')) as Record<string,unknown>:{};const entry=resolveEntry(pkg,d.sourceRoot,lang,d.entry,tsconfig);const entryPath=join(d.root,entry),current=plan.get(entryPath)||(existsSync(entryPath)?readFileSync(entryPath,'utf8'):'// excli:exports\n');plan.set(entryPath,addExport(current,exportSpecifier(entryPath,primary,lang,d.module,true),d.module));safeUpdates.add(entryPath);}
 for(const [path,content]of plan){if(existsSync(path)&&!safeUpdates.has(path)&&!options.force)throw new Error(`Refusing to overwrite ${path}; use --force`);}
 const results:string[]=[];for(const [path,content]of plan){const exists=existsSync(path),unchanged=exists&&readFileSync(path,'utf8')===content;results.push(`${options.dryRun?'Would write':unchanged?'Unchanged':exists?'Updated':'Created'} ${path}`);if(!options.dryRun&&!unchanged)atomicWrite(path,content);}
 return {files:results,hints};
}
