import { mkdtempSync, readdirSync, rmSync, readFileSync, mkdirSync, writeFileSync, statSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { spawnSync, spawn } from 'node:child_process';

type Combo={id:string;arch:string;lang:'ts'|'js';orm:string;db:string;validation:string;cjs:boolean};
const matrix:Combo[]=[
 {id:'rest-mvc-ts-zod',arch:'mvc',lang:'ts',orm:'none',db:'',validation:'zod',cjs:false},
 {id:'rest-mvvm-ts-prisma',arch:'mvvm',lang:'ts',orm:'prisma',db:'sqlite',validation:'zod',cjs:false},
 {id:'rest-sdd-ts-drizzle-valibot',arch:'sdd',lang:'ts',orm:'drizzle',db:'sqlite',validation:'valibot',cjs:false},
 {id:'api-layered-ts-typeorm-joi',arch:'layered',lang:'ts',orm:'typeorm',db:'sqlite',validation:'joi',cjs:false},
 {id:'mongo-mvc-ts-mongoose-class-validator',arch:'mvc',lang:'ts',orm:'mongoose',db:'mongodb',validation:'class-validator',cjs:false},
 {id:'rest-mvc-js-esm-none',arch:'mvc',lang:'js',orm:'none',db:'',validation:'none',cjs:false},
 {id:'rest-mvvm-js-esm-valibot',arch:'mvvm',lang:'js',orm:'none',db:'',validation:'valibot',cjs:false},
 {id:'rest-sdd-js-esm-joi',arch:'sdd',lang:'js',orm:'none',db:'',validation:'joi',cjs:false},
 {id:'api-layered-js-esm',arch:'layered',lang:'js',orm:'none',db:'',validation:'none',cjs:false},
 {id:'rest-mvc-js-cjs-zod',arch:'mvc',lang:'js',orm:'none',db:'',validation:'zod',cjs:true},
 {id:'rest-mvc-ts-none',arch:'mvc',lang:'ts',orm:'none',db:'',validation:'none',cjs:false},
 {id:'rest-mvvm-ts-none',arch:'mvvm',lang:'ts',orm:'none',db:'',validation:'none',cjs:false},
 {id:'rest-sdd-ts-none',arch:'sdd',lang:'ts',orm:'none',db:'',validation:'none',cjs:false},
 {id:'rest-layered-ts-none',arch:'layered',lang:'ts',orm:'none',db:'',validation:'none',cjs:false},
 {id:'rest-mvc-js-esm-prisma',arch:'mvc',lang:'js',orm:'prisma',db:'sqlite',validation:'zod',cjs:false},
 {id:'rest-mvvm-js-esm-drizzle',arch:'mvvm',lang:'js',orm:'drizzle',db:'sqlite',validation:'none',cjs:false},
 {id:'rest-layered-js-esm-mongoose',arch:'layered',lang:'js',orm:'mongoose',db:'mongodb',validation:'joi',cjs:false},
 {id:'rest-sdd-js-cjs-prisma',arch:'sdd',lang:'js',orm:'prisma',db:'sqlite',validation:'valibot',cjs:true},
 {id:'rest-mvc-js-cjs-drizzle',arch:'mvc',lang:'js',orm:'drizzle',db:'sqlite',validation:'joi',cjs:true},
 {id:'rest-mvvm-js-cjs-mongoose',arch:'mvvm',lang:'js',orm:'mongoose',db:'mongodb',validation:'none',cjs:true},
];
const argv=process.argv.slice(2);const pick=(key:string,fallback:string)=>{const i=argv.indexOf(key);return i<0?fallback:argv[i+1]||fallback;};const one=pick('--combo','');const pmArg=pick('--pm','all');const fast=argv.includes('--fast');
const selected=matrix.filter(x=>!one||x.id===one||x.id.startsWith(one));if(!selected.length)throw new Error(`Unknown e2e combo: ${one}`);
const managers=(pmArg==='all'?['npm','pnpm','bun']:[pmArg]).filter(x=>['npm','pnpm','bun'].includes(x));if(!managers.length)throw new Error(`Unsupported package manager: ${pmArg}`);
const combos=fast?selected.slice(0,3):selected;const cliDir=resolve(import.meta.dir,'..'),dist=join(cliDir,'dist/index.js');
const temp=mkdtempSync(join(tmpdir(),'excli-e2e-')),packDir=join(temp,'pack');
const run=(cmd:string,args:string[],cwd:string,env:NodeJS.ProcessEnv=process.env):string=>{const executable=Bun.which(cmd)||cmd;const r=spawnSync(executable,args,{cwd,encoding:'utf8',env,stdio:'pipe'});if(r.status!==0)throw new Error(`${cmd} ${args.join(' ')} failed at ${cwd} (${r.status}; ${r.error?.message||'no process error'})\n${r.stdout}\n${r.stderr}`);return r.stdout;};
const runPm=(pm:string,args:string[],cwd:string,env:NodeJS.ProcessEnv=process.env)=>pm==='pnpm'&&Bun.which('pnpm')?run('pnpm',args,cwd,env):pm==='pnpm'?run('npx',['--yes','pnpm@latest',...args],cwd,env):run(pm,args,cwd,env);
const rows:Array<[string,string,string]>=[];let port=3300;
function installCli(pm:string,runner:string,tar:string){if(pm==='npm'||pm==='pnpm'){run('npm',['init','-y'],runner);run('npm',['install','--no-audit','--no-fund',tar],runner);}else{run('bun',['init','-y'],runner);run('bun',['add','-d',tar],runner);}}
function cliBin(runner:string){return join(runner,'node_modules','.bin',process.platform==='win32'?'excli.cmd':'excli');}
function runCli(pm:string,runner:string,args:string[],cwd:string){if(pm==='npm')return run('npm',['exec','--prefix',runner,'--','excli',...args],cwd);return run(cliBin(runner),args,cwd);}
function stopServer(child:ReturnType<typeof spawn>):void{if(child.pid&&process.platform!=='win32'){try{process.kill(-child.pid,'SIGTERM');}catch{child.kill();}}else child.kill();}
function assertReadableSources(root:string):void{for(const entry of readdirSync(root,{recursive:true})){const path=join(root,String(entry));if(/(^|[\\/])(node_modules|dist|generated|\.git)([\\/]|$)/.test(path)||!/\.(?:ts|js|mjs)$/.test(path)||!statSync(path).isFile())continue;const source=readFileSync(path,'utf8');for(const [index,line]of source.split(/\r?\n/).entries())if(line.length>120)throw new Error(`Generated source exceeds 120 columns: ${path}:${index+1} (${line.length})`);}}
async function startMongo(project:string):Promise<{child:ReturnType<typeof spawn>;uri:string}>{
 const script=join(project,'.e2e-mongo.mjs');writeFileSync(script,`import { MongoMemoryServer } from 'mongodb-memory-server';
const mongo = await MongoMemoryServer.create();
console.log(JSON.stringify({ uri: mongo.getUri('excli') }));
process.on('SIGTERM', async () => {
  await mongo.stop();
  process.exit(0);
});
await new Promise(() => {});
`);
 const child=spawn('node',[script],{cwd:project,stdio:['ignore','pipe','pipe']});
 return new Promise((resolve,reject)=>{let output='',errors='';const timer=setTimeout(()=>{child.kill('SIGTERM');reject(new Error(`MongoDB memory server timed out: ${errors}`));},180_000);child.stdout.on('data',chunk=>{output+=String(chunk);for(const line of output.split(/\r?\n/)){try{const result=JSON.parse(line) as {uri?:string};if(result.uri){clearTimeout(timer);resolve({child,uri:result.uri});return;}}catch{}}});child.stderr.on('data',chunk=>{errors+=String(chunk);});child.once('error',error=>{clearTimeout(timer);reject(error);});child.once('exit',code=>{clearTimeout(timer);reject(new Error(`MongoDB memory server exited (${code}): ${errors}`));});});
}
try{
 mkdirSync(packDir,{recursive:true});run('npm',['pack','--pack-destination',packDir],cliDir);const tar=join(packDir,readdirSync(packDir).find(x=>x.endsWith('.tgz'))!);
 for(const pm of managers)for(const combo of combos){const id=`${pm}:${combo.id}`,runner=join(temp,`${pm}-${combo.id}`),project=join(runner,'project');let server:ReturnType<typeof spawn>|undefined,mongoServer:ReturnType<typeof spawn>|undefined,mongoUri:string|undefined;port++;
 try{
  mkdirSync(runner,{recursive:true});installCli(pm,runner,tar);const newArgs=['new',project,'--lang',combo.lang,'--arch',combo.arch,'--orm',combo.orm,'--validation',combo.validation,'--pm',pm,'--no-install','--no-git','--agents','none'];if(combo.db)newArgs.push('--db',combo.db);if(combo.cjs)newArgs.push('--cjs');
  runCli(pm,runner,newArgs,runner);runPm(pm,pm==='npm'?['install','--no-audit','--no-fund']:['install'],project);
  runPm(pm,['run','typecheck'],project);runPm(pm,pm==='bun'?['run','test']:['test'],project);runPm(pm,['run','build'],project);
  if(combo.orm==='mongoose'){const mongo=await startMongo(project);mongoServer=mongo.child;mongoUri=mongo.uri;}const env={...process.env,PORT:String(port),...(mongoUri?{DATABASE_URL:mongoUri}:{})};if(combo.orm!=='none')runPm(pm,pm==='npm'?['ci','--omit=dev']:pm==='pnpm'?['install','--prod']:['install','--production'],project,env);const start=['run','start'];server=spawn(pm,start,{cwd:project,stdio:'ignore',env,detached:process.platform!=='win32'});let health='';for(let i=0;i<30;i++){try{health=await(await fetch(`http://127.0.0.1:${port}/health`)).text();if(health)break;}catch{}await new Promise(r=>setTimeout(r,400));}
  if(!health.includes('"ok"'))throw new Error('GET /health did not return status ok');const users=await(await fetch(`http://127.0.0.1:${port}/users`)).json() as unknown;if(!Array.isArray(users))throw new Error('GET /users did not return a list');const missing=await fetch(`http://127.0.0.1:${port}/missing`);if(missing.status!==404)throw new Error('unknown route did not return 404');if(combo.validation!=='none'){const invalid=await fetch(`http://127.0.0.1:${port}/users`,{method:'POST',headers:{'content-type':'application/json'},body:'{}'});if(invalid.status!==400)throw new Error('invalid user input did not return 400');}if(combo.orm!=='none'){const created=await fetch(`http://127.0.0.1:${port}/users`,{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({name:'Persistence check'})});if(created.status!==201)throw new Error(`database-backed create returned ${created.status}`);const createdBody=await created.json() as Record<string,unknown>;const firstList=await(await fetch(`http://127.0.0.1:${port}/users`)).json() as Array<Record<string,unknown>>;const secondList=await(await fetch(`http://127.0.0.1:${port}/users`)).json() as Array<Record<string,unknown>>;if(!firstList.some(user=>user.name==='Persistence check')||!secondList.some(user=>String(user.id)===String(createdBody.id)))throw new Error('created user was not persisted across list requests');stopServer(server);server=undefined;await new Promise(r=>setTimeout(r,500));server=spawn(pm,start,{cwd:project,stdio:'ignore',env,detached:process.platform!=='win32'});let restarted='';for(let i=0;i<30;i++){try{restarted=await(await fetch(`http://127.0.0.1:${port}/health`)).text();if(restarted)break;}catch{}await new Promise(r=>setTimeout(r,400));}if(!restarted.includes('\"ok\"'))throw new Error('server did not restart after database write');const persisted=await(await fetch(`http://127.0.0.1:${port}/users`)).json() as Array<Record<string,unknown>>;if(!persisted.some(user=>String(user.id)===String(createdBody.id)))throw new Error('created user did not persist after server restart');}
  stopServer(server);server=undefined;if(mongoServer){mongoServer.kill('SIGTERM');mongoServer=undefined;}
  if(combo.orm!=='none')runPm(pm,['install'],project,env);
  const gen=(...args:string[])=>runCli(pm,runner,args,project);
  gen('g','resource','users/profile');gen('g','route','users/profile','--force');gen('g','resource','items');
  if(combo.lang==='ts'){gen('g','interface','user-dto');gen('g','class','mailer');}else gen('g','class','mailer');
  const appFile=join(project,'src/app.'+(combo.lang==='ts'?'ts':'js'));const app=readFileSync(appFile,'utf8');if((app.split("app.use('/users/profile'").length-1)!==1)throw new Error('route wiring was not idempotent');
  runPm(pm,pm==='bun'?['run','test']:['test'],project);assertReadableSources(project);runPm(pm,['run','typecheck'],project);rows.push([id,'PASS','']);
 }catch(error){if(server)stopServer(server);if(mongoServer)mongoServer.kill('SIGTERM');rows.push([id,'FAIL',error instanceof Error?error.message:String(error)]);process.exitCode=1;}finally{rmSync(runner,{recursive:true,force:true});}
 }
}finally{rmSync(temp,{recursive:true,force:true});}
console.log(`Package manager | Combo | Result\n--- | --- | ---\n${rows.map(([a,b,c])=>`${a} | ${b} | ${c.replaceAll('\n',' ')}`).join('\n')}`);
const passed=rows.filter(([,result])=>result==='PASS').length,reportRows=rows.map(([id,result,details])=>{const [pm,combo]=id.split(':');return `| ${pm} | ${combo} | ${result} |${details?` ${details.replaceAll('\n',' ')}`:''}`;});
writeFileSync(join(cliDir,'E2E-REPORT.md'),`# CLI e2e verification\n\n${passed}/${rows.length} package-manager and stack combinations passed. Every combination used the packed CLI, installed the scaffold using its selected package manager, ran generated tests before and after component generation, typechecked, built, and exercised HTTP routes. ORM combinations POSTed a user, verified it on subsequent GET requests, restarted the server, then verified the same record remained in the database. Generated TypeScript and JavaScript sources were scanned for lines over 120 columns.\n\n| Package manager | Stack combo | Result | Details |\n| --- | --- | --- | --- |\n${reportRows.join('\n')}\n`);
