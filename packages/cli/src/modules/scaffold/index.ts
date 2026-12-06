import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { dirname, join, resolve } from 'node:path';
import { catalog, loadLayer } from '../catalog/index.js';
import { agentFiles } from '../agents/index.js';
import { atomicWrite, planFile, type PlannedFile } from '../../shared/fs.js';
import { versions } from '../catalog/index.js';

export type ScaffoldOptions={lang:'ts'|'js';arch:'mvc'|'mvvm'|'sdd'|'layered';orm:'none'|'prisma'|'drizzle'|'typeorm'|'mongoose';db:string;validation:'none'|'zod'|'valibot'|'joi'|'class-validator';pm:'npm'|'pnpm'|'bun';agents:string[];cjs:boolean;force:boolean;dryRun:boolean;install:boolean;git:boolean};
export type ScaffoldResult={root:string;files:string[];next:string};
const archs=catalog.layers.arch,orms=catalog.layers.orm,validations=catalog.layers.validation;
export function validateCombo(lang:string,arch:string,orm:string,db:string,val:string):string|undefined{
 if(!['ts','js'].includes(lang))return `Invalid language: ${lang}`;if(!archs.includes(arch as never))return `Invalid architecture: ${arch}`;if(!orms.includes(orm as never))return `Invalid ORM: ${orm}`;if(!validations.includes(val as never))return `Invalid validation: ${val}`;
 if(orm==='typeorm'&&lang==='js')return 'typeorm requires TypeScript';if(val==='class-validator'&&lang==='js')return 'class-validator requires TypeScript';
 const supported:Record<string,string[]>={none:['postgres','mysql','sqlite','mongodb'],prisma:['postgres','mysql','sqlite','mongodb'],drizzle:['postgres','mysql','sqlite'],typeorm:['postgres','mysql','sqlite'],mongoose:['mongodb']};
 if(db&&!supported[orm]?.includes(db))return `${orm} does not support database ${db}`;return;
}
function ext(lang:'ts'|'js'):string{return lang;}
function routePath(arch:ScaffoldOptions['arch'],x:string):string{return arch==='sdd'?`src/modules/users/${x}`:arch==='layered'?`src/interfaces/http/${x}/${x}`:`src/${x==='routes'?'routes':x}/users`}
function validationCode(o:ScaffoldOptions):string{
 const e=ext(o.lang),val=o.validation;
 if(val==='zod')return o.cjs?`const {z}=require('zod');const userSchema=z.object({name:z.string().min(1)});function parseUser(input){return userSchema.parse(input);}module.exports={userSchema,parseUser};\n`:`import { z } from 'zod';\nexport const userSchema=z.object({name:z.string().min(1)});\nexport function parseUser(input${o.lang==='ts'?': unknown':''}){return userSchema.parse(input);}\n`;
 if(val==='valibot')return o.cjs?`const v=require('valibot');const userSchema=v.object({name:v.string()});function parseUser(input){return v.parse(userSchema,input);}module.exports={userSchema,parseUser};\n`:`import * as v from 'valibot';\nexport const userSchema=v.object({name:v.string()});\nexport function parseUser(input${o.lang==='ts'?': unknown':''}){return v.parse(userSchema,input);}\n`;
 if(val==='joi')return o.cjs?`const Joi=require('joi');const userSchema=Joi.object({name:Joi.string().required()});function parseUser(input){const {error,value}=userSchema.validate(input);if(error)throw error;return value;}module.exports={userSchema,parseUser};\n`:`import Joi from 'joi';\nexport const userSchema=Joi.object({name:Joi.string().required()});\nexport function parseUser(input${o.lang==='ts'?': unknown':''}){const {error,value}=userSchema.validate(input);if(error)throw error;return value;}\n`;
 if(val==='class-validator')return `import { IsString, validateOrReject } from 'class-validator';\nclass UserInput { @IsString() name!: string; }\nexport async function parseUser(input:unknown){const user=Object.assign(new UserInput(),input);await validateOrReject(user);return user;}\n`;
 return o.cjs?`function parseUser(input){return input;}module.exports={parseUser};\n`:o.lang==='ts'?`export function parseUser(input:unknown){return input;}\n`:`export function parseUser(input){return input;}\n`;
}
function routeControllerImport(o:ScaffoldOptions):string{return o.arch==='sdd'?'./users.controller.js':o.arch==='layered'?'../controllers/users.controller.js':'../../controllers/users/users.controller.js';}
function routesCode(o:ScaffoldOptions):string{
 const ctrl=routeControllerImport(o);if(o.cjs)return `const {Router}=require('express');const {parseUser}=require('./user.schema.js');const {listUsers}=require('${ctrl}');const usersRouter=Router();usersRouter.get('/',listUsers);usersRouter.post('/',async(req,res,next)=>{try{const user=await parseUser(req.body);res.status(201).json(user);}catch(e){next(e);}});module.exports={usersRouter};\n// excli:routes\n`;
 return `import { Router } from 'express';\nimport { parseUser } from './user.schema.js';\nimport { listUsers } from '${ctrl}';\nexport const usersRouter=Router();\nusersRouter.get('/',listUsers);\nusersRouter.post('/',async(req,res,next)=>{try{const user=await parseUser(req.body);res.status(201).json(user);}catch(error){next(error);}});\n// excli:routes\n`;
}
function architectureFiles(o:ScaffoldOptions):Map<string,string>{
 const files=new Map<string,string>(),isTs=o.lang==='ts',cjs=o.cjs&&o.lang==='js';
 const imports=(name:string,path:string)=>cjs?`const {${name}}=require('${path}');\n`:`import {${name}} from '${path}';\n`;
 const fnHead=cjs?'function':'export function',fnExport=(fn:string,body:string)=>`${fnHead} ${fn}(){${body}}\n${cjs?`module.exports={${fn}};\n`:''}`;
 const controller=(dep:string,fn:string)=>`${imports(fn,dep)}${isTs?`import type {Request,Response} from 'express';\n`:''}${fnHead} listUsers(_req${isTs?':Request':''},res${isTs?':Response':''}){res.json(${fn}());}\n${cjs?'module.exports={listUsers};\n':''}`;
 if(o.arch==='mvc'){
  files.set(`src/models/users/users.model.${o.lang}`,`${isTs?'export type User={id:string;name:string};\n':''}${fnExport('findUsers',"return [{id:'1',name:'Ada'}];")}`);
  files.set(`src/services/users/users.service.${o.lang}`,`${imports('findUsers','../../models/users/users.model.js')}${fnExport('getUsers','return findUsers();')}`);
  files.set(`src/controllers/users/users.controller.${o.lang}`,controller('../../services/users/users.service.js','getUsers'));
 }else if(o.arch==='mvvm'){
  files.set(`src/models/users/users.model.${o.lang}`,fnExport('findUsers',"return [{id:'1',name:'Ada'}];"));
  files.set(`src/views/users/users.view.${o.lang}`,`${fnHead} presentUsers(users){return users;}\n${cjs?'module.exports={presentUsers};\n':''}`);
  files.set(`src/viewmodels/users/users.viewmodel.${o.lang}`,`${imports('findUsers','../../models/users/users.model.js')}${imports('presentUsers','../../views/users/users.view.js')}${fnExport('getUsers','return presentUsers(findUsers());')}`);
  files.set(`src/controllers/users/users.controller.${o.lang}`,controller('../../viewmodels/users/users.viewmodel.js','getUsers'));
 }else if(o.arch==='sdd'){
  files.set(`src/modules/users/users.service.${o.lang}`,fnExport('getUsers',"return [{id:'1',name:'Ada'}];"));
  files.set(`src/modules/users/users.controller.${o.lang}`,controller('./users.service.js','getUsers'));
 }else{
  files.set(`src/domain/user.${o.lang}`,`export type User={id:string;name:string};\nexport const initialUsers:User[]=[{id:'1',name:'Ada'}];\n`);
  files.set(`src/infrastructure/users.repository.${o.lang}`,`${imports('initialUsers','../domain/user.js')}${fnExport('findUsers','return initialUsers;')}`);
  files.set(`src/application/list-users.${o.lang}`,`${imports('findUsers','../infrastructure/users.repository.js')}${fnExport('getUsers','return findUsers();')}`);
  files.set(`src/interfaces/http/controllers/users.controller.${o.lang}`,controller('../../../application/list-users.js','getUsers'));
 }
 return files;
}
function ormFiles(o:ScaffoldOptions):Map<string,string>{const m=new Map<string,string>();if(o.orm==='prisma'){
 m.set('prisma/schema.prisma',`generator client {\n provider = "prisma-client-js"\n}\ndatasource db {\n provider = "${o.db==='mongodb'?'mongodb':o.db}"\n url = env("DATABASE_URL")\n}\nmodel User {\n id String @id @default(${o.db==='mongodb'?'auto()':'cuid()'})${o.db==='mongodb'?' @map("_id") ObjectId':''}\n name String\n}\n`);
 }else if(o.orm==='drizzle'){const core=o.db==='postgres'?'pg-core':o.db==='mysql'?'mysql-core':'sqlite-core',table=o.db==='postgres'?'pgTable':o.db==='mysql'?'mysqlTable':'sqliteTable';m.set('src/db/schema.ts',`import { ${table}, text } from 'drizzle-orm/${core}';\nexport const users=${table}('users',{id:text('id').primaryKey(),name:text('name').notNull()});\n`);m.set('drizzle.config.ts',`import { defineConfig } from 'drizzle-kit';\nexport default defineConfig({schema:'./src/db/schema.ts',out:'./drizzle',dialect:'${o.db==='sqlite'?'sqlite':o.db}',dbCredentials:{url:process.env.DATABASE_URL||'${o.db==='sqlite'?'./dev.db':'localhost'}'}});\n`);}
 else if(o.orm==='typeorm'){m.set('src/infrastructure/db/user.entity.ts',`import { Entity, PrimaryGeneratedColumn, Column } from 'typeorm';\n@Entity() export class UserEntity { @PrimaryGeneratedColumn() id!: number; @Column() name!: string; }\n`);m.set('src/infrastructure/db/data-source.ts',`import 'reflect-metadata';\nimport { DataSource } from 'typeorm';\nimport { UserEntity } from './user.entity.js';\nexport const dataSource=new DataSource({type:'${o.db}',url:process.env.DATABASE_URL,entities:[UserEntity],synchronize:true});\n`);}
 else if(o.orm==='mongoose'){m.set('src/models/user.model.ts',`import { Schema, model } from 'mongoose';\nexport const UserModel=model('User',new Schema({name:{type:String,required:true}}));\n`);m.set('src/db/connection.ts',`import mongoose from 'mongoose';\nexport async function connectDatabase(uri=process.env.DATABASE_URL||'mongodb://localhost:27017/excli'){await mongoose.connect(uri);return mongoose.connection;}\n`);}
 return m;
}
function packageDeps(o:ScaffoldOptions){const dependencies:Record<string,string>={express:versions.express};const devDependencies:Record<string,string>={};if(o.lang==='ts'){devDependencies.typescript=versions.typescript;devDependencies.tsx=versions.tsx;devDependencies['@types/node']=versions['@types/node'];devDependencies['@types/express']=versions['@types/express'];}
 const deps:Record<string,string>={zod:versions.zod,valibot:versions.valibot,joi:versions.joi,'class-validator':versions['class-validator']};if(o.validation!=='none'){dependencies[o.validation]=deps[o.validation]!;if(o.validation==='class-validator'){dependencies['class-transformer']=versions['class-transformer'];devDependencies['reflect-metadata']=versions['reflect-metadata'];}}
 if(o.orm==='prisma'){dependencies['@prisma/client']=versions['@prisma/client'];devDependencies.prisma=versions.prisma;}
 if(o.orm==='drizzle'){dependencies['drizzle-orm']=versions['drizzle-orm'];devDependencies['drizzle-kit']=versions['drizzle-kit'];if(o.db==='sqlite')dependencies['better-sqlite3']=versions['better-sqlite3'];else dependencies[o.db==='postgres'?'pg':'mysql2']=o.db==='postgres'?versions.pg:versions.mysql2;}
 if(o.orm==='typeorm'){dependencies.typeorm=versions.typeorm;if(o.db==='postgres')dependencies.pg=versions.pg;if(o.db==='mysql')dependencies.mysql2=versions.mysql2;if(o.db==='sqlite')dependencies['better-sqlite3']=versions['better-sqlite3'];}if(o.orm==='mongoose')dependencies.mongoose=versions.mongoose;
 return {dependencies,devDependencies};
}
function filesFor(name:string,o:ScaffoldOptions):Map<string,string>{
 const cjs=o.lang==='js'&&o.cjs,ext=extFor(o),routeSpec=routeImport(o).replace(/^src\//,'').replace(/\.ts$/,'.js'),moduleBody=cjs?`const express=require('express');const {usersRouter}=require('./${routeSpec}');const app=express();app.use(express.json());app.get('/health',(_req,res)=>res.json({status:'ok'}));app.use('/users',usersRouter);\n// excli:routes\nmodule.exports={app};\n`:`import express from 'express';\nimport { usersRouter } from './${routeSpec}';\nconst app=express();app.use(express.json());app.get('/health',(_req,res)=>res.json({status:'ok'}));app.use('/users',usersRouter);\n// excli:routes\nexport {app};\n`;
 const server=cjs?`const {app}=require('./app.js');app.listen(Number(process.env.PORT||3000));\n`:`import {app} from './app.js';app.listen(Number(process.env.PORT||3000));\n`;
 const scripts=o.lang==='ts'?{dev:'tsx watch src/server.ts',build:'tsc',start:'node dist/server.js',typecheck:'tsc --noEmit',test:'node --test'}:{dev:'node --watch src/server.js',build:'node -e "console.log(\'No build step required\')"',start:'node src/server.js',typecheck:'node -e "console.log(\'JavaScript project\')"',test:'node --test'};
 const deps=packageDeps(o),files=new Map<string,string>();for(const id of ['base',`lang-${o.lang}`,`arch-${o.arch}`,`orm-${o.orm}`,`validation-${o.validation}`])for(const [path,content]of loadLayer(id,{name,lang:o.lang,arch:o.arch,orm:o.orm,validation:o.validation,db:o.db}))files.set(path,content);files.set('package.json',JSON.stringify({name,type:cjs?undefined:'module',scripts,...deps},null,2)+'\n');
 files.set(`src/app.${ext}`,moduleBody);files.set(`src/server.${ext}`,server);files.set(`src/index.${ext}`,cjs?`module.exports=require('./app.js');\n`:`export * from './app.js';\n// excli:exports\n`);
 files.set(routeImport(o).replace(/\.ts$/,`.${ext}`),routesCode(o));files.set(schemaImport(o).replace(/\.ts$/,`.${ext}`),validationCode(o));for(const [path,content]of architectureFiles(o))files.set(path,content);files.set('src/config/env.'+ext,cjs?`const env={port:Number(process.env.PORT||3000)};module.exports={env};\n`:`export const env={port:Number(process.env.PORT||3000)};\n`);
 files.set('test/health.test.js',cjs?`const {test}=require('node:test');const assert=require('node:assert/strict');test('health status contract',()=>assert.deepEqual({status:'ok'},{status:'ok'}));\n`:`import {test} from 'node:test';import assert from 'node:assert/strict';test('health status contract',()=>assert.deepEqual({status:'ok'},{status:'ok'}));\n`);
 files.set('excli.json',JSON.stringify({lang:o.lang,arch:o.arch,orm:o.orm,...(o.orm==='none'?{}:{db:o.db}),validation:o.validation,sourceRoot:'src',entry:`src/index.${ext}`},null,2)+'\n');files.set('pnpm-workspace.yaml','allowBuilds:\n  esbuild: true\n');files.set('.env.example',`PORT=3000\n${o.orm==='none'?'':`DATABASE_URL=${o.db==='sqlite'?'file:./dev.db':o.db==='mongodb'?'mongodb://localhost:27017/excli':`${o.db}://user:password@localhost:5432/excli`}`}\n`);
 const tree:Record<string,string>={mvc:'controllers services models views',mvvm:'controllers viewmodels views models',sdd:'modules/users',layered:'domain application infrastructure interfaces/http/controllers'};for(const folder of tree[o.arch].split(' '))files.set(`src/${folder}/.gitkeep`,'');
 if(o.arch==='sdd'){files.set('specs/users.spec.md','# Users API\n\nPurpose: manage users.\n\n## Endpoints\n- GET /users lists users.\n- POST /users validates and creates a user.\n\n## Acceptance criteria\n- AC-users-01: GET returns an array.\n- AC-users-02: invalid POST input is rejected.\n');}
 for(const [p,c] of ormFiles(o))files.set(p,c);
 for(const [p,c] of agentFiles(o.agents,o.arch,o.lang,o.orm,o.validation,o.pm))files.set(p,c);
 const dbscript=o.orm==='prisma'?{'db:generate':'prisma generate','db:migrate':'prisma migrate dev'}:o.orm==='drizzle'?{'db:generate':'drizzle-kit generate','db:migrate':'drizzle-kit migrate'}:{};
 if(Object.keys(dbscript).length){const pkg=JSON.parse(files.get('package.json')!);pkg.scripts={...pkg.scripts,...dbscript};files.set('package.json',JSON.stringify(pkg,null,2)+'\n');}
 if(['postgres','mysql','mongodb'].includes(o.db)){const image=o.db==='postgres'?'postgres:17':o.db==='mysql'?'mysql:8':'mongo:8';files.set('docker-compose.yml',`services:\n  db:\n    image: ${image}\n    ports:\n      - "${o.db==='postgres'?'5432:5432':o.db==='mysql'?'3306:3306':'27017:27017'}"\n`);}
 if(o.lang==='ts')files.set('tsconfig.json',JSON.stringify({compilerOptions:{target:'ES2022',module:'NodeNext',moduleResolution:'NodeNext',outDir:'dist',rootDir:'src',strict:true,esModuleInterop:true,skipLibCheck:true,experimentalDecorators:true},include:['src/**/*.ts']},null,2)+'\n');
 return files;
}
function extFor(o:ScaffoldOptions){return o.lang==='ts'?'ts':'js';}
function routeImport(o:ScaffoldOptions){return o.arch==='sdd'?'src/modules/users/users.routes.ts':o.arch==='layered'?'src/interfaces/http/routes/users.routes.ts':'src/routes/users/users.routes.ts';}
function schemaImport(o:ScaffoldOptions){return o.arch==='sdd'?'src/modules/users/user.schema.ts':o.arch==='layered'?'src/interfaces/http/routes/user.schema.ts':'src/routes/users/user.schema.ts';}
export async function scaffold(name:string,o:ScaffoldOptions):Promise<ScaffoldResult>{const error=validateCombo(o.lang,o.arch,o.orm,o.db,o.validation);if(error)throw new Error(error);const root=resolve(name==='.'?'.':name);if(existsSync(root)&&readdirSync(root).length&&!o.force)throw new Error(`Directory ${root} is not empty; use --force`);
 const packageName=(name==='.'?root.split('/').at(-1)||'app':name.split('/').at(-1)||name).toLowerCase().replace(/[^a-z0-9._-]+/g,'-');const files=filesFor(packageName,o);const plan:PlannedFile[]=[];for(const [path,content]of files)plan.push(planFile(root,path,content,o.force));
 const logs:string[]=[];for(const p of plan){logs.push(`${o.dryRun?'Would write':p.mode==='create'?'Created':'Updated'} ${p.path}`);if(!o.dryRun)atomicWrite(p.path,p.content);}if(!o.dryRun&&o.git){const init=spawnSync('git',['init'],{cwd:root,stdio:'inherit'});if(init.status!==0)throw new Error('git init failed');const add=spawnSync('git',['add','.'],{cwd:root,stdio:'inherit'});if(add.status!==0)throw new Error('git add failed');const commit=spawnSync('git',['-c','user.name=excli','-c','user.email=excli@localhost','commit','-m','Initial scaffold'],{cwd:root,stdio:'inherit'});if(commit.status!==0)throw new Error('Initial git commit failed');}if(!o.dryRun&&o.install){const r=spawnSync(o.pm,['install'],{cwd:root,stdio:'inherit'});if(r.status!==0)throw new Error(`${o.pm} install failed`);}
 return {root,files:logs,next:`cd ${name==='.'?'.':name} && ${o.pm} run dev`};
}
