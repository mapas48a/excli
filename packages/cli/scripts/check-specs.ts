import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
const root=join(import.meta.dir,'..');
const files=(dir:string):string[]=>readdirSync(dir,{withFileTypes:true}).flatMap(e=>e.isDirectory()?files(join(dir,e.name)):[join(dir,e.name)]);
const specs=files(join(root,'specs')).filter(x=>x.endsWith('.md'));const tests=files(join(root,'src')).filter(x=>x.endsWith('.test.ts')).map(x=>readFileSync(x,'utf8')).join('\n');
const missing:string[]=[];for(const file of specs){const body=readFileSync(file,'utf8');for(const [,id] of body.matchAll(/\b(AC-[a-z]+-\d+)\s*:/g))if(!tests.includes(`'${id}:`)&&!tests.includes(`"${id}:`))missing.push(`${id} (${file})`);}
if(missing.length){console.error(`Missing tests for acceptance criteria:\n${missing.join('\n')}`);process.exitCode=1;}else console.log(`All acceptance criteria map to tests (${specs.length} module specs).`);
