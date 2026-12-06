import {
  existsSync,
  mkdirSync,
  readFileSync,
  renameSync,
  rmSync,
  rmdirSync,
  statSync,
  unlinkSync,
  writeFileSync,
} from "node:fs";
import { dirname, join, normalize, relative, resolve, sep } from "node:path";
import { randomUUID } from "node:crypto";
import { formatGeneratedFile } from "../../shared/format.js";
import { camel, kebab, pascal } from "../../shared/naming.js";
import type { Detection } from "../detect/index.js";
import {
  addExport,
  exportSpecifier,
  routeWiring,
  resolveEntry,
} from "../wiring/index.js";

export type GenerateOptions = {
  force: boolean;
  dryRun: boolean;
  flat: boolean;
  noBarrel: boolean;
  noExport: boolean;
  forceDetect?: boolean;
  path?: string;
};
export type GenerateResult = { files: string[]; hints: string[] };
export type GenerationPlan = {
  files: Map<string, string>;
  anchoredEdits: Set<string>;
  ormArtifacts: Set<string>;
  hints: string[];
};
const validTypes = [
  "controller",
  "service",
  "route",
  "model",
  "middleware",
  "schema",
  "repository",
  "viewmodel",
  "view",
  "spec",
  "interface",
  "class",
  "resource",
  "test",
];
const folders: Record<string, string> = {
  controller: "controllers",
  service: "services",
  route: "routes",
  model: "models",
  middleware: "middlewares",
  schema: "schemas",
  repository: "repositories",
  viewmodel: "viewmodels",
  view: "views",
  interface: "interfaces",
  class: "classes",
};
const isCjs = (d: Detection) => d.lang === "js" && d.module === "cjs";
const moduleKind = (d: Detection): "esm" | "cjs" => (isCjs(d) ? "cjs" : "esm");
function addSddExport(
  content: string,
  name: string,
  spec: string,
  module: "esm" | "cjs",
): string {
  if (name === "interface" || name === "class") name = `${name}Module`;
  const marker = "// excli:exports";
  let out = content;
  if (!out.includes(marker)) out = out.trimEnd() + `\n${marker}\n`;
  const line =
    module === "cjs"
      ? `module.exports.${name}=require('${spec}');`
      : `export * as ${name} from '${spec}';`;
  const start = out.indexOf(marker) + marker.length,
    before = out.slice(0, start),
    ending = out.includes("\r\n") ? "\r\n" : "\n";
  const tail = out
    .slice(start)
    .split(/\r?\n/)
    .filter((item) => item.trim());
  if (tail.includes(line)) return out;
  return `${before}${ending}${[...new Set([...tail, line])].sort().join(ending)}${ending}`;
}

export function componentPath(
  arch: string,
  type: string,
  name: string,
  sourceRoot: string,
  lang: "ts" | "js",
): string {
  const parts = name.split("/").map(kebab).filter(Boolean),
    stem = parts.at(-1) || "component";
  if (type === "test")
    return join(
      sourceRoot,
      "test",
      ...parts.slice(0, -1),
      `${stem}.test.${lang}`,
    );
  if (type === "spec")
    return join("specs", `${parts.join("-") || stem}.spec.md`);
  if (type === "schema") {
    if (arch === "layered") {
      const schemaStem = stem.replace(/s$/i, "") || stem;
      return join(
        sourceRoot,
        "interfaces/http/routes",
        ...parts.slice(0, -1),
        `${schemaStem}.schema.${lang}`,
      );
    }
    const folder = arch === "sdd" ? "modules" : "schemas";
    return join(sourceRoot, folder, ...parts, `${stem}.schema.${lang}`);
  }
  if (arch === "layered") {
    const layerFolder: Record<string, string> = {
      controller: "interfaces/http/controllers",
      route: "interfaces/http/routes",
      model: "domain/models",
      service: "application/use-cases",
      repository: "infrastructure/repositories",
      viewmodel: "application/viewmodels",
      view: "interfaces/http/views",
      middleware: "interfaces/http/middlewares",
    };
    const suffix = type === "route" ? "routes" : type;
    return join(
      sourceRoot,
      layerFolder[type] || "interfaces/http",
      ...parts.slice(0, -1),
      `${stem}.${suffix}.${lang}`,
    );
  }
  let layerFolder: string;
  if (arch === "sdd") layerFolder = "modules";
  else layerFolder = folders[type] || "components";
  const suffix = type === "route" ? "routes" : type;
  return join(sourceRoot, layerFolder, ...parts, `${stem}.${suffix}.${lang}`);
}
function safePascal(name: string): string {
  const value = pascal(name);
  return /^\d/.test(value) ? `_${value}` : value;
}
function safeCamel(name: string): string {
  const value = camel(name);
  return /^\d/.test(value) ? `_${value}` : value;
}
function sourceFilePath(d: Detection, name: string, type: string): string {
  return join(d.root, componentPath(d.arch, type, name, d.sourceRoot, d.lang));
}
function databasePath(d: Detection, ...parts: string[]): string {
  const infra = d.arch === "layered" || d.orm === "typeorm";
  return join(
    d.root,
    d.sourceRoot,
    ...(infra ? ["infrastructure", "db"] : ["db"]),
    ...parts,
  );
}

function dependencyTypes(type: string, arch: string): string[] {
  const dependencies: Record<string, string[]> = {
    route: ["controller"],
    controller:
      arch === "mvvm" ? ["viewmodel", "schema"] : ["service", "schema"],
    viewmodel: ["service", "view"],
    service: ["repository"],
  };
  const ordered: string[] = [],
    visited = new Set<string>();
  const visit = (current: string) => {
    if (visited.has(current)) return;
    visited.add(current);
    for (const dependency of dependencies[current] || []) visit(dependency);
    if (current !== type) ordered.push(current);
  };
  visit(type);
  return ordered;
}

