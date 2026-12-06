import { dirname, join, resolve } from "node:path";
import { kebab } from "../../../shared/naming.js";
import type { Detection } from "../../detect/index.js";
import {
  componentPath,
  databasePath,
  importPath,
  isCjs,
  safePascal,
} from "../paths.js";

export function httpTestBody(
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
