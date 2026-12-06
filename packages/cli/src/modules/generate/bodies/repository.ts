import { join } from "node:path";
import { randomUUID } from "node:crypto";
import { kebab } from "../../../shared/naming.js";
import type { Detection } from "../../detect/index.js";
import {
  databasePath,
  importPath,
  isCjs,
  safeCamel,
  safePascal,
  sourceFilePath,
} from "../paths.js";

export function repositoryBody(name: string, d: Detection): string {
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