function importPath(from: string, to: string, d: Detection): string {
  const raw = relative(dirname(from), to)
    .split(sep)
    .join("/")
    .replace(/\.(ts|js|mjs)$/, "");
  const spec = raw.startsWith(".") ? raw : `./${raw}`;
  return d.lang === "ts" || d.module === "esm" ? `${spec}.js` : spec;
}
function moduleStart(d: Detection, imported: string, from: string): string {
  const spec = importPath(from, imported, d);
  return isCjs(d) ? `const {${""}}=require('${spec}');\n` : "";
}
function exportFunctions(d: Detection, code: string, names: string[]): string {
  if (!isCjs(d)) return code;
  return `${code.replaceAll("export ", "")}module.exports={${names.join(",")}};\n`;
}
function schemaBody(name: string, d: Detection): string {
  const stem = safePascal(name.split("/").at(-1) || name),
    input = `${stem}Input`,
    schemaName = `${safeCamel(stem)}Schema`;
  if (d.validation === "zod")
    return isCjs(d)
      ? `const {z}=require('zod');const ${schemaName}=z.object({name:z.string().min(1)});function parse${stem}(input){return ${schemaName}.parse(input);}module.exports={${schemaName},parse${stem}};\n`
      : `import {z} from 'zod';\nexport const ${schemaName}=z.object({name:z.string().min(1)});\nexport function parse${stem}(input${d.lang === "ts" ? ":unknown" : ""}){return ${schemaName}.parse(input);}\n`;
  if (d.validation === "valibot")
    return isCjs(d)
      ? `const v=require('valibot');const ${schemaName}=v.object({name:v.pipe(v.string(),v.minLength(1))});function parse${stem}(input){return v.parse(${schemaName},input);}module.exports={${schemaName},parse${stem}};\n`
      : `import * as v from 'valibot';\nexport const ${schemaName}=v.object({name:v.pipe(v.string(),v.minLength(1))});\nexport function parse${stem}(input${d.lang === "ts" ? ":unknown" : ""}){return v.parse(${schemaName},input);}\n`;
  if (d.validation === "joi")
    return isCjs(d)
      ? `const Joi=require('joi');const ${schemaName}=Joi.object({name:Joi.string().required()}).unknown(true);function parse${stem}(input){const result=${schemaName}.validate(input);if(result.error)throw result.error;return result.value;}module.exports={${schemaName},parse${stem}};\n`
      : `import Joi from 'joi';\nexport const ${schemaName}=Joi.object({name:Joi.string().required()}).unknown(true);\nexport function parse${stem}(input${d.lang === "ts" ? ":unknown" : ""}){const result=${schemaName}.validate(input);if(result.error)throw result.error;return result.value;}\n`;
  if (d.validation === "class-validator")
    return `import 'reflect-metadata';\nimport {IsString,validateOrReject} from 'class-validator';\nclass ${input}{@IsString() name!${d.lang === "ts" ? ":string" : ""};}\nexport const ${schemaName}=${input};\nexport async function parse${stem}(input:unknown){const value=Object.assign(new ${input}(),input);await validateOrReject(value);return value;}\n`;
  return isCjs(d)
    ? `function parse${stem}(input){return input;}module.exports={parse${stem}};\n`
    : d.lang === "ts"
      ? `export function parse${stem}(input:unknown):{name:string}{return input as {name:string};}\n`
      : `export function parse${stem}(input){return input;}\n`;
}
function repositoryBody(name: string, d: Detection): string {
  const stem = safePascal(name.split("/").at(-1) || name),
    noun = stem.replace(/s$/i, ""),
    typeName = noun,
    resource = name.split("/").map(kebab).join("/"),
    type = d.lang === "ts" ? `type ${typeName}={id:string;name:string};\n` : "";
  const typeReturn = d.lang === "ts" ? `:Promise<${typeName}[]>` : "";
  if (d.orm === "prisma") {
    const client = databasePath(d, `client.${d.lang}`),
      spec = importPath(sourceFilePath(d, resource, "repository"), client, d),
      delegate = safeCamel(noun);
    const imports = isCjs(d)
      ? `const {prisma}=require('${spec}');\n`
      : `import {prisma} from '${spec}';\n`;
    const clientExpr = `prisma.${delegate}`;
    const body = `const delegate=${clientExpr};\nexport async function list${stem}()${typeReturn}{return delegate.findMany();}\nexport async function create${noun}(name${d.lang === "ts" ? ":string" : ""}){return delegate.create({data:{name}});}\n`;
    return (
      imports +
      type +
      (isCjs(d)
        ? body.replaceAll("export ", "") +
          `module.exports={list${stem},create${noun}};\n`
        : body)
    );
  }
  if (d.orm === "drizzle") {
    const from = sourceFilePath(d, resource, "repository"),
      client = importPath(from, databasePath(d, `client.${d.lang}`), d),
      schema = importPath(from, databasePath(d, `schema.${d.lang}`), d),
      table = safeCamel(noun.toLowerCase() + "s");
    const imports = isCjs(d)
      ? `const {db}=require('${client}');\nconst {${table}}=require('${schema}');\nconst {randomUUID}=require('node:crypto');\n`
      : `import {db} from '${client}';\nimport {${table}} from '${schema}';\nimport {randomUUID} from 'node:crypto';\n`;
    const body = `export async function list${stem}()${typeReturn}{return db.select().from(${table});}\nexport async function create${noun}(name${d.lang === "ts" ? ":string" : ""}){const item={id:randomUUID(),name};await db.insert(${table}).values(item);return item;}\n`;
    return (
      imports +
      type +
      (isCjs(d)
        ? body.replaceAll("export ", "") +
          `module.exports={list${stem},create${noun}};\n`
        : body)
    );
  }
  if (d.orm === "typeorm") {
    const from = sourceFilePath(d, resource, "repository"),
      database = join(d.root, "src", "infrastructure", "db"),
      source = importPath(from, join(database, "data-source.ts"), d),
      entity = importPath(from, join(database, `${kebab(noun)}.entity.ts`), d);
    return `import {dataSource} from '${source}';\nimport {${noun}Entity} from '${entity}';\n${type}export async function list${stem}()${typeReturn}{const rows=await dataSource.getRepository(${noun}Entity).find();return rows.map(row=>({id:String(row.id),name:row.name})) as ${d.lang === "ts" ? `${typeName}[]` : "any[]"};}\nexport async function create${noun}(name${d.lang === "ts" ? ":string" : ""}){const row=await dataSource.getRepository(${noun}Entity).save({name});return {id:String(row.id),name:row.name};}\n`;
  }
  if (d.orm === "mongoose") {
    const from = sourceFilePath(d, resource, "repository"),
      model = importPath(
        from,
        d.arch === "layered"
          ? databasePath(d, `${kebab(noun)}.model.${d.lang}`)
          : join(d.root, "src", "models", `${kebab(noun)}.model.${d.lang}`),
        d,
      );
    const imports = isCjs(d)
      ? `const {${noun}Model}=require('${model}');\n`
      : `import {${noun}Model} from '${model}';\n`;
    const body = `export async function list${stem}()${typeReturn}{return (await ${noun}Model.find().lean()).map(row=>({id:String(row._id),name:row.name}));}\nexport async function create${noun}(name${d.lang === "ts" ? ":string" : ""}){const row=await ${noun}Model.create({name});return {id:String(row._id),name:row.name};}\n`;
    return (
      imports +
      type +
      (isCjs(d)
        ? body.replaceAll("export ", "") +
          `module.exports={list${stem},create${noun}};\n`
        : body)
    );
  }
  const annotation = d.lang === "ts" ? `:${typeName}[]` : "";
  const text = `${type}const records${annotation}=[];\nexport async function list${stem}(){return records;}\nexport async function create${noun}(name${d.lang === "ts" ? ":string" : ""}){const item${d.lang === "ts" ? `:${typeName}` : ""}={id:crypto.randomUUID(),name};records.push(item);return item;}\n`;
  const imports = isCjs(d)
    ? `const crypto=require('node:crypto');\n`
    : `import crypto from 'node:crypto';\n`;
  const code = isCjs(d) ? text.replaceAll("export ", "") : text;
  return (
    imports +
    code +
    (isCjs(d) ? `module.exports={list${stem},create${noun}};\n` : "")
  );
}
function serviceBody(name: string, d: Detection, sourceFile: string): string {
  const stem = safePascal(name.split("/").at(-1) || name),
    noun = stem.replace(/s$/i, ""),
    repository = sourceFilePath(d, name, "repository"),
    repositorySpec = importPath(sourceFile, repository, d);
  const from = isCjs(d)
    ? `const {list${stem}:listFromRepository,create${noun}:createInRepository}=require('${repositorySpec}');\n`
    : `import {list${stem} as listFromRepository,create${noun} as createInRepository} from '${repositorySpec}';\n`;
  const code = `export async function list${stem}(){return listFromRepository();}\nexport async function create${noun}(name${d.lang === "ts" ? ":string" : ""}){return createInRepository(name);}\n`;
  return from + exportFunctions(d, code, [`list${stem}`, `create${noun}`]);
}
function viewmodelBody(name: string, d: Detection, sourceFile: string): string {
  const stem = safePascal(name.split("/").at(-1) || name),
    noun = stem.replace(/s$/i, ""),
    service = sourceFilePath(d, name, "service"),
    view = sourceFilePath(d, name, "view"),
    serviceSpec = importPath(sourceFile, service, d),
    viewSpec = importPath(sourceFile, view, d);
  const imports = isCjs(d)
    ? `const {list${stem},create${noun}}=require('${serviceSpec}');\nconst {present${stem}}=require('${viewSpec}');\n`
    : `import {list${stem},create${noun}} from '${serviceSpec}';\nimport {present${stem}} from '${viewSpec}';\n`;
  const code = `export async function get${stem}(){return present${stem}(await list${stem}());}\nexport async function create${noun}View(name${d.lang === "ts" ? ":string" : ""}){return present${stem}(await create${noun}(name));}\n`;
  return (
    imports + exportFunctions(d, code, [`get${stem}`, `create${noun}View`])
  );
}
function controllerBody(
  name: string,
  d: Detection,
  sourceFile: string,
): string {
  const stem = safePascal(name.split("/").at(-1) || name),
    noun = stem.replace(/s$/i, "");
  const target = d.arch === "mvvm" ? "viewmodel" : "service",
    targetFile = sourceFilePath(d, name, target),
    schemaFile = sourceFilePath(d, name, "schema"),
    targetSpec = importPath(sourceFile, targetFile, d),
    schemaSpec = importPath(sourceFile, schemaFile, d);
  const listName = target === "viewmodel" ? `get${stem}` : `list${stem}`,
    createName = target === "viewmodel" ? `create${noun}View` : `create${noun}`,
    listAlias = target === "viewmodel" ? listName : "listFromService",
    createAlias = target === "viewmodel" ? createName : "createFromService";
  const imports = isCjs(d)
    ? `const {${listName}${listAlias === listName ? "" : `:${listAlias}`},${createName}${createAlias === createName ? "" : `:${createAlias}`}}=require('${targetSpec}');\nconst {parse${stem}}=require('${schemaSpec}');\n`
    : `import {${listName}${listAlias === listName ? "" : ` as ${listAlias}`},${createName}${createAlias === createName ? "" : ` as ${createAlias}`}} from '${targetSpec}';\nimport {parse${stem}} from '${schemaSpec}';\n`;
  const typ =
    d.lang === "ts" ? `import type {Request,Response} from 'express';\n` : "";
  const code = `export async function list${stem}(_req${d.lang === "ts" ? ":Request" : ""},res${d.lang === "ts" ? ":Response" : ""}){res.json(await ${listAlias}());}\nexport async function create${noun}(req${d.lang === "ts" ? ":Request" : ""},res${d.lang === "ts" ? ":Response" : ""}){const input=await parse${stem}(req.body);res.status(201).json(await ${createAlias}(input.name));}\n`;
  return (
    imports + typ + exportFunctions(d, code, [`list${stem}`, `create${noun}`])
  );
}
function routeBody(name: string, d: Detection, sourceFile: string): string {
  const stem = safePascal(name.split("/").at(-1) || name),
    routerName = `${safeCamel(stem)}Router`,
    controller = componentPath(
      d.arch,
      "controller",
      name,
      d.sourceRoot,
      d.lang,
    ),
    controllerSpec = importPath(sourceFile, join(d.root, controller), d);
  if (isCjs(d))
    return `const {Router}=require('express');const {list${stem},create${stem.replace(/s$/i, "")}}=require('${controllerSpec}');const ${routerName}=Router();${routerName}.get('/',list${stem});${routerName}.post('/',create${stem.replace(/s$/i, "")});module.exports={${routerName}};\n`;
  return `import {Router} from 'express';\nimport {list${stem},create${stem.replace(/s$/i, "")}} from '${controllerSpec}';\nexport const ${routerName}=Router();\n${routerName}.get('/',list${stem});\n${routerName}.post('/',create${stem.replace(/s$/i, "")});\n`;
}
function componentBody(
  type: string,
  name: string,
  d: Detection,
  sourceFile: string,
  symbol?: string,
  routeAvailable = false,
): string {
  const stem = safePascal(name.split("/").at(-1) || name),
    noun = stem.replace(/s$/i, ""),
    className = symbol || stem;
  if (type === "schema") return schemaBody(name, d);
  if (type === "repository") return repositoryBody(name, d);
  if (type === "service") return serviceBody(name, d, sourceFile);
  if (type === "view")
    return isCjs(d)
      ? `function present${stem}(rows){return rows;}module.exports={present${stem}};\n`
      : `export function present${stem}(rows${d.lang === "ts" ? ":unknown" : ""}){return rows;}\n`;
  if (type === "viewmodel") return viewmodelBody(name, d, sourceFile);
  if (type === "controller") return controllerBody(name, d, sourceFile);
  if (type === "route") return routeBody(name, d, sourceFile);
  if (type === "middleware") {
    if (isCjs(d))
      return `function ${safeCamel(stem)}(req,res,next){if(req.headers['x-excli-block'])return res.status(403).json({error:'Forbidden'});next();}module.exports={${safeCamel(stem)}};\n`;
    return d.lang === "ts"
      ? `import type {RequestHandler} from 'express';\nexport const ${safeCamel(stem)}:RequestHandler=(req,res,next)=>{if(req.headers['x-excli-block'])return res.status(403).json({error:'Forbidden'});next();};\n`
      : `export const ${safeCamel(stem)}=(req,res,next)=>{if(req.headers['x-excli-block'])return res.status(403).json({error:'Forbidden'});next();};\n`;
  }
  if (type === "model")
    return d.lang === "ts"
      ? `export type ${stem}={id:string;name:string};\n`
      : isCjs(d)
        ? `class ${stem}Model{constructor(id,name){this.id=id;this.name=name;}}module.exports={${stem}Model};\n`
        : `export class ${stem}Model{constructor(id,name){this.id=id;this.name=name;}}\n`;
  if (type === "interface")
    return `export interface ${className} {\n  id: string;\n  name: string;\n}\n`;
  if (type === "class")
    return isCjs(d)
      ? `class ${className} {constructor(name){this.name=name;}}\nmodule.exports={${className}};\n`
      : d.lang === "ts"
        ? `export class ${className} {constructor(public name:string){}}\n`
        : `export class ${className} {constructor(name){this.name=name;}}\n`;
  if (type === "spec")
    return `# ${stem} API\n\n## Purpose\nManage ${name}.\n\n## Acceptance criteria\n- AC-${kebab(stem)}-01: GET returns the current collection.\n- AC-${kebab(stem)}-02: POST validates and creates a record.\n`;
  if (type === "test") return httpTestBody(name, d, routeAvailable);
  return `export const ${safeCamel(stem)}='${name}';\n`;
}
function httpTestBody(
  name: string,
  d: Detection,
  routeAvailable: boolean,
): string {
  const stem = safePascal(name.split("/").at(-1) || name),
    testFile = join(
      d.root,
      componentPath(d.arch, "test", name, d.sourceRoot, d.lang),
    ),
    testRoot = dirname(testFile),
    appFile = join(d.root, d.sourceRoot, `app.${d.lang}`),
    appSpec = importPath(testFile, appFile, d),
    cjs = isCjs(d);
  const base = cjs
    ? `const {test}=require('node:test');const assert=require('node:assert/strict');\n`
    : `${d.lang === "ts" ? `import type {Server} from 'node:http';\n` : ""}import {test} from 'node:test';import assert from 'node:assert/strict';\n`;
  const dbFile =
    d.orm === "typeorm"
      ? join(d.root, d.sourceRoot, "infrastructure", "db", "data-source.ts")
      : databasePath(
          d,
          `${d.orm === "mongoose" ? "connection" : "client"}.${d.lang}`,
        );
  const dbSpec = importPath(testFile, dbFile, d),
    dbLoad =
      d.orm === "none"
        ? ""
        : cjs
          ? `const dbModule=require('${dbSpec}');`
          : `const dbModule=await import('${dbSpec}');`,
    appLoad = cjs
      ? `const {app}=require('${appSpec}');`
      : `const {app}=await import('${appSpec}');`;
  const testSetup =
    d.db === "sqlite" && d.orm !== "none"
      ? `process.env.DATABASE_URL=process.env.TEST_DATABASE_URL||'file:./test.db';`
      : ["postgres", "mysql"].includes(d.db)
        ? `if(!process.env.TEST_DATABASE_URL)throw new Error('Set TEST_DATABASE_URL before running generated database tests.');process.env.DATABASE_URL=process.env.TEST_DATABASE_URL;`
        : "";
  const mongoSetup =
      d.orm === "mongoose"
        ? `const {MongoMemoryServer}=await import('mongodb-memory-server');mongo=await MongoMemoryServer.create({instance:{args:['--wiredTigerCacheSizeGB','0.25']}});process.env.DATABASE_URL=mongo.getUri('excli');`
        : ``,
    init = d.orm === "none" ? "" : "await dbModule.initializeDatabase();";
  const cleanup =
    d.orm === "prisma"
      ? "await dbModule.prisma.$disconnect();"
      : d.orm === "drizzle"
        ? "await dbModule.closeDatabase();"
        : d.orm === "typeorm"
          ? "if(dbModule.dataSource.isInitialized)await dbModule.dataSource.destroy();"
          : d.orm === "mongoose"
            ? `await (await import('mongoose')).default.disconnect();if(mongo)await mongo.stop();`
            : "";
  const serverType = d.lang === "ts" ? ":Server|undefined" : "",
    closeServer = `await new Promise${d.lang === "ts" ? "<void>" : ""}((resolve,reject)=>server${d.lang === "ts" ? "!" : ""}.close(${d.lang === "ts" ? "(error?:Error)=>" : "error=>"}error?reject(error):resolve()))`;
  if (!routeAvailable)
    return `${base}test('AC-${kebab(name)}-01: generated health check',async()=>{${d.orm === "mongoose" ? "let mongo;" : ""}let server${serverType};try{${testSetup}${mongoSetup}${appLoad}${dbLoad}${init}server=app.listen(0);await new Promise${d.lang === "ts" ? "<void>" : ""}(resolve=>server${d.lang === "ts" ? "!" : ""}.once('listening',resolve));const address=server${d.lang === "ts" ? "!" : ""}.address();if(!address||typeof address==='string')throw new Error('server did not bind');const response=await fetch('http://127.0.0.1:'+address.port+'/health');assert.equal(response.status,200);}finally{if(server)${closeServer};${cleanup}}});\n`;
  const urlPath = name
    .split("/")
    .map((part) => encodeURIComponent(kebab(part)))
    .join("/");
  const invalid =
    d.validation === "none"
      ? ""
      : `const invalid=await fetch(url,{method:'POST',headers:{'content-type':'application/json'},body:'{}'});assert.equal(invalid.status,400);`;
  return `${base}test('AC-${kebab(name)}-01: ${stem} endpoint persists records through HTTP',async()=>{${d.orm === "mongoose" ? "let mongo;" : ""}let server${serverType};try{${testSetup}${mongoSetup}${appLoad}${dbLoad}${init}server=app.listen(0);await new Promise${d.lang === "ts" ? "<void>" : ""}(resolve=>server${d.lang === "ts" ? "!" : ""}.once('listening',resolve));const address=server${d.lang === "ts" ? "!" : ""}.address();if(!address||typeof address==='string')throw new Error('server did not bind');const url='http://127.0.0.1:'+address.port+'/${urlPath}';${invalid}const createdResponse=await fetch(url,{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({name:'Generated test record'})});assert.equal(createdResponse.status,201);const created=await createdResponse.json()${d.lang === "ts" ? " as {id:string|number;name:string}" : ""};assert.ok(created.id);assert.equal(created.name,'Generated test record');const rows=await(await fetch(url)).json()${d.lang === "ts" ? " as Array<{id:string|number}>" : ""};assert.ok(rows.some(user=>String(user.id)===String(created.id)));}finally{if(server)${closeServer};${cleanup}}});\n`;
}
function resourceTypes(arch: string): string[] {
  const types =
    arch === "mvvm"
      ? [
          "repository",
          "model",
          "service",
          "view",
          "viewmodel",
          "schema",
          "controller",
          "route",
          "test",
        ]
      : [
          "repository",
          "model",
          "service",
          "schema",
          "controller",
          "route",
          "test",
        ];
  return arch === "sdd" ? [...types, "spec"] : types;
}
function ormResourceArtifacts(name: string, d: Detection): Map<string, string> {
  const files = new Map<string, string>(),
    stem = safePascal(name.split("/").at(-1) || name),
    noun = stem.replace(/s$/i, ""),
    table = safeCamel(noun.toLowerCase() + "s");
  if (d.orm === "prisma") {
    const path = join(d.root, "prisma/schema.prisma");
    if (existsSync(path)) {
      const source = readFileSync(path, "utf8"),
        model = new RegExp(`model\\s+${noun}\\s*\\{`).test(source);
      if (!model) {
        const id =
          d.db === "mongodb"
            ? 'String @id @default(auto()) @map("_id") @db.ObjectId'
            : "String @id @default(cuid())";
        files.set(
          path,
          `${source.trimEnd()}\n\nmodel ${noun} {\n  id ${id}\n  name String\n}\n`,
        );
      }
    }
  } else if (d.orm === "drizzle") {
    const path = databasePath(d, `schema.${d.lang}`);
    if (existsSync(path)) {
      const source = readFileSync(path, "utf8");
      if (!source.includes(`'${table}'`)) {
        const factory =
            d.db === "postgres"
              ? "pgTable"
              : d.db === "mysql"
                ? "mysqlTable"
                : "sqliteTable",
          column = d.db === "mysql" ? "varchar" : "text",
          idOptions = d.db === "mysql" ? `{length:36}` : "",
          nameOptions = d.db === "mysql" ? `{length:255}` : "",
          addition = `const ${table}=${factory}('${table}',{id:${column}('id'${idOptions ? `,${idOptions}` : ""}).primaryKey(),name:${column}('name'${nameOptions ? `,${nameOptions}` : ""}).notNull()});`;
        if (isCjs(d)) {
          const exported = source.replace(
            /module\.exports\s*=\s*\{([^}]*)\}/,
            (_match, items: string) =>
              `module.exports={${items.trim().replace(/,$/, "")},${table}};`,
          );
          files.set(
            path,
            `${exported.replace(/module\.exports/, addition + "\nmodule.exports")}`,
          );
        } else files.set(path, `${source.trimEnd()}\nexport ${addition}\n`);
      }
    }
  } else if (d.orm === "typeorm") {
    const database = join(d.root, "src", "infrastructure", "db"),
      entityPath = join(database, `${kebab(noun)}.entity.ts`),
      sourcePath = join(database, "data-source.ts");
    files.set(
      entityPath,
      `import {Column,Entity,PrimaryGeneratedColumn} from 'typeorm';\n@Entity() export class ${noun}Entity{@PrimaryGeneratedColumn() id!:number;@Column('text') name!:string;}\n`,
    );
    if (existsSync(sourcePath)) {
      let source = readFileSync(sourcePath, "utf8");
      if (!source.includes(`${noun}Entity`)) {
        source = source.replace(
          /entities:\s*\[([\s\S]*?)\]/,
          (_match, entities: string) => {
            const registered = entities
              .split(",")
              .map((entity) => entity.trim())
              .filter(Boolean);
            if (!registered.includes(`${noun}Entity`))
              registered.push(`${noun}Entity`);
            return `entities: [${registered.join(", ")}]`;
          },
        );
        source = `import {${noun}Entity} from './${kebab(noun)}.entity.js';\n${source}`;
        files.set(sourcePath, source);
      }
    }
  } else if (d.orm === "mongoose") {
    const path =
      d.arch === "layered"
        ? databasePath(d, `${kebab(noun)}.model.${d.lang}`)
        : join(d.root, "src", "models", `${kebab(noun)}.model.${d.lang}`);
    files.set(
      path,
      isCjs(d)
        ? `const {Schema,model}=require('mongoose');\nconst ${noun}Model=model('${noun}',new Schema({name:{type:String,required:true}}));\nmodule.exports={${noun}Model};\n`
        : `import {Schema,model} from 'mongoose';\nexport const ${noun}Model=model('${noun}',new Schema({name:{type:String,required:true}}));\n`,
    );
  }
  return files;
}

