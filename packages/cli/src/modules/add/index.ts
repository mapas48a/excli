import { agentFiles } from '../agents/index.js';
import { versions } from '../catalog/index.js';
export type AddKind='orm'|'validation'|'agents';
export type AddPlan={config:Record<string,unknown>;manifest:{dependencies:Record<string,string>;devDependencies:Record<string,string>;[key:string]:unknown};files:Map<string,string>};
const values:Record<AddKind,string[]>={orm:['none','prisma','drizzle','typeorm','mongoose'],validation:['none','zod','valibot','joi','class-validator'],agents:['agents-md','claude','cursor','copilot','none']};
export function configAfterAdd(config:Record<string,unknown>,kind:string,value:string):Record<string,unknown>{if(!Object.hasOwn(values,kind))throw new Error(`Unsupported layer type: ${kind}`);return {...config,[kind]:value};}
function validationFile(lib:string,lang:string,cjs:boolean):string{
 const ext=lang==='ts'?'ts':'js';if(lib==='zod')return cjs?`const {z}=require('zod');module.exports={userSchema:z.object({name:z.string()})};\n`:`import {z} from 'zod';export const userSchema=z.object({name:z.string()});\n`;
 if(lib==='valibot')return cjs?`const v=require('valibot');module.exports={userSchema:v.object({name:v.string()})};\n`:`import * as v from 'valibot';export const userSchema=v.object({name:v.string()});\n`;
 if(lib==='joi')return cjs?`const Joi=require('joi');module.exports={userSchema:Joi.object({name:Joi.string().required()})};\n`:`import Joi from 'joi';export const userSchema=Joi.object({name:Joi.string().required()});\n`;
 return `export const userSchema={};\n`;
}
export function planAdd(input:{config:Record<string,unknown>;manifest:Record<string,unknown>;kind:AddKind;value:string;module?:'esm'|'cjs'}):AddPlan{
 const {kind,value}=input;if(!values[kind].includes(value))throw new Error(`Unknown ${kind}: ${value}`);
 const config=configAfterAdd(input.config,kind,value);const manifest={...input.manifest,dependencies:{...((input.manifest.dependencies||{}) as Record<string,string>)},devDependencies:{...((input.manifest.devDependencies||{}) as Record<string,string>)}} as AddPlan['manifest'];const deps=manifest.dependencies,dev=manifest.devDependencies,files=new Map<string,string>(),lang=String(config.lang||'ts'),arch=String(config.arch||'mvc'),orm=String(config.orm||'none'),validation=String(config.validation||'none');
 if(kind==='validation'&&value!=='none'){deps[value]=versions[value as keyof typeof versions]||'*';files.set(`src/schemas/user.schema.${lang==='ts'?'ts':'js'}`,validationFile(value,lang,input.module==='cjs'));}
 if(kind==='orm'){
  const map:Record<string,string>={prisma:'@prisma/client',drizzle:'drizzle-orm',typeorm:'typeorm',mongoose:'mongoose'};if(value!=='none')deps[map[value]!]=versions[map[value] as keyof typeof versions]||'*';
  if(value==='prisma'){dev.prisma=versions.prisma;files.set('prisma/schema.prisma','generator client { provider = "prisma-client-js" }\ndatasource db { provider = "sqlite" url = env("DATABASE_URL") }\nmodel User { id String @id @default(cuid()) name String }\n');}
  if(value==='drizzle')files.set('src/db/schema.ts',"import {sqliteTable,text} from 'drizzle-orm/sqlite-core';export const users=sqliteTable('users',{id:text('id').primaryKey(),name:text('name').notNull()});\n");
  if(value==='typeorm')files.set('src/infrastructure/db/user.entity.ts',"import {Entity,PrimaryGeneratedColumn,Column} from 'typeorm';@Entity() export class UserEntity{@PrimaryGeneratedColumn() id!:number;@Column() name!:string;}\n");
  if(value==='mongoose')files.set(`src/models/user.model.${lang==='ts'?'ts':'js'}`,lang==='ts'?"import {Schema,model} from 'mongoose';export const UserModel=model('User',new Schema({name:String}));\n":"const {Schema,model}=require('mongoose');module.exports={UserModel:model('User',new Schema({name:String}))};\n");
 }
 if(kind==='agents'){const selected=value.split(',');for(const [path,content]of agentFiles(selected,arch,lang,orm,validation,'npm'))files.set(path,content);}
 return {config,manifest,files};
}
