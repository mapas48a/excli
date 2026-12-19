import {
  cpSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  renameSync,
  rmSync,
} from "node:fs";
import { spawnSync } from "node:child_process";
import { basename, dirname, join, relative, resolve } from "node:path";
import { catalog, loadLayer, templateFiles } from "../catalog/index.js";
import { agentFiles, folderMapFromPaths } from "../agents/index.js";
import { atomicWrite, planFile, type PlannedFile } from "../../shared/fs.js";
import { versions } from "../catalog/index.js";
import { formatGeneratedFiles } from "../../shared/format.js";

export type ScaffoldOptions = {
  lang: "ts" | "js";
  arch: "mvc" | "mvvm" | "sdd" | "layered";
  orm: "none" | "prisma" | "drizzle" | "typeorm" | "mongoose";
  db: string;
  validation: "none" | "zod" | "valibot" | "joi" | "class-validator";
  pm: "npm" | "pnpm" | "bun";
  agents: string[];
  cjs: boolean;
  force: boolean;
  dryRun: boolean;
  install: boolean;
  git: boolean;
  template?: string;
  compile?: boolean;
};
export type ScaffoldResult = { root: string; files: string[]; next: string };
const archs = catalog.layers.arch,
  orms = catalog.layers.orm,
  validations = catalog.layers.validation;