type ParsedImport = {
  source: string;
  imported: string;
  local: string;
};

function parsedImports(source: string): ParsedImport[] {
  const imports: ParsedImport[] = [];
  const patterns = [
    /import\s*\{([^}]+)\}\s*from\s*['"]([^'"]+)['"]/g,
    /(?:const|let)\s*\{([^}]+)\}\s*=\s*require\(\s*['"]([^'"]+)['"]\s*\)/g,
  ];
  for (const pattern of patterns) {
    for (const match of source.matchAll(pattern)) {
      for (const raw of match[1]!.split(",")) {
        const [importedPart, aliasPart] = raw.trim().split(/\s+as\s+|\s*:\s*/);
        if (!importedPart) continue;
        imports.push({
          source: match[2]!,
          imported: importedPart.trim(),
          local: (aliasPart || importedPart).trim(),
        });
      }
    }
  }
  return imports;
}

function exportedNames(source: string): Set<string> {
  const names = new Set<string>();
  for (const match of source.matchAll(
    /\bexport\s+(?:async\s+)?(?:const|let|var|function|class|type|interface|enum)\s+([\p{ID_Start}_$][\p{ID_Continue}$]*)/gu,
  ))
    names.add(match[1]!);
  for (const match of source.matchAll(/\bexport\s*\{([^}]+)\}/g))
    for (const name of match[1]!.split(","))
      names.add(name.trim().split(/\s+as\s+/)[0]!);
  for (const match of source.matchAll(/module\.exports\s*=\s*\{([^}]+)\}/g))
    for (const name of match[1]!.split(","))
      names.add(name.trim().split(/\s*:\s*/)[0]!);
  for (const match of source.matchAll(
    /(?:module\.)?exports\.([\p{ID_Start}_$][\p{ID_Continue}$]*)\s*=/gu,
  ))
    names.add(match[1]!);
  return names;
}

