#!/usr/bin/env node
import { parseArgs, type CliArgs } from './args.js';
import { createInterface } from 'node:readline/promises';
import { stdin, stdout } from 'node:process';
import { detect } from '../modules/detect/index.js';
import { catalog } from '../modules/catalog/index.js';
import { scaffold, type ScaffoldOptions } from '../modules/scaffold/index.js';
import { generateComponent } from '../modules/generate/index.js';
import { doctorReport } from '../modules/doctor/index.js';
import { planAdd } from '../modules/add/index.js';
import { existsSync, readFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { join } from 'node:path';
import { displayPath } from '../shared/paths.js';
const currentVersion='0.1.0';
export function helpText(command?:string):string{
 const global=`excli — Express project scaffolding

Project commands
  new <name> [options]          Create a project
  add <orm|validation|agents>   Add a project layer
  doctor [--json]               Inspect the current project

Code generation
  g|generate <type> <name>      Generate a component
  new component <type> <name>   Generate a component

Discovery
  templates [--json]            List presets and layers

Global options
  -h, --help  -v, --version  --dry-run  --json
  --lang ts|js --arch mvc|mvvm|sdd|layered
  --orm none|prisma|drizzle|typeorm|mongoose --db postgres|mysql|sqlite|mongodb
  --validation none|zod|valibot|joi|class-validator
  --agents agents-md,claude,cursor,copilot,none --pm npm|pnpm|bun
  --install / --no-install --git / --no-git --yes --force

Examples
  excli new api --arch mvc --lang ts --validation zod
  excli g controller users --dry-run
  excli new component interface user-dto --name user-dto
`;
 const commands:Record<string,string>={new:'excli new <project-name>\n\nOptions: --template, --lang, --arch, --orm, --db, --validation, --pm, --agents, --install, --git, --force, --yes, --dry-run\n',generate:'excli generate <type> <name>\n\nAliases: g, new component\nOptions: --name/-name/-n, --path, --flat, --no-barrel, --no-export, --force-detect, --force, --dry-run\nTypes: controller, service, route, model, middleware, schema, repository, viewmodel, view, spec, interface, class, resource, test\n',g:'excli g <type> <name>\n\nUse excli generate --help for component types and options.\n',templates:'excli templates [--json]\nLists presets and layer choices.\n',add:'excli add <orm|validation|agents> [value]\n',doctor:'excli doctor [--json]\nReports detected project details and problems.\n'};
 return command?commands[command]||global:global;
}
function printFiles(files:string[]):void{for(const item of files){const match=/^(Would write|Created|Updated) (.*)$/.exec(item);if(match)console.log(`${match[1]} ${displayPath(match[2]!)}`);else console.log(item);}}
function bool(a:CliArgs,key:string,def=false):boolean{return typeof a[key]==='boolean'?a[key] as boolean:def;}
function text(a:CliArgs,key:string,fallback:string):string{const v=a[key];return typeof v==='string'?v:fallback;}
function scaffoldOptions(a:CliArgs):ScaffoldOptions{
 const cjs=bool(a,'cjs');const pm=text(a,'pm',detect().pm);if(!['npm','pnpm','bun'].includes(pm))throw new Error(`Unsupported package manager: ${pm}`);
 const agents=text(a,'agents','agents-md,claude').split(',').map(x=>x.trim()).filter(Boolean);const valid=['agents-md','claude','cursor','copilot','none'];for(const id of agents)if(!valid.includes(id))throw new Error(`Unknown agent selection: ${id}`);
 return {lang:text(a,'lang','ts') as ScaffoldOptions['lang'],arch:text(a,'arch','mvc') as ScaffoldOptions['arch'],orm:text(a,'orm','none') as ScaffoldOptions['orm'],db:text(a,'db',text(a,'orm','none')==='mongoose'?'mongodb':text(a,'orm','none')==='prisma'||text(a,'orm','none')==='drizzle'?'sqlite':text(a,'orm','none')==='none'?'':'postgres'),validation:text(a,'validation','zod') as ScaffoldOptions['validation'],pm:pm as ScaffoldOptions['pm'],agents,cjs,force:bool(a,'force'),dryRun:bool(a,'dry-run'),install:!bool(a,'no-install')&&!bool(a,'dry-run'),git:!bool(a,'no-git'),template:text(a,'template','')||undefined};
}
function applyTemplate(args:CliArgs):void{
 const id=text(args,'template','');if(!id)return;const template=catalog.templates.find(item=>item.id===id);if(!template)throw new Error(`Unknown or invalid template: ${id}`);
 args.arch=template.selection.arch;args.lang=template.selection.lang;args.orm=template.selection.orm;args.validation=template.selection.validation;if(template.selection.db)args.db=template.selection.db;
}
async function chooseTemplate(args:CliArgs):Promise<void>{
 if(!stdin.isTTY||bool(args,'yes')||args.template||['lang','arch','orm','validation','db','pm','agents'].some(key=>args[key]!==undefined))return;
 console.log('Templates');for(const item of catalog.templates)console.log(`  ${item.id} — ${item.description}`);
 const prompt=createInterface({input:stdin,output:stdout});try{args.template=(await prompt.question('Template id (Enter for rest-mvc-ts-zod): ')).trim()||catalog.templates.find(x=>x.id==='rest-mvc-ts-zod')?.id||catalog.templates[0]?.id||'';}finally{prompt.close();}
}
async function doAdd(kind:string,value:string|boolean|undefined,dryRun=false):Promise<void>{
 const d=detect();if(!d.isExpress)throw new Error('No Express project detected. Run this inside an Express project.');if(!['orm','validation','agents'].includes(kind))throw new Error(`Unsupported layer type: ${kind}`);
 const configPath=join(d.root,'excli.json'),config=existsSync(configPath)?JSON.parse(readFileSync(configPath,'utf8')) as Record<string,unknown>:{lang:d.lang,arch:d.arch,orm:d.orm,validation:d.validation,sourceRoot:d.sourceRoot,entry:d.entry};
 const requested=typeof value==='string'?value:(kind==='agents'?'agents-md':'none');const pkgPath=join(d.root,'package.json'),manifest=JSON.parse(readFileSync(pkgPath,'utf8')) as Record<string,unknown>;
 const plan=planAdd({config,manifest,kind:kind as 'orm'|'validation'|'agents',value:requested,module:d.module});if(dryRun){console.log(`Would update ${displayPath(configPath,d.root)}`);console.log(`Would update ${displayPath(pkgPath,d.root)}`);for(const path of plan.files.keys())console.log(`Would create ${path}`);return;}const {atomicWrite}=await import('../shared/fs.js');atomicWrite(configPath,JSON.stringify(plan.config,null,2)+'\n');atomicWrite(pkgPath,JSON.stringify(plan.manifest,null,2)+'\n');
 for(const [path,content]of plan.files){const full=join(d.root,path);if(existsSync(full)){console.log(`Skipped existing ${displayPath(full,d.root)}`);continue;}atomicWrite(full,content);console.log(`Created ${displayPath(full,d.root)}`);}
 if(kind!=='agents'&&requested!=='none'){const r=spawnSync(d.pm,['install'],{cwd:d.root,stdio:'inherit'});if(r.status!==0)throw new Error(`${d.pm} install failed`);}console.log(`Added ${kind}: ${requested}`);
}
export async function run(argv=process.argv.slice(2)):Promise<void>{
 const a=parseArgs(argv),cmd=a._[0];if(a.help||a.h){console.log(helpText(a._[0]));return;}if(a.version||a.v){console.log(currentVersion);return;}if(!cmd){console.log(helpText());return;}
 if(['new','init','create'].includes(cmd)){
  if(a._[1]==='component'||a._[1]==='c'){const type=a._[2]||'',name=text(a,'name',a._[3]||'');if(!type||!name)throw new Error('Usage: excli new component <type> <name>');const result=generateComponent(type,name,detect(),{force:bool(a,'force'),dryRun:bool(a,'dry-run'),flat:bool(a,'flat'),noBarrel:bool(a,'no-barrel'),noExport:bool(a,'no-export'),forceDetect:bool(a,'force-detect'),path:text(a,'path','')||undefined});printFiles(result.files);for(const h of result.hints)console.log(`Hint: ${h}`);return;}
  await chooseTemplate(a);applyTemplate(a);const result=await scaffold(a._[1]||'.',scaffoldOptions(a));printFiles(result.files);console.log(`Next: ${result.next}`);return;
 }
 if(['g','generate'].includes(cmd)){const type=a._[1]||'',name=text(a,'name',a._[2]||'');if(!type||!name)throw new Error('Usage: excli g <type> <name>');const result=generateComponent(type,name,detect(),{force:bool(a,'force'),dryRun:bool(a,'dry-run'),flat:bool(a,'flat'),noBarrel:bool(a,'no-barrel'),noExport:bool(a,'no-export'),forceDetect:bool(a,'force-detect'),path:text(a,'path','')||undefined});printFiles(result.files);for(const h of result.hints)console.log(`Hint: ${h}`);return;}
 if(['templates','list','ls'].includes(cmd)){const data={presets:catalog.presets,layers:catalog.layers};console.log(a.json?JSON.stringify({templates:catalog.templates.map(({id,name,description})=>({id,name,description})),layers:catalog.layers},null,2):`Templates\n${catalog.templates.map(x=>`  ${x.id} — ${x.name}: ${x.description}`).join('\n')}\n\nLayer options\n${JSON.stringify(catalog.layers,null,2)}`);return;}
 if(cmd==='doctor'){const report=doctorReport(detect());console.log(a.json?JSON.stringify(report,null,2):`Express project: ${report.isExpress?'yes':'no'}\nLanguage: ${report.lang}\nPackage manager: ${report.pm}\nArchitecture: ${report.arch}\nORM: ${report.orm}\nValidation: ${report.validation}\nEntry: ${report.entry}\nNode: ${report.node}\nBun: ${report.bun||'not detected'}\nProblems: ${report.problems.join('; ')||'none'}`);if(report.problems.length)process.exitCode=1;return;}
 if(cmd==='add'){const kind=a._[1];if(!kind)throw new Error('Usage: excli add <orm|validation|agents> [value]');await doAdd(kind,a._[2],bool(a,'dry-run'));return;}
 throw new Error(`Unknown command: ${cmd}. Run excli --help for commands.`);
}
