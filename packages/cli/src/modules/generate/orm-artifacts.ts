import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { kebab } from "../../shared/naming.js";
import type { Detection } from "../detect/index.js";
import { databasePath, isCjs, safeCamel, safePascal } from "./paths.js";

export function ormResourceArtifacts(
  name: string,
  d: Detection,
): Map<string, string> {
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