function isFile(path: string): boolean {
  try {
    return statSync(path).isFile();
  } catch {
    return false;
  }
}

function localImportTarget(
  from: string,
  specifier: string,
  files: Map<string, string>,
): string | undefined {
  const target = resolve(dirname(from), specifier);
  const candidates = [
    target,
    `${target}.ts`,
    `${target}.js`,
    `${target}.mjs`,
    `${target}.cjs`,
    target.replace(/\.m?js$/i, ".ts"),
    target.replace(/\.ts$/i, ".js"),
    join(target, "index.ts"),
    join(target, "index.js"),
  ];
  return candidates.find(
    (candidate) => files.has(candidate) || isFile(candidate),
  );
}

function validatePlan(
  files: Map<string, string>,
  _anchoredEdits: Set<string>,
  d: Detection,
): void {
  for (const [path, content] of files) {
    const source = content;
    const bindings = parsedImports(source);
    const seen = new Set<string>();
    for (const binding of bindings) {
      if (seen.has(binding.local))
        throw new Error(
          `Duplicate imported identifier ${binding.local} in ${relative(d.root, path)}`,
        );
      seen.add(binding.local);
    }
    const imports = source.matchAll(
      /(?:from\s*|import\s*\(\s*|require\(\s*)['"](\.{1,2}\/[^'"]+)['"]/g,
    );
    for (const match of imports) {
      const target = localImportTarget(path, match[1]!, files);
      if (!target)
        throw new Error(
          `Planned import does not resolve: ${relative(d.root, path)} -> ${match[1]}`,
        );
    }
    for (const binding of bindings) {
      if (!binding.source.startsWith("./") && !binding.source.startsWith("../"))
        continue;
      const target = localImportTarget(path, binding.source, files);
      if (!target) continue;
      const targetContent = files.get(target) ?? readFileSync(target, "utf8");
      if (!exportedNames(targetContent).has(binding.imported))
        throw new Error(
          `Planned import ${binding.imported} is not exported by ${relative(d.root, target)}`,
        );
    }
  }
}

function createdDirectories(path: string): string[] {
  const missing: string[] = [];
  let current = dirname(path);
  while (!existsSync(current)) {
    missing.push(current);
    const parent = dirname(current);
    if (parent === current) break;
    current = parent;
  }
  return missing.reverse();
}

function applyGenerationPlan(
  plan: GenerationPlan,
  options: GenerateOptions,
  d: Detection,
): string[] {
  const outputs = [...plan.files.entries()].map(([path, content]) => {
    const exists = existsSync(path);
    if (exists && !plan.anchoredEdits.has(path) && !options.force)
      throw new Error(
        `Refusing to overwrite ${relative(d.root, path).split(sep).join("/")}; use --force`,
      );
    return {
      path,
      content,
      exists,
      unchanged: exists && readFileSync(path, "utf8") === content,
      temporary: `${path}.excli-${randomUUID()}.tmp`,
      backup: `${path}.excli-${randomUUID()}.bak`,
      movedOriginal: false,
      installed: false,
    };
  });
  const results = outputs.map(
    ({ path, exists, unchanged }) =>
      `${options.dryRun ? "Would write" : unchanged ? "Unchanged" : exists ? "Updated" : "Created"} ${path}`,
  );
  if (options.dryRun) return results;
  const createdDirs = new Set<string>();
  try {
    for (const output of outputs) {
      if (output.unchanged) continue;
      for (const dir of createdDirectories(output.path)) createdDirs.add(dir);
      mkdirSync(dirname(output.path), { recursive: true });
      writeFileSync(output.temporary, output.content);
    }
    for (const output of outputs) {
      if (output.unchanged) continue;
      if (existsSync(output.path)) {
        renameSync(output.path, output.backup);
        output.movedOriginal = true;
      }
      renameSync(output.temporary, output.path);
      output.installed = true;
    }
  } catch (error) {
    for (const output of [...outputs].reverse()) {
      try {
        if (output.installed && existsSync(output.path))
          unlinkSync(output.path);
        if (output.movedOriginal && existsSync(output.backup))
          renameSync(output.backup, output.path);
        if (existsSync(output.temporary)) unlinkSync(output.temporary);
      } catch {
        // Preserve the original write error while attempting every rollback.
      }
    }
    for (const dir of [...createdDirs].reverse()) {
      try {
        rmdirSync(dir);
      } catch {
        // Non-empty directories are retained only if rollback could not clear them.
      }
    }
    throw error;
  }
  for (const output of outputs) {
    if (output.movedOriginal && existsSync(output.backup))
      unlinkSync(output.backup);
    const marker = join(dirname(output.path), ".gitkeep");
    if (existsSync(marker)) rmSync(marker);
  }
  return results;
}

export async function generateComponent(
  type: string,
  name: string,
  d: Detection,
  options: GenerateOptions,
): Promise<GenerateResult> {
  const plan = await planGeneration(type, name, d, options);
  return { files: applyGenerationPlan(plan, options, d), hints: plan.hints };
}

export async function planGeneration(
  type: string,
  name: string,
  d: Detection,
  options: GenerateOptions,
): Promise<GenerationPlan> {
  if (!validTypes.includes(type))
    throw new Error(`Unsupported component type: ${type}`);
  if (d.hasPackage === false)
    throw new Error(
      "No package.json found in this directory or any parent directory.",
    );
  if (!d.isExpress && !options.forceDetect)
    throw new Error(
      "No Express project detected (express is not a dependency). Use --force-detect to override detection.",
    );
  if (type === "interface" && d.lang !== "ts")
    throw new Error("Interfaces require a TypeScript project.");
  const lang = d.lang,
    ext = lang === "ts" ? "ts" : "js",
    parts = name.replace(/\\/g, "/").split("/").filter(Boolean).map(kebab),
    requestedPath = options.path?.replace(/\\/g, "/");
  if (!parts.length || parts.some((x) => !x))
    throw new Error("Component name must contain letters or numbers.");
  const normalized = parts.join("/"),
    stem = parts.at(-1)!,
    primaryTypes = type === "resource" ? resourceTypes(d.arch) : [type],
    dependencies = type === "resource" ? [] : dependencyTypes(type, d.arch),
    types = [...dependencies, ...primaryTypes];
  const plan = new Map<string, string>(),
    anchoredEdits = new Set<string>(),
    ormArtifacts = new Set<string>(),
    hints: string[] = [];
  const componentNeedsOrmArtifact = [
    "controller",
    "service",
    "route",
    "repository",
    "viewmodel",
    "view",
    "model",
    "schema",
  ].includes(type);
  if (d.orm !== "none" && (type === "resource" || componentNeedsOrmArtifact))
    for (const [path, content] of ormResourceArtifacts(normalized, d)) {
      plan.set(path, content);
      anchoredEdits.add(path);
      ormArtifacts.add(path);
    }
  for (const currentType of types) {
    const defaultFile = componentPath(
      d.arch,
      currentType,
      normalized,
      d.sourceRoot,
      lang,
    );
    const isPrimary = type === "resource" || currentType === type;
    const relativeFile =
      requestedPath && isPrimary && ["interface", "class"].includes(currentType)
        ? requestedPath.endsWith(`.${ext}`)
          ? normalize(requestedPath)
          : join(normalize(requestedPath), `${stem}.${currentType}.${ext}`)
        : options.flat &&
            isPrimary &&
            currentType !== "test" &&
            currentType !== "spec"
          ? join(
              d.sourceRoot,
              folders[currentType] || "components",
              `${stem}.${currentType}.${ext}`,
            )
          : defaultFile;
    if (!isPrimary && existsSync(resolve(d.root, relativeFile))) continue;
    const actual = resolve(d.root, relativeFile),
      sibling =
        currentType === "class"
          ? "interface"
          : currentType === "interface"
            ? "class"
            : "";
    const siblingFile = sibling
      ? join(
          d.root,
          componentPath(d.arch, sibling, normalized, d.sourceRoot, lang),
        )
      : "";
    const symbol =
      sibling && existsSync(siblingFile)
        ? `${safePascal(stem)}${currentType === "class" ? "Class" : "Interface"}`
        : undefined;
    const routeFile = resolve(
        d.root,
        componentPath(d.arch, "route", normalized, d.sourceRoot, lang),
      ),
      routeAvailable = existsSync(routeFile) || plan.has(routeFile);
    const body = componentBody(
      currentType,
      normalized,
      d,
      actual,
      symbol,
      routeAvailable,
    );
    plan.set(actual, body);
    if (
      !["spec", "test"].includes(currentType) &&
      !options.noBarrel &&
      !options.flat
    ) {
      const barrel = join(dirname(actual), `index.${ext}`),
        current =
          plan.get(barrel) ||
          (existsSync(barrel)
            ? readFileSync(barrel, "utf8")
            : "// excli:exports\n");
      if (d.arch === "sdd" && currentType === "test") continue;
      if (d.arch === "sdd")
        plan.set(
          barrel,
          addSddExport(
            current,
            currentType,
            exportSpecifier(barrel, actual, lang, moduleKind(d), true),
            moduleKind(d),
          ),
        );
      else
        plan.set(
          barrel,
          addExport(
            current,
            exportSpecifier(barrel, actual, lang, moduleKind(d), true),
            moduleKind(d),
          ),
        );
      anchoredEdits.add(barrel);
    }
    if (currentType === "route") {
      const app = join(d.root, d.sourceRoot, `app.${ext}`);
      if (!existsSync(app))
        hints.push(
          `Could not auto-mount route: ${relative(d.root, app).split(sep).join("/")} was not found.`,
        );
      else {
        const importPath = exportSpecifier(
            app,
            actual,
            lang,
            moduleKind(d),
            true,
          ),
          router = `${safeCamel(stem)}Router`,
          mount = `/${normalized}`;
        const updated = routeWiring(
          readFileSync(app, "utf8"),
          isCjs(d)
            ? `const { ${router} } = require('${importPath}');`
            : `import { ${router} } from '${importPath}';`,
          `app.use('${mount}', ${router});`,
        );
        if (updated) {
          plan.set(app, updated);
          anchoredEdits.add(app);
        } else
          hints.push(
            `Could not auto-mount route: ${relative(d.root, app).split(sep).join("/")} has no // excli:routes marker.`,
          );
      }
    }
  }
  const primary =
    type === "resource"
      ? undefined
      : requestedPath && ["interface", "class"].includes(type)
        ? resolve(
            d.root,
            requestedPath.endsWith(`.${ext}`)
              ? requestedPath
              : join(requestedPath, `${stem}.${type}.${ext}`),
          )
        : resolve(
            d.root,
            componentPath(d.arch, type, normalized, d.sourceRoot, lang),
          );
  if (
    (type === "interface" || type === "class") &&
    !options.noExport &&
    primary
  ) {
    const pkgPath = join(d.root, "package.json"),
      pkg = existsSync(pkgPath)
        ? (JSON.parse(readFileSync(pkgPath, "utf8")) as Record<string, unknown>)
        : {};
    const tsconfigPath = join(d.root, "tsconfig.json"),
      tsconfig = existsSync(tsconfigPath)
        ? (JSON.parse(readFileSync(tsconfigPath, "utf8")) as Record<
            string,
            unknown
          >)
        : {};
    const entry = resolveEntry(pkg, d.sourceRoot, lang, d.entry, tsconfig);
    const entryPath = join(d.root, entry),
      current =
        plan.get(entryPath) ||
        (existsSync(entryPath)
          ? readFileSync(entryPath, "utf8")
          : "// excli:exports\n");
    plan.set(
      entryPath,
      addExport(
        current,
        exportSpecifier(entryPath, primary, lang, moduleKind(d), true),
        moduleKind(d),
      ),
    );
    anchoredEdits.add(entryPath);
  }
  for (const [path, content] of plan) {
    if (existsSync(path) && !anchoredEdits.has(path) && !options.force)
      throw new Error(
        `Refusing to overwrite ${relative(d.root, path).split(sep).join("/")}; use --force`,
      );
  }
  const formatted = new Map<string, string>();
  for (const [path, rawContent] of plan) {
    formatted.set(path, await formatGeneratedFile(path, rawContent));
  }
  validatePlan(formatted, anchoredEdits, d);
  return { files: formatted, anchoredEdits, ormArtifacts, hints };
}