export function validateCombo(
  lang: string,
  arch: string,
  orm: string,
  db: string,
  val: string,
  cjs = false,
): string | undefined {
  if (!["ts", "js"].includes(lang)) return `Invalid language: ${lang}`;
  if (!archs.includes(arch as never)) return `Invalid architecture: ${arch}`;
  if (!orms.includes(orm as never)) return `Invalid ORM: ${orm}`;
  if (!validations.includes(val as never)) return `Invalid validation: ${val}`;
  if (db && !["postgres", "mysql", "sqlite", "mongodb"].includes(db))
    return `Invalid database: ${db}`;
  if (orm === "none" && db)
    return "A database cannot be selected when --orm is none";
  if (orm === "typeorm" && lang === "js") return "typeorm requires TypeScript";
  if (val === "class-validator" && lang === "js")
    return "class-validator requires TypeScript";
  if (lang === "ts" && cjs)
    return "CommonJS output is supported only for JavaScript projects; TypeScript uses its configured module format.";
  const supported: Record<string, string[]> = {
    none: ["postgres", "mysql", "sqlite", "mongodb"],
    prisma: ["postgres", "mysql", "sqlite", "mongodb"],
    drizzle: ["postgres", "mysql", "sqlite"],
    typeorm: ["postgres", "mysql", "sqlite"],
    mongoose: ["mongodb"],
  };
  if (db && !supported[orm]?.includes(db))
    return `ORM ${orm} does not support database ${db}`;
  return;
}
function ext(lang: "ts" | "js"): string {
  return lang;
}
export function packageNameFor(name: string, root: string): string {
  const raw = name === "." ? basename(root) || "app" : name;
  const segments = raw.split(/[\\/]+/).filter(Boolean);
  const scoped = segments.length >= 2 && segments[0]!.startsWith("@");
  const selected = scoped ? segments.slice(-2) : [segments.at(-1) || "app"];
  const sanitize = (part: string) =>
    part
      .normalize("NFKD")
      .replace(/\p{Diacritic}/gu, "")
      .toLowerCase()
      .replace(/[^a-z0-9._-]+/g, "-")
      .replace(/^[._-]+/, "")
      .replace(/[-._]+$/, "")
      .slice(0, 214) || "app";
  if (scoped)
    return `@${sanitize(selected[0]!.slice(1))}/${sanitize(selected[1]!)}`;
  return sanitize(selected[0]!);
}
function routePath(arch: ScaffoldOptions["arch"], x: string): string {
  return arch === "sdd"
    ? `src/modules/users/${x}`
    : arch === "layered"
      ? `src/interfaces/http/${x}/${x}`
      : `src/${x === "routes" ? "routes" : x}/users`;
}
function validationCode(o: ScaffoldOptions): string {
  const e = ext(o.lang),
    val = o.validation;
  if (val === "zod")
    return o.cjs
      ? `const {z}=require('zod');const userSchema=z.object({name:z.string().min(1)});function parseUser(input){return userSchema.parse(input);}module.exports={userSchema,parseUser};\n`
      : `import { z } from 'zod';\nexport const userSchema=z.object({name:z.string().min(1)});\nexport function parseUser(input${o.lang === "ts" ? ": unknown" : ""}){return userSchema.parse(input);}\n`;
  if (val === "valibot")
    return o.cjs
      ? `const v=require('valibot');const userSchema=v.object({name:v.string()});function parseUser(input){return v.parse(userSchema,input);}module.exports={userSchema,parseUser};\n`
      : `import * as v from 'valibot';\nexport const userSchema=v.object({name:v.string()});\nexport function parseUser(input${o.lang === "ts" ? ": unknown" : ""}){return v.parse(userSchema,input);}\n`;
  if (val === "joi")
    return o.cjs
      ? `const Joi=require('joi');const userSchema=Joi.object({name:Joi.string().required()}).unknown(true);function parseUser(input){const {error,value}=userSchema.validate(input);if(error)throw error;return value;}module.exports={userSchema,parseUser};\n`
      : `import Joi from 'joi';\nexport const userSchema=Joi.object({name:Joi.string().required()}).unknown(true);\nexport function parseUser(input${o.lang === "ts" ? ": unknown" : ""}){const {error,value}=userSchema.validate(input);if(error)throw error;return value;}\n`;
  if (val === "class-validator")
    return `import 'reflect-metadata';\nimport { IsString, validateOrReject } from 'class-validator';\nclass UserInput { @IsString() name!: string; }\nexport async function parseUser(input:unknown){const user=Object.assign(new UserInput(),input);await validateOrReject(user);return user;}\n`;
  if (o.lang === "ts")
    return `export function parseUser(input:unknown):{name:string}{if(!input||typeof input!=='object'||typeof (input as {name?:unknown}).name!=='string'||!(input as {name:string}).name.trim()){const error=new Error('A non-empty name is required');error.name='ValidationError';throw error;}return {name:(input as {name:string}).name};}\n`;
  return o.cjs
    ? `function parseUser(input){if(!input||typeof input!=='object'||typeof input.name!=='string'||!input.name.trim()){const error=new Error('A non-empty name is required');error.name='ValidationError';throw error;}return {name:input.name};}module.exports={parseUser};\n`
    : `export function parseUser(input){if(!input||typeof input!=='object'||typeof input.name!=='string'||!input.name.trim()){const error=new Error('A non-empty name is required');error.name='ValidationError';throw error;}return {name:input.name};}\n`;
}
function routeControllerImport(o: ScaffoldOptions): string {
  return o.arch === "sdd"
    ? "./users.controller.js"
    : o.arch === "layered"
      ? "../controllers/users.controller.js"
      : "../../controllers/users/users.controller.js";
}
function routesCode(o: ScaffoldOptions): string {
  const ctrl = routeControllerImport(o);
  if (o.cjs)
    return `const {Router}=require('express');const {listUsers,createUser}=require('${ctrl}');const usersRouter=Router();usersRouter.get('/',listUsers);usersRouter.post('/',createUser);module.exports={usersRouter};\n// excli:routes\n`;
  return `import { Router } from 'express';\nimport { listUsers,createUser } from '${ctrl}';\nexport const usersRouter=Router();\nusersRouter.get('/',listUsers);\nusersRouter.post('/',createUser);\n// excli:routes\n`;
}
function architectureFiles(o: ScaffoldOptions): Map<string, string> {
  const files = new Map<string, string>(),
    isTs = o.lang === "ts",
    cjs = o.cjs && o.lang === "js";
  const imports = (name: string, path: string) =>
    cjs
      ? `const {${name}}=require('${path}');\n`
      : `import {${name}} from '${path}';\n`;
  const fnHead = cjs ? "function" : "export function",
    fnExport = (fn: string, body: string) =>
      `${fnHead} ${fn}(){${body}}\n${cjs ? `module.exports={${fn}};\n` : ""}`;
  const controller = (dep: string, fn: string) =>
    `${imports(fn, dep)}${isTs ? `import type {Request,Response} from 'express';\n` : ""}${fnHead} listUsers(_req${isTs ? ":Request" : ""},res${isTs ? ":Response" : ""}){res.json(${fn}());}\n${cjs ? "module.exports={listUsers};\n" : ""}`;
  const persistent = true;
  const repositoryImport = (path: string) =>
    `${imports("listUsers", path)}${imports("createUser", path)}`;
  const moduleFns = (code: string, names: string[]) =>
    cjs
      ? `${code.replaceAll("export ", "")}module.exports={${names.join(",")}};\n`
      : code;
  const repositoryMethods = (path: string) =>
    moduleFns(
      `${repositoryImport(path)}export async function getUsers(){return listUsers();}\nexport async function addUser(name${isTs ? ":string" : ""}){return createUser(name);}\n`,
      ["getUsers", "addUser"],
    );
  if (o.arch === "mvc") {
    files.set(
      `src/models/users/users.model.${o.lang}`,
      persistent
        ? repositoryMethods("../../db/users.repository.js")
        : `${isTs ? "export type User={id:string;name:string};\n" : ""}${fnExport("findUsers", "return [{id:'1',name:'Ada'}];")}`,
    );
    files.set(
      `src/services/users/users.service.${o.lang}`,
      persistent
        ? moduleFns(
            `${imports("getUsers", "../../models/users/users.model.js")}${imports("addUser", "../../models/users/users.model.js")}export async function getUserList(){return getUsers();}\nexport async function saveUser(name${isTs ? ":string" : ""}){return addUser(name);}\n`,
            ["getUserList", "saveUser"],
          )
        : `${imports("findUsers", "../../models/users/users.model.js")}${fnExport("getUsers", "return findUsers();")}`,
    );
    files.set(
      `src/controllers/users/users.controller.${o.lang}`,
      persistent
        ? controllerFns(
            o,
            "../../services/users/users.service.js",
            "getUserList",
            "saveUser",
            "../../routes/users/user.schema.js",
          )
        : controller("../../services/users/users.service.js", "getUsers"),
    );
  } else if (o.arch === "mvvm") {
    files.set(
      `src/models/users/users.model.${o.lang}`,
      persistent
        ? repositoryMethods("../../db/users.repository.js")
        : fnExport("findUsers", "return [{id:'1',name:'Ada'}];"),
    );
    files.set(
      `src/views/users/users.view.${o.lang}`,
      `${fnHead} presentUsers(users${isTs ? ":unknown" : ""}){return users;}\n${cjs ? "module.exports={presentUsers};\n" : ""}`,
    );
    files.set(
      `src/viewmodels/users/users.viewmodel.${o.lang}`,
      persistent
        ? moduleFns(
            `${imports("getUsers", "../../models/users/users.model.js")}${imports("addUser", "../../models/users/users.model.js")}${imports("presentUsers", "../../views/users/users.view.js")}export async function getUserList(){return presentUsers(await getUsers());}\nexport async function saveUser(name${isTs ? ":string" : ""}){return presentUsers(await addUser(name));}\n`,
            ["getUserList", "saveUser"],
          )
        : `${imports("findUsers", "../../models/users/users.model.js")}${imports("presentUsers", "../../views/users/users.view.js")}${fnExport("getUsers", "return presentUsers(findUsers());")}`,
    );
    files.set(
      `src/controllers/users/users.controller.${o.lang}`,
      persistent
        ? controllerFns(
            o,
            "../../viewmodels/users/users.viewmodel.js",
            "getUserList",
            "saveUser",
            "../../routes/users/user.schema.js",
          )
        : controller("../../viewmodels/users/users.viewmodel.js", "getUsers"),
    );
  } else if (o.arch === "sdd") {
    files.set(
      `src/modules/users/users.service.${o.lang}`,
      persistent
        ? repositoryMethods("../../db/users.repository.js")
        : fnExport("getUsers", "return [{id:'1',name:'Ada'}];"),
    );
    files.set(
      `src/modules/users/users.controller.${o.lang}`,
      persistent
        ? controllerFns(
            o,
            "./users.service.js",
            "getUsers",
            "addUser",
            "./user.schema.js",
          )
        : controller("./users.service.js", "getUsers"),
    );
  } else {
    files.set(
      `src/application/list-users.${o.lang}`,
      persistent
        ? moduleFns(
            `${imports("listUsers", "../infrastructure/repositories/users.repository.js")}${imports("createUser", "../infrastructure/repositories/users.repository.js")}export async function getUsers(){return listUsers();}\nexport async function addUser(name${isTs ? ":string" : ""}){return createUser(name);}\n`,
            ["getUsers", "addUser"],
          )
        : `${imports("findUsers", "../infrastructure/repositories/users.repository.js")}${fnExport("getUsers", "return findUsers();")}`,
    );
    files.set(
      `src/interfaces/http/controllers/users.controller.${o.lang}`,
      persistent
        ? controllerFns(
            o,
            "../../../application/list-users.js",
            "getUsers",
            "addUser",
            "../routes/user.schema.js",
          )
        : controller("../../../application/list-users.js", "getUsers"),
    );
  }
  return files;
}
function controllerFns(
  o: ScaffoldOptions,
  service: string,
  listFn: string,
  createFn: string,
  schema: string,
): string {
  const cjs = o.lang === "js" && o.cjs;
  const imports = cjs
    ? `const {${listFn},${createFn}}=require('${service}');const {parseUser}=require('${schema}');\n`
    : `import {${listFn},${createFn}} from '${service}';\nimport {parseUser} from '${schema}';\n`;
  const types =
    o.lang === "ts" ? `import type {Request,Response} from 'express';\n` : "";
  const body = `async function listUsers(_req${o.lang === "ts" ? ":Request" : ""},res${o.lang === "ts" ? ":Response" : ""}){res.json(await ${listFn}());}\nasync function createUser(req${o.lang === "ts" ? ":Request" : ""},res${o.lang === "ts" ? ":Response" : ""}){const input=await parseUser(req.body);res.status(201).json(await ${createFn}(input.name));}\n`;
  return (
    imports +
    types +
    (cjs
      ? body + "module.exports={listUsers,createUser};\n"
      : body.replaceAll("async function", "export async function"))
  );
}
function ormFiles(o: ScaffoldOptions): Map<string, string> {
  const m = new Map<string, string>(),
    js = o.lang === "js",
    cjs = js && o.cjs,
    ext = js ? "js" : "ts";
  if (o.orm === "prisma") {
    const v7 = o.db !== "mongodb";
    m.set(
      "prisma/schema.prisma",
      `generator client {\n provider = "${v7 ? "prisma-client" : "prisma-client-js"}"\n${v7 ? ' output = "../src/generated/prisma"\n' : ""}}\ndatasource db {\n provider = "${o.db === "mongodb" ? "mongodb" : o.db}"\n${v7 ? "" : ' url = env("DATABASE_URL")\n'}}\nmodel User {\n id String @id @default(${o.db === "mongodb" ? "auto()" : "cuid()"})${o.db === "mongodb" ? ' @map("_id") @db.ObjectId' : ""}\n name String\n}\n`,
    );
    if (js) {
      m.set(
        "prisma/schema.prisma",
        `generator client {\n provider = "prisma-client-js"\n}\ndatasource db {\n provider = "${o.db}"\n url = env("DATABASE_URL")\n}\nmodel User {\n id String @id @default(${o.db === "mongodb" ? "auto()" : "cuid()"})${o.db === "mongodb" ? ' @map("_id") @db.ObjectId' : ""}\n name String\n}\n`,
      );
    } else if (v7) {
      m.set(
        "prisma.config.ts",
        `import 'dotenv/config';\nimport {defineConfig} from 'prisma/config';\nexport default defineConfig({schema:'prisma/schema.prisma',migrations:{path:'prisma/migrations'},datasource:{url:process.env.DATABASE_URL||'file:./dev.db'}});\n`,
      );
    }
  } else if (o.orm === "drizzle") {
    const core =
      o.db === "postgres"
        ? "pg-core"
        : o.db === "mysql"
          ? "mysql-core"
          : "sqlite-core";
    const table =
      o.db === "postgres"
        ? "pgTable"
        : o.db === "mysql"
          ? "mysqlTable"
          : "sqliteTable";
    const column = o.db === "mysql" ? "varchar" : "text",
      idOptions = o.db === "mysql" ? `{length:36}` : "",
      nameOptions = o.db === "mysql" ? `{length:255}` : "";
    const schemaImports = cjs
      ? `const {${table},${column}}=require('drizzle-orm/${core}');\n`
      : `import {${table},${column}} from 'drizzle-orm/${core}';\n`;
    const schemaBody = `const users=${table}('users',{id:${column}('id'${idOptions ? `,${idOptions}` : ""}).primaryKey(),name:${column}('name'${nameOptions ? `,${nameOptions}` : ""}).notNull()});\n`;
    m.set(
      `src/db/schema.${ext}`,
      schemaImports +
        schemaBody +
        (cjs ? "module.exports={users};\n" : `export {users};\n`),
    );
    const dialect =
      o.db === "sqlite"
        ? "sqlite"
        : o.db === "postgres"
          ? "postgresql"
          : "mysql";
    const credentials =
      o.db === "sqlite"
        ? "file:./dev.db"
        : o.db === "postgres"
          ? "postgres://user:password@localhost:5432/excli"
          : "mysql://user:password@localhost:3306/excli";
    const schemaPath =
      o.arch === "layered"
        ? `./src/infrastructure/db/schema.${ext}`
        : `./src/db/schema.${ext}`;
    m.set(
      `drizzle.config.${ext}`,
      cjs
        ? `require('dotenv/config');\nconst {defineConfig}=require('drizzle-kit');\nmodule.exports=defineConfig({schema:'${schemaPath}',out:'./drizzle',dialect:'${dialect}',dbCredentials:{url:process.env.DATABASE_URL||'${credentials}'}});\n`
        : `import 'dotenv/config';\nimport {defineConfig} from 'drizzle-kit';\nexport default defineConfig({schema:'${schemaPath}',out:'./drizzle',dialect:'${dialect}',dbCredentials:{url:process.env.DATABASE_URL||'${credentials}'}});\n`,
    );
    const imports =
      o.db === "sqlite"
        ? `import {createClient} from '@libsql/client';\nimport {drizzle} from 'drizzle-orm/libsql';\nconst client=createClient({url:process.env.DATABASE_URL||'file:./dev.db'});\nconst db=drizzle(client);\n`
        : o.db === "postgres"
          ? `const {Pool}=require('pg');\nconst {drizzle}=require('drizzle-orm/node-postgres');\nconst db=drizzle(new Pool({connectionString:process.env.DATABASE_URL}));\n`
          : `const mysql=require('mysql2/promise');\nconst {drizzle}=require('drizzle-orm/mysql2');\nconst db=drizzle(mysql.createPool(process.env.DATABASE_URL||'${credentials}'));\n`;
    const esmClient =
      o.db === "sqlite"
        ? imports
        : o.db === "postgres"
          ? `import {Pool} from 'pg';\nimport {drizzle} from 'drizzle-orm/node-postgres';\nconst db=drizzle(new Pool({connectionString:process.env.DATABASE_URL}));\n`
          : `import mysql from 'mysql2/promise';\nimport {drizzle} from 'drizzle-orm/mysql2';\nconst db=drizzle(mysql.createPool(process.env.DATABASE_URL||'${credentials}'));\n`;
    const cjsClient = imports
      .replaceAll(
        "import {createClient} from '@libsql/client';",
        "const {createClient}=require('@libsql/client');",
      )
      .replaceAll(
        "import {drizzle} from 'drizzle-orm/libsql';",
        "const {drizzle}=require('drizzle-orm/libsql');",
      );
    const closeClient =
      o.db === "sqlite"
        ? "if(typeof client.close==='function')await client.close();"
        : "";
    const closeBody =
      o.db === "sqlite"
        ? closeClient
        : `if(typeof db.$client?.end==='function')await db.$client.end();`;
    const client = cjs
      ? `require('dotenv/config');\n${cjsClient}async function initializeDatabase(){return db;}\nasync function closeDatabase(){${closeBody}}\nmodule.exports={db,initializeDatabase,closeDatabase};\n`
      : `import 'dotenv/config';\n${esmClient}export {db};\nexport async function initializeDatabase(){return db;}\nexport async function closeDatabase(){${closeBody}}\n`;
    m.set(`src/db/client.${ext}`, client);
  } else if (o.orm === "typeorm") {
    m.set(
      "src/infrastructure/db/user.entity.ts",
      `import { Entity, PrimaryGeneratedColumn, Column } from 'typeorm';\n@Entity() export class UserEntity { @PrimaryGeneratedColumn() id!: number; @Column('text') name!: string; }\n`,
    );
    m.set(
      "src/infrastructure/db/data-source.ts",
      `import 'dotenv/config';\nimport 'reflect-metadata';\nimport { DataSource } from 'typeorm';\nimport { UserEntity } from './user.entity.js';\nconst database=process.env.DATABASE_URL?.replace(/^file:/,'')||'./dev.db';\nexport const dataSource=new DataSource({type:'${o.db === "sqlite" ? "better-sqlite3" : o.db}',${o.db === "sqlite" ? `database:database` : "url:database"},entities:[UserEntity],synchronize:true});\nexport async function initializeDatabase(){if(!dataSource.isInitialized)await dataSource.initialize();}\n`,
    );
  } else if (o.orm === "mongoose") {
    m.set(
      `src/models/user.model.${ext}`,
      cjs
        ? `const {Schema,model}=require('mongoose');\nconst UserModel=model('User',new Schema({name:{type:String,required:true}}));\nmodule.exports={UserModel};\n`
        : `import { Schema, model } from 'mongoose';\nexport const UserModel=model('User',new Schema({name:{type:String,required:true}}));\n`,
    );
    m.set(
      `src/db/connection.${ext}`,
      cjs
        ? `const mongoose=require('mongoose');\nasync function initializeDatabase(uri=process.env.DATABASE_URL||'mongodb://user:password@localhost:27017/excli?authSource=admin'){try{return await mongoose.connect(uri,{serverSelectionTimeoutMS:5000});}catch(error){throw new Error('MongoDB is unavailable. Start it with docker compose up -d or set DATABASE_URL to a reachable MongoDB server.',{cause:error});}}\nmodule.exports={initializeDatabase};\n`
        : `import mongoose from 'mongoose';\nexport async function initializeDatabase(uri=process.env.DATABASE_URL||'mongodb://user:password@localhost:27017/excli?authSource=admin'){try{await mongoose.connect(uri,{serverSelectionTimeoutMS:5000});return mongoose.connection;}catch(error){throw new Error('MongoDB is unavailable. Start it with docker compose up -d or set DATABASE_URL to a reachable MongoDB server.',{cause:error});}}\n`,
    );
  }
  if (o.orm === "prisma") {
    if (js) {
      m.set(
        `src/db/client.${ext}`,
        cjs
          ? `require('dotenv/config');\nconst {PrismaClient}=require('@prisma/client');\nconst prisma=new PrismaClient();\nasync function initializeDatabase(){await prisma.$connect();}\nmodule.exports={prisma,initializeDatabase};\n`
          : `import 'dotenv/config';\nimport {PrismaClient} from '@prisma/client';\nexport const prisma=new PrismaClient();\nexport async function initializeDatabase(){await prisma.$connect();}\n`,
      );
    } else if (o.db === "mongodb")
      m.set(
        "src/db/client.ts",
        `import 'dotenv/config';\nimport {PrismaClient} from '@prisma/client';\nexport const prisma=new PrismaClient();\nexport async function initializeDatabase(){await prisma.$connect();}\n`,
      );
    else {
      const adapter =
        o.db === "sqlite"
          ? `import {PrismaLibSql} from '@prisma/adapter-libsql';\nconst adapter=new PrismaLibSql({url:process.env.DATABASE_URL||'file:./dev.db'});\n`
          : o.db === "postgres"
            ? `import {PrismaPg} from '@prisma/adapter-pg';\nconst adapter=new PrismaPg({connectionString:process.env.DATABASE_URL||''});\n`
            : `import {PrismaMariaDb} from '@prisma/adapter-mariadb';\nconst url=new URL(process.env.DATABASE_URL||'mysql://user:password@localhost:3306/excli');\nconst adapter=new PrismaMariaDb({host:url.hostname,port:Number(url.port||3306),user:decodeURIComponent(url.username),password:decodeURIComponent(url.password),database:url.pathname.slice(1)});\n`;
      m.set(
        "src/db/client.ts",
        `import 'dotenv/config';\nimport {PrismaClient} from '../generated/prisma/client.js';\n${adapter}export const prisma=new PrismaClient({adapter});\nexport async function initializeDatabase(){await prisma.$connect();}\n`,
      );
    }
  }
  m.set(`src/db/users.repository.${o.lang}`, repositoryCode(o));
  if (o.arch === "layered") {
    const moved = new Map<string, string>();
    for (const [path, content] of m) {
      const target =
        path === "src/db/users.repository." + ext
          ? "src/infrastructure/repositories/users.repository." + ext
          : path.startsWith("src/db/")
            ? path.replace("src/db/", "src/infrastructure/db/")
            : path.startsWith("src/models/")
              ? path.replace("src/models/", "src/infrastructure/db/")
              : path;
      let adjusted =
        path === "src/db/users.repository." + ext
          ? content
              .replaceAll("'./client.js'", "'../db/client.js'")
              .replaceAll("'./schema.js'", "'../db/schema.js'")
              .replaceAll("'../infrastructure/db/", "'../db/")
              .replaceAll("'../models/user.model.js'", "'../db/user.model.js'")
          : content;
      if (path === "src/db/client.ts" && o.orm === "prisma")
        adjusted = adjusted.replace(
          "'../generated/prisma/client.js'",
          "'../../generated/prisma/client.js'",
        );
      moved.set(target, adjusted);
    }
    return moved;
  }
  return m;
}
function repositoryCode(o: ScaffoldOptions): string {
  const typed = o.lang === "ts",
    js = o.lang === "js",
    cjs = js && o.cjs,
    arg = typed ? "name:string" : "name",
    userType = typed ? "type User={id:string;name:string};\n" : "",
    result = typed ? ":Promise<User[]>" : "";
  if (o.orm === "none")
    return o.lang === "js" && o.cjs
      ? `const {randomUUID}=require('node:crypto');const users=[{id:'1',name:'Ada'}];async function listUsers(){return users;}async function createUser(name){const user={id:randomUUID(),name};users.push(user);return user;}module.exports={listUsers,createUser};\n`
      : `import {randomUUID} from 'node:crypto';\n${userType}const users${typed ? ":User[]" : ""}=[{id:'1',name:'Ada'}];\nexport async function listUsers()${result}{return users;}\nexport async function createUser(${arg}){const user={id:randomUUID(),name};users.push(user);return user;}\n`;
  if (o.orm === "prisma") {
    const imports = cjs
        ? `const {prisma}=require('./client.js');\n`
        : `import {prisma} from './client.js';\n`,
      body = `async function listUsers(){return prisma.user.findMany();}\nasync function createUser(name${typed ? ":string" : ""}){return prisma.user.create({data:{name}});}\n`;
    return (
      imports +
      (cjs
        ? body + "module.exports={listUsers,createUser};\n"
        : userType + body.replaceAll("async function", "export async function"))
    );
  }
  if (o.orm === "drizzle") {
    const imports = cjs
      ? `const {randomUUID}=require('node:crypto');\nconst {db}=require('./client.js');\nconst {users}=require('./schema.js');\n`
      : `import {randomUUID} from 'node:crypto';\nimport {db} from './client.js';\nimport {users} from './schema.js';\n`;
    const body = `async function listUsers(){return db.select().from(users);}\nasync function createUser(name${typed ? ":string" : ""}){const user={id:randomUUID(),name};await db.insert(users).values(user);return user;}\n`;
    return (
      imports +
      (cjs
        ? body + "module.exports={listUsers,createUser};\n"
        : userType + body.replaceAll("async function", "export async function"))
    );
  }
  if (o.orm === "typeorm")
    return `import {dataSource} from '${o.arch === "layered" ? "../db/data-source.js" : "../infrastructure/db/data-source.js"}';\nimport {UserEntity} from '${o.arch === "layered" ? "../db/user.entity.js" : "../infrastructure/db/user.entity.js"}';\n${userType}export async function listUsers()${result}{const repository=dataSource.getRepository(UserEntity);return (await repository.find()).map(user=>({id:String(user.id),name:user.name}));}\nexport async function createUser(${arg}){const user=await dataSource.getRepository(UserEntity).save({name});return {id:String(user.id),name:user.name};}\n`;
  const imports = cjs
      ? `const {UserModel}=require('${o.arch === "layered" ? "../db/user.model.js" : "../models/user.model.js"}');\n`
      : `import {UserModel} from '${o.arch === "layered" ? "../db/user.model.js" : "../models/user.model.js"}';\n`,
    body = `async function listUsers(){return (await UserModel.find().lean()).map(user=>({id:String(user._id),name:user.name}));}\nasync function createUser(name${typed ? ":string" : ""}){const user=await UserModel.create({name});return {id:String(user._id),name:user.name};}\n`;
  return (
    imports +
    (cjs
      ? body + "module.exports={listUsers,createUser};\n"
      : userType + body.replaceAll("async function", "export async function"))
  );
}
function packageDeps(o: ScaffoldOptions) {
  const dependencies: Record<string, string> = {
    express: versions.express,
    dotenv: versions.dotenv,
  };
  const devDependencies: Record<string, string> = {};
  if (o.lang === "ts") {
    devDependencies.typescript = versions.typescript;
    devDependencies.tsx = versions.tsx;
    devDependencies["@types/node"] = versions["@types/node"];
    devDependencies["@types/express"] = versions["@types/express"];
  }
  const validationDeps: Record<string, string> = {
    zod: versions.zod,
    valibot: versions.valibot,
    joi: versions.joi,
    "class-validator": versions["class-validator"],
  };
  if (o.validation !== "none") {
    dependencies[o.validation] = validationDeps[o.validation]!;
    if (o.validation === "class-validator") {
      dependencies["class-transformer"] = versions["class-transformer"];
      dependencies["reflect-metadata"] = versions["reflect-metadata"];
    }
  }
  if (o.orm === "prisma") {
    const legacy = o.db === "mongodb" || o.lang === "js";
    dependencies["@prisma/client"] = legacy
      ? versions["@prisma/client6"]
      : versions["@prisma/client"];
    dependencies.prisma = legacy ? versions.prismaMongo : versions.prisma;
    if (o.db === "postgres" && legacy) dependencies.pg = versions.pg;
    if (o.db === "mysql" && legacy) dependencies.mariadb = versions.mariadb;
    if (!legacy) {
      if (o.db === "sqlite") {
        dependencies["@prisma/adapter-libsql"] =
          versions["@prisma/adapter-libsql"];
        dependencies["@libsql/client"] = versions["@libsql/client"];
      } else if (o.db === "postgres") {
        dependencies["@prisma/adapter-pg"] = versions["@prisma/adapter-pg"];
        dependencies.pg = versions.pg;
        if (o.lang === "ts")
          devDependencies["@types/pg"] = versions["@types/pg"];
      } else {
        dependencies["@prisma/adapter-mariadb"] =
          versions["@prisma/adapter-mariadb"];
        dependencies.mariadb = versions.mariadb;
      }
    }
  }
  if (o.orm === "drizzle") {
    dependencies["drizzle-orm"] = versions["drizzle-orm"];
    dependencies["drizzle-kit"] = versions["drizzle-kit"];
    if (o.db === "sqlite") {
      dependencies["@libsql/client"] = versions["@libsql/client"];
    } else if (o.db === "postgres") {
      dependencies.pg = versions.pg;
      if (o.lang === "ts") devDependencies["@types/pg"] = versions["@types/pg"];
    } else dependencies.mysql2 = versions.mysql2;
  }
  if (o.orm === "typeorm") {
    dependencies.typeorm = versions.typeorm;
    dependencies["reflect-metadata"] = versions["reflect-metadata"];
    if (o.db === "postgres") {
      dependencies.pg = versions.pg;
      if (o.lang === "ts") devDependencies["@types/pg"] = versions["@types/pg"];
    }
    if (o.db === "mysql") dependencies.mysql2 = versions.mysql2;
    if (o.db === "sqlite") {
      dependencies["better-sqlite3"] = versions["better-sqlite3"];
    }
  }
  if (o.orm === "mongoose") {
    dependencies.mongoose = versions.mongoose;
    devDependencies["mongodb-memory-server"] =
      versions["mongodb-memory-server"];
  }
  return { dependencies, devDependencies };
}
function appTests(o: ScaffoldOptions): string {
  const ts = o.lang === "ts",
    cjs = o.lang === "js" && o.cjs;
  const imports = cjs
    ? `${o.orm === "none" ? "" : `require('dotenv/config');\n`}const {test}=require('node:test');\nconst assert=require('node:assert/strict');\n`
    : `${o.orm === "none" ? "" : `import 'dotenv/config';\n`}import {test} from 'node:test';\nimport assert from 'node:assert/strict';\n`;
  const layerDb = o.arch === "layered" ? "../infrastructure/db" : "../db";
  const initPath =
    o.orm === "typeorm"
      ? "../infrastructure/db/data-source.js"
      : o.orm === "mongoose"
        ? `${layerDb}/connection.js`
        : `${layerDb}/client.js`;
  const init =
    o.orm === "none"
      ? ""
      : cjs
        ? `const {initializeDatabase}=require('${initPath}');`
        : `const {initializeDatabase}=await import('${initPath}');`;
  const appImport = cjs
    ? `const {app}=require('../app.js');`
    : `const {app}=await import('../app.js');`;
  const memory =
    o.orm === "mongoose"
      ? cjs
        ? `const {MongoMemoryServer}=require('mongodb-memory-server');\n`
        : `import {MongoMemoryServer} from 'mongodb-memory-server';\n`
      : "";
  const dbCleanup =
    o.orm === "prisma"
      ? `await (await import('${layerDb}/client.js')).prisma.$disconnect();`
      : o.orm === "drizzle"
        ? `await (await import('${layerDb}/client.js')).closeDatabase();`
        : o.orm === "typeorm"
          ? `const ds=(await import('../infrastructure/db/data-source.js')).dataSource;if(ds.isInitialized)await ds.destroy();`
          : o.orm === "mongoose"
            ? `await (await import('mongoose')).default.disconnect();if(mongo)await mongo.stop();`
            : "";
  const setup =
    o.orm === "mongoose"
      ? `mongo=await MongoMemoryServer.create({instance:{args:['--wiredTigerCacheSizeGB','0.25']}});process.env.DATABASE_URL=mongo.getUri('excli');`
      : o.orm !== "none" && o.db === "sqlite"
        ? `process.env.DATABASE_URL=process.env.TEST_DATABASE_URL||'file:./test.db';`
        : "";
  const invalid =
    o.validation === "none"
      ? ""
      : `const invalid=await fetch(base+'/users',{method:'POST',headers:{'content-type':'application/json'},body:'{}'});assert.equal(invalid.status,400,'invalid input is rejected');`;
  const serverType = ts ? ":any" : "";
  const listenWait = ts
    ? "await new Promise<void>(resolve=>server.once('listening',resolve));"
    : "await new Promise(resolve=>server.once('listening',resolve));";
  const addressGuard = ts
    ? `if(!address||typeof address==='string')throw new Error('test server did not bind a TCP port');`
    : "";
  const asRecords = ts ? ` as Array<{name:string}>` : "";
  const asCreated = ts ? ` as {id?:string|number;name:string}` : "";
  const asRows = ts ? ` as Array<{id:string|number;name:string}>` : "";
  const body = `test('AC-app-01: health and users API use the selected resource stack',async()=>{${o.orm === "mongoose" ? "let mongo;" : ""}let server${serverType};try{${setup}${init}${appImport}${o.orm === "none" ? "" : "await initializeDatabase();"}server=app.listen(0);${listenWait}const address=server.address();${addressGuard}const base=\`http://127.0.0.1:\${address.port}\`;const health=await fetch(\`\${base}/health\`);assert.equal(health.status,200);assert.deepEqual(await health.json(),{status:'ok'});const initial=await fetch(\`\${base}/users\`);assert.equal(initial.status,200);assert.ok(Array.isArray(await initial.json()));${invalid}const createdResponse=await fetch(\`\${base}/users\`,{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({name:'Persistence check',email:'persistence@example.test'})});assert.equal(createdResponse.status,201);const created=await createdResponse.json()${asCreated};assert.ok(created.id,'create response includes an id');assert.equal(created.name,'Persistence check');for(let request=0;request<2;request++){const rows=await(await fetch(\`\${base}/users\`)).json()${asRows};assert.ok(rows.some(user=>String(user.id)===String(created.id)&&user.name===created.name),'the created record persists between list requests');}}finally{if(server)${ts ? "await new Promise<void>((resolve,reject)=>server.close((error?:Error)=>error?reject(error):resolve()))" : "await new Promise((resolve,reject)=>server.close(error=>error?reject(error):resolve()))"};${dbCleanup}}});\n`;
  return imports + memory + body;
}
function databaseTestPrepare(o: ScaffoldOptions): string {
  if (o.orm === "mongoose")
    return `import process from 'node:process';\nprocess.loadEnvFile?.();\n`;
  if (o.db === "mongodb")
    return `import process from 'node:process';\nimport {basename} from 'node:path';\nprocess.loadEnvFile?.();\nconst source=new URL(process.env.DATABASE_URL||'mongodb://user:password@localhost:27017/excli?authSource=admin');\nconst suffix=basename(process.cwd()).toLowerCase().replace(/[^a-z0-9_]+/g,'_').slice(-20)||'project';\nconst testUrl=process.env.TEST_DATABASE_URL||(()=>{const target=new URL(source);target.pathname='/excli_test_'+suffix;return target.toString();})();\nprocess.env.TEST_DATABASE_URL=testUrl;process.env.DATABASE_URL=testUrl;\nexport {testUrl};\n`;
  const ext = o.lang === "ts" ? "ts" : "js";
  const setup =
    o.db === "sqlite"
      ? `const testUrl=process.env.TEST_DATABASE_URL||'file:./test.db';\n`
      : `const source=new URL(process.env.DATABASE_URL||'${o.db === "postgres" ? "postgres://user:password@localhost:5432/excli" : "mysql://user:password@localhost:3306/excli"}');\nconst devName=decodeURIComponent(source.pathname.slice(1))||'excli';\nconst suffix=basename(process.cwd()).toLowerCase().replace(/[^a-z0-9_]+/g,'_').slice(-20)||'project';\nconst testName=process.env.TEST_DATABASE_URL?decodeURIComponent(new URL(process.env.TEST_DATABASE_URL).pathname.slice(1)):(devName.slice(0,38)+'_test_'+suffix).slice(0,63);\nconst testUrl=process.env.TEST_DATABASE_URL||(()=>{const target=new URL(source);target.pathname='/'+testName;return target.toString();})();\n`;
  const provision =
    o.db === "postgres"
      ? `const admin=new URL(process.env.DATABASE_URL||'postgres://user:password@localhost:5432/excli');admin.pathname='/postgres';const {Pool}=await import('pg');const pool=new Pool({connectionString:admin.toString()});try{await pool.query('CREATE DATABASE "'+testName.replaceAll('"','""')+'"');}catch(error){if(error.code!=='42P04')throw error;}finally{await pool.end();}\n`
      : o.db === "mysql"
        ? `${o.orm === "prisma" ? `const driver=await import('mariadb');` : `const driver=await import('mysql2/promise');`}const connection=await driver.createConnection({host:source.hostname,port:Number(source.port||3306),user:decodeURIComponent(source.username),password:decodeURIComponent(source.password)});try{await connection.query('CREATE DATABASE IF NOT EXISTS '+String.fromCharCode(96)+testName.replaceAll(String.fromCharCode(96),String.fromCharCode(96,96))+String.fromCharCode(96));}finally{await connection.end();}\n`
        : "";
  return `import process from 'node:process';\nimport {basename} from 'node:path';\nprocess.loadEnvFile?.();\n${setup}${provision}process.env.TEST_DATABASE_URL=testUrl;process.env.DATABASE_URL=testUrl;\nexport {testUrl};\n`;
}
function databaseTestRunner(o: ScaffoldOptions): string {
  const ext = o.lang === "ts" ? "ts" : "js";
  const schema =
    o.orm === "prisma"
      ? `run('prisma',['db','push']);run('prisma',['generate']);\n`
      : o.orm === "drizzle"
        ? `run('drizzle-kit',['push']);\n`
        : "";
  return `import {spawnSync} from 'node:child_process';\nimport {readdirSync} from 'node:fs';\nimport {join} from 'node:path';\nimport process from 'node:process';\nimport './prepare-test-db.mjs';\nfunction run(command,args){const result=spawnSync(command,args,{stdio:'inherit',env:process.env});if(result.status!==0)process.exit(result.status??1);}\n${schema}function tests(directory='src/test'){return readdirSync(directory,{withFileTypes:true}).flatMap(item=>item.isDirectory()?tests(join(directory,item.name)):[join(directory,item.name)]).filter(file=>file.endsWith('.test.${ext}'));}\nconst files=tests();if(!files.length)throw new Error('No generated tests found in src/test');\nrun(process.execPath,[${o.lang === "ts" ? `'node_modules/tsx/dist/cli.mjs','--test','--test-concurrency=1',...files` : `'--test','--test-concurrency=1',...files`}]);\n`;
}
function filesFor(name: string, o: ScaffoldOptions): Map<string, string> {
  const cjs = o.lang === "js" && o.cjs,
    ext = extFor(o),
    routeSpec = routeImport(o)
      .replace(/^src\//, "")
      .replace(/\.ts$/, ".js"),
    mw = cjs
      ? `const {notFound}=require('./middlewares/notFound.js');const {errorHandler}=require('./middlewares/error.js');\n`
      : `import {notFound} from './middlewares/notFound.js';\nimport {errorHandler} from './middlewares/error.js';\n`,
    moduleBody = cjs
      ? `const express=require('express');const {usersRouter}=require('./${routeSpec}');${mw}const app=express();app.use(express.json());app.get('/health',(_req,res)=>res.json({status:'ok'}));app.use('/users',usersRouter);\n// excli:routes\napp.use(notFound);app.use(errorHandler);module.exports={app};\n`
      : `import express from 'express';\nimport { usersRouter } from './${routeSpec}';\n${mw}const app=express();app.use(express.json());app.get('/health',(_req,res)=>res.json({status:'ok'}));app.use('/users',usersRouter);\n// excli:routes\napp.use(notFound);app.use(errorHandler);export {app};\n`;
  const initPath =
    o.orm === "typeorm"
      ? "./infrastructure/db/data-source.js"
      : o.arch === "layered"
        ? `./infrastructure/db/${o.orm === "mongoose" ? "connection" : "client"}.js`
        : `./db/${o.orm === "mongoose" ? "connection" : "client"}.js`;
  const init =
    o.orm === "none"
      ? ""
      : `import 'dotenv/config';\nimport {initializeDatabase} from '${initPath}';\n`;
  const server = cjs
    ? `require('dotenv/config');\nconst {app}=require('./app.js');\n${o.orm === "none" ? `const port=Number(process.env.PORT||3000);app.listen(port,()=>console.log('Listening on http://localhost:'+port));\n` : `const {initializeDatabase}=require('${initPath}');\nasync function startServer(){try{await initializeDatabase();const port=Number(process.env.PORT||3000);app.listen(port,()=>console.log('Listening on http://localhost:'+port));}catch(error){console.error(error);process.exitCode=1;}}\nvoid startServer();\n`}`
    : `import 'dotenv/config';\n${o.orm === "none" ? "" : init.replace("import 'dotenv/config';\n", "")}import {app} from './app.js';\n${o.orm === "none" ? `const port=Number(process.env.PORT||3000);app.listen(port,()=>console.log('Listening on http://localhost:'+port));\n` : `async function startServer(){try{await initializeDatabase();const port=Number(process.env.PORT||3000);app.listen(port,()=>console.log('Listening on http://localhost:'+port));}catch(error){console.error(error);process.exitCode=1;}}\nvoid startServer();\n`}`;
  const scripts: Record<string, string> =
    o.lang === "ts"
      ? {
          dev: "tsx watch src/server.ts",
          build: "tsc",
          start: "node dist/server.js",
          typecheck: "tsc --noEmit",
          test: "tsx --test --test-concurrency=1 src/test/*.test.ts",
        }
      : {
          dev: "node --watch src/server.js",
          build: "node -e \"console.log('No build step required')\"",
          start: "node src/server.js",
          typecheck: "node -e \"console.log('JavaScript project')\"",
          test: "node --test --test-concurrency=1 src/test/*.test.js",
        };
  if (o.orm === "prisma") {
    scripts.postinstall = "prisma generate";
    scripts.predev = "prisma db push && prisma generate";
    scripts.test = `node scripts/prepare-test-db.mjs && ${scripts.test}`;
    scripts.prebuild = "prisma generate";
    scripts.pretypecheck = "prisma generate";
    scripts.prestart = "prisma db push && prisma generate";
    scripts["db:generate"] = "prisma generate";
    scripts["db:push"] = "prisma db push";
  }
  if (o.orm === "drizzle") {
    scripts.predev = "drizzle-kit push";
    scripts.test = `node scripts/prepare-test-db.mjs && ${scripts.test}`;
    scripts.prestart = "drizzle-kit push";
    scripts["db:push"] = "drizzle-kit push";
  }
  const deps = packageDeps(o),
    files = new Map<string, string>(),
    builtDependencies = [
      "esbuild",
      ...(o.orm === "typeorm" && o.db === "sqlite" ? ["better-sqlite3"] : []),
      ...(o.orm === "prisma"
        ? ["prisma", "@prisma/client", "@prisma/engines"]
        : []),
      ...(o.orm === "mongoose" ? ["mongodb-memory-server"] : []),
    ];
  for (const id of [
    "base",
    `lang-${o.lang}`,
    `arch-${o.arch}`,
    `orm-${o.orm}`,
    `validation-${o.validation}`,
    ...(o.agents.some((x) => x !== "none") ? ["agents"] : []),
  ])
    for (const [path, content] of loadLayer(id, {
      name,
      lang: o.lang,
      arch: o.arch,
      orm: o.orm,
      validation: o.validation,
      db: o.db,
    }))
      files.set(path, content);
  files.set(
    "package.json",
    JSON.stringify(
      { name, type: cjs ? undefined : "module", scripts, ...deps },
      null,
      2,
    ) + "\n",
  );
  files.set(`src/app.${ext}`, moduleBody);
  files.set(`src/server.${ext}`, server);
  files.set(
    `src/index.${ext}`,
    cjs
      ? `module.exports=require('./app.js');\n`
      : `export * from './app.js';\n// excli:exports\n`,
  );
  files.set(routeImport(o).replace(/\.ts$/, `.${ext}`), routesCode(o));
  files.set(schemaImport(o).replace(/\.ts$/, `.${ext}`), validationCode(o));
  for (const [path, content] of architectureFiles(o)) files.set(path, content);
  files.set(
    `src/middlewares/notFound.${ext}`,
    cjs
      ? `function notFound(_req,res){res.status(404).json({error:'Not found'});}module.exports={notFound};\n`
      : o.lang === "ts"
        ? `import type {RequestHandler} from 'express';\nexport const notFound:RequestHandler=(_req,res)=>{res.status(404).json({error:'Not found'});};\n`
        : `export const notFound=(_req,res)=>{res.status(404).json({error:'Not found'});};\n`,
  );
  files.set(
    `src/middlewares/error.${ext}`,
    cjs
      ? `function isBadInput(error){return Array.isArray(error)||Boolean(error&&typeof error==='object'&&(error.name==='ZodError'||error.name==='ValidationError'||error.name==='ValiError'||error.isJoi===true||[error.status,error.statusCode].some(status=>typeof status==='number'&&status>=400&&status<500)));}function errorHandler(error,req,res,_next){const status=isBadInput(error)?400:500;console.error(req.method+' '+req.path+' '+status);if(status===500)console.error(error);res.status(status).json({error:isBadInput(error)?'Invalid request':'Internal server error'});}module.exports={errorHandler};\n`
      : o.lang === "ts"
        ? `import type {ErrorRequestHandler} from 'express';\nfunction isBadInput(error:unknown):boolean{return Array.isArray(error)||Boolean(error&&typeof error==='object'&&(('name' in error&&(error.name==='ZodError'||error.name==='ValidationError'||error.name==='ValiError'))||('isJoi' in error&&error.isJoi===true)||(['status','statusCode'].some(key=>key in error&&typeof (error as Record<string,unknown>)[key]==='number'&&(error as Record<string,number>)[key]!>=400&&(error as Record<string,number>)[key]!<500))));}\nexport const errorHandler:ErrorRequestHandler=(error,req,res,_next)=>{const status=isBadInput(error)?400:500;const request=req as unknown as {method:string;path:string};console.error(request.method+' '+request.path+' '+status);if(status===500)console.error(error);res.status(status).json({error:isBadInput(error)?'Invalid request':'Internal server error'});};\n`
        : `function isBadInput(error){return Array.isArray(error)||Boolean(error&&typeof error==='object'&&(error.name==='ZodError'||error.name==='ValidationError'||error.name==='ValiError'||error.isJoi===true||[error.status,error.statusCode].some(status=>typeof status==='number'&&status>=400&&status<500)));}\nexport const errorHandler=(error,req,res,_next)=>{const status=isBadInput(error)?400:500;console.error(req.method+' '+req.path+' '+status);if(status===500)console.error(error);res.status(status).json({error:isBadInput(error)?'Invalid request':'Internal server error'});};\n`,
  );
  files.set(
    "src/config/env." + ext,
    cjs
      ? `const env={port:Number(process.env.PORT||3000)};module.exports={env};\n`
      : `export const env={port:Number(process.env.PORT||3000)};\n`,
  );
  files.set(`src/test/app.test.${o.lang === "ts" ? "ts" : "js"}`, appTests(o));
  if (o.orm !== "none") {
    scripts.test = "node scripts/run-tests.mjs";
    const manifest = JSON.parse(files.get("package.json")!) as {
      scripts: Record<string, string>;
    };
    manifest.scripts.test = scripts.test;
    files.set("package.json", JSON.stringify(manifest, null, 2) + "\n");
    files.set("scripts/prepare-test-db.mjs", databaseTestPrepare(o));
    files.set("scripts/run-tests.mjs", databaseTestRunner(o));
  }
  files.set(
    "excli.json",
    JSON.stringify(
      {
        lang: o.lang,
        arch: o.arch,
        orm: o.orm,
        ...(o.orm === "none" ? {} : { db: o.db }),
        validation: o.validation,
        agents: o.agents.join(","),
        pm: o.pm,
        sourceRoot: "src",
        entry: `src/index.${ext}`,
        ...(o.compile ? { compile: true } : {}),
      },
      null,
      2,
    ) + "\n",
  );
  if (o.pm === "pnpm") {
    const allowed = builtDependencies;
    files.set(
      "pnpm-workspace.yaml",
      `onlyBuiltDependencies:\n${[...new Set(allowed)].map((x) => `  - ${JSON.stringify(x)}\n`).join("")}allowBuilds:\n${[...new Set(allowed)].map((x) => `  ${JSON.stringify(x)}: true\n`).join("")}`,
    );
  }
  const databaseUrl =
    o.orm === "none"
      ? ""
      : o.db === "sqlite"
        ? "file:./dev.db"
        : o.db === "mongodb"
          ? "mongodb://user:password@localhost:27017/excli?authSource=admin"
          : o.db === "mysql"
            ? "mysql://user:password@localhost:3306/excli"
            : "postgres://user:password@localhost:5432/excli";
  const envText = `PORT=3000\n${databaseUrl ? `DATABASE_URL=${databaseUrl}\n` : ""}`;
  files.set(".env.example", envText);
  if (o.orm !== "none") files.set(".env", envText);
  files.set(
    ".gitignore",
    "node_modules/\ndist/\nsrc/generated/prisma/\n.env\n*.db\n*.sqlite\n",
  );
  const tree: Record<string, string> = {
    mvc: "controllers services models views",
    mvvm: "controllers viewmodels views models",
    sdd: "modules/users",
    layered: "domain application infrastructure interfaces/http/controllers",
  };
  for (const folder of tree[o.arch].split(" "))
    files.set(`src/${folder}/.gitkeep`, "");
  if (o.arch === "sdd") {
    files.set(
      "specs/users.spec.md",
      `# Users API\n\nPurpose: manage users.\n\n## Endpoints\n- GET /users lists users.\n- POST /users validates and creates a user.\n\n## Acceptance criteria\n- AC-users-01: GET returns the current collection.\n${o.validation === "none" ? "" : "- AC-users-02: invalid POST input is rejected.\n"}`,
    );
  }
  for (const [p, c] of ormFiles(o)) files.set(p, c);
  if (o.template)
    for (const [p, c] of templateFiles(o.template, {
      name,
      lang: o.lang,
      arch: o.arch,
      orm: o.orm,
      validation: o.validation,
      db: o.db,
    }))
      files.set(p, c);
  for (const [p, c] of agentFiles(
    o.agents,
    o.arch,
    o.lang,
    o.orm,
    o.validation,
    o.pm,
  ))
    files.set(p, c);
  const dbscript =
    o.orm === "prisma"
      ? { "db:generate": "prisma generate", "db:migrate": "prisma migrate dev" }
      : o.orm === "drizzle"
        ? {
            "db:generate": "drizzle-kit generate",
            "db:migrate": "drizzle-kit migrate",
          }
        : {};
  if (Object.keys(dbscript).length) {
    const pkg = JSON.parse(files.get("package.json")!);
    pkg.scripts = { ...pkg.scripts, ...dbscript };
    files.set("package.json", JSON.stringify(pkg, null, 2) + "\n");
  }
  if (["postgres", "mysql", "mongodb"].includes(o.db)) {
    const image =
      o.db === "postgres"
        ? "postgres:17"
        : o.db === "mysql"
          ? "mysql:8"
          : "mongo:8";
    const env =
      o.db === "postgres"
        ? "      POSTGRES_USER: user\n      POSTGRES_PASSWORD: password\n      POSTGRES_DB: excli\n"
        : o.db === "mysql"
          ? "      MYSQL_DATABASE: excli\n      MYSQL_USER: user\n      MYSQL_PASSWORD: password\n      MYSQL_ROOT_PASSWORD: password\n"
          : "      MONGO_INITDB_ROOT_USERNAME: user\n      MONGO_INITDB_ROOT_PASSWORD: password\n";
    files.set(
      "docker-compose.yml",
      `services:\n  db:\n    image: ${image}\n    environment:\n${env}    ports:\n      - "${o.db === "postgres" ? "5432:5432" : o.db === "mysql" ? "3306:3306" : "27017:27017"}"\n`,
    );
  }
  for (const path of [...files.keys()])
    if (path.endsWith("/.gitkeep")) {
      const parent = path.slice(0, path.lastIndexOf("/"));
      if (
        [...files.keys()].some(
          (other) => other !== path && other.startsWith(`${parent}/`),
        )
      )
        files.delete(path);
    }
  const folderMap = folderMapFromPaths(files.keys());
  for (const [path, content] of agentFiles(
    o.agents,
    o.arch,
    o.lang,
    o.orm,
    o.validation,
    o.pm,
    folderMap,
    o.compile ? o.pm : undefined,
  ))
    files.set(path, content);
  if (o.compile) {
    const pkg = JSON.parse(files.get("package.json")!);
    pkg.scripts.compile = "excli compile";
    pkg.devDependencies = { ...(pkg.devDependencies || {}), "@mapache47/excli": `^${versions.excli}` };
    files.set("package.json", JSON.stringify(pkg, null, 2) + "\n");
    files.set(".gitignore", `${files.get(".gitignore")}bin/\n`);
  }
  if (o.lang === "ts")
    files.set(
      "tsconfig.json",
      JSON.stringify(
        {
          compilerOptions: {
            target: "ES2022",
            module: "NodeNext",
            moduleResolution: "NodeNext",
            outDir: "dist",
            rootDir: "src",
            strict: true,
            esModuleInterop: true,
            skipLibCheck: true,
            ...(o.orm === "typeorm" || o.validation === "class-validator"
              ? { experimentalDecorators: true }
              : {}),
          },
          include: ["src/**/*.ts"],
          exclude: ["src/test/**/*.ts"],
        },
        null,
        2,
      ) + "\n",
    );
  return files;
}
export function buildOrmLayerFiles(o: ScaffoldOptions): Map<string, string> {
  const files = filesFor("app", o),
    required = new Set<string>([
      ...ormFiles(o).keys(),
      ...architectureFiles(o).keys(),
      `src/app.${extFor(o)}`,
      `src/server.${extFor(o)}`,
      `src/test/app.test.${extFor(o)}`,
      routeImport(o).replace(/\.ts$/, `.${extFor(o)}`),
      schemaImport(o).replace(/\.ts$/, `.${extFor(o)}`),
      `src/middlewares/error.${extFor(o)}`,
      `src/middlewares/notFound.${extFor(o)}`,
      "package.json",
      "excli.json",
      ".env",
      ".env.example",
      "docker-compose.yml",
      "pnpm-workspace.yaml",
      "prisma.config.ts",
      "drizzle.config.ts",
      "drizzle.config.js",
      "scripts/prepare-test-db.mjs",
      "scripts/run-tests.mjs",
    ]);
  return new Map([...files].filter(([path]) => required.has(path)));
}
function extFor(o: ScaffoldOptions) {
  return o.lang === "ts" ? "ts" : "js";
}
function routeImport(o: ScaffoldOptions) {
  return o.arch === "sdd"
    ? "src/modules/users/users.routes.ts"
    : o.arch === "layered"
      ? "src/interfaces/http/routes/users.routes.ts"
      : "src/routes/users/users.routes.ts";
}
function schemaImport(o: ScaffoldOptions) {
  return o.arch === "sdd"
    ? "src/modules/users/user.schema.ts"
    : o.arch === "layered"
      ? "src/interfaces/http/routes/user.schema.ts"
      : "src/routes/users/user.schema.ts";
}
export async function scaffold(
  name: string,
  o: ScaffoldOptions,
  installer: (
    pm: string,
    root: string,
  ) => { status: number | null; error?: Error } = (pm, root) =>
    spawnSync(pm, ["install"], { cwd: root, stdio: "inherit" }),
): Promise<ScaffoldResult> {
  const error = validateCombo(o.lang, o.arch, o.orm, o.db, o.validation, o.cjs);
  if (error) throw new Error(error);
  if (name.split(/[\\/]+/).includes(".."))
    throw new Error("Project name cannot escape the current directory.");
  if (
    name
      .split(/[\\/]+/)
      .some((part) =>
        ["node_modules", ".git", ".excli-stage"].includes(part.toLowerCase()),
      )
  )
    throw new Error("Project name contains a reserved directory name.");
  const root = resolve(name === "." ? "." : name);
  if (existsSync(root) && readdirSync(root).length && !o.force)
    throw new Error(`Directory ${root} is not empty; use --force`);
  const packageName = packageNameFor(name, root);
  const files = filesFor(packageName, o);
  await formatGeneratedFiles(files);
  const plan: PlannedFile[] = [];
  for (const [path, content] of files)
    plan.push(planFile(root, path, content, o.force));
  let outputRoot = root,
    stageRoot: string | undefined;
  const logs: string[] = [];
  try {
    if (!o.dryRun && o.install) {
      mkdirSync(dirname(root), { recursive: true });
      stageRoot = mkdtempSync(
        join(dirname(root), `.${basename(root)}.excli-stage-`),
      );
      if (existsSync(root))
        for (const child of readdirSync(root))
          cpSync(join(root, child), join(stageRoot, child), {
            recursive: true,
          });
      outputRoot = stageRoot;
    }
    for (const p of plan) {
      logs.push(
        `${o.dryRun ? "Would write" : p.mode === "create" ? "Created" : "Updated"} ${p.path}`,
      );
      if (!o.dryRun)
        atomicWrite(join(outputRoot, relative(root, p.path)), p.content);
    }
    if (!o.dryRun && o.install) {
      const result = installer(o.pm, outputRoot);
      if (result.status !== 0)
        throw new Error(
          `${o.pm} install failed${result.error ? `: ${result.error.message}` : ""}; the incomplete project was discarded. Retry with --no-install, then run ${o.pm} install manually.`,
        );
    }
    if (!o.dryRun && o.git) {
      const init = spawnSync("git", ["init"], {
        cwd: outputRoot,
        stdio: "inherit",
      });
      if (init.status !== 0)
        throw new Error(
          "git init failed; the incomplete project was discarded",
        );
      const add = spawnSync("git", ["add", "."], {
        cwd: outputRoot,
        stdio: "inherit",
      });
      if (add.status !== 0)
        throw new Error("git add failed; the incomplete project was discarded");
      const commit = spawnSync(
        "git",
        [
          "-c",
          "user.name=excli",
          "-c",
          "user.email=excli@localhost",
          "commit",
          "-m",
          "Initial scaffold",
        ],
        { cwd: outputRoot, stdio: "inherit" },
      );
      if (commit.status !== 0)
        throw new Error(
          "Initial git commit failed; the incomplete project was discarded",
        );
    }
    if (stageRoot) {
      let backup: string | undefined;
      if (existsSync(root)) {
        backup = `${stageRoot}.previous`;
        renameSync(root, backup);
      }
      try {
        renameSync(stageRoot, root);
        stageRoot = undefined;
        if (backup) rmSync(backup, { recursive: true, force: true });
      } catch (error) {
        if (backup && existsSync(backup)) renameSync(backup, root);
        throw error;
      }
    }
  } finally {
    if (stageRoot) rmSync(stageRoot, { recursive: true, force: true });
  }
  const cdTarget = name === "." ? "" : `cd ${JSON.stringify(name)}\n`,
    generator =
      o.pm === "bun"
        ? "bunx @mapache47/excli"
        : o.pm === "pnpm"
          ? "pnpm dlx @mapache47/excli"
          : "npx @mapache47/excli";
  return {
    root,
    files: logs,
    next: `${cdTarget}${o.pm} run dev\n${generator} g resource products`,
  };
}
