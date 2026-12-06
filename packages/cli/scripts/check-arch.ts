import { readdirSync, readFileSync } from 'node:fs';
import { join, relative } from 'node:path';
const root=join(import.meta.dir,'../src'),modules=join(root,'modules');
const files=(dir:string):string[]=>readdirSync(dir,{withFileTypes:true}).flatMap(e=>e.isDirectory()?files(join(dir,e.name)):[join(dir,e.name)]);
const issues:string[]=[];for(const file of files(root).filter(x=>x.endsWith('.ts'))){const rel=relative(root,file).replaceAll('\\','/');const source=readFileSync(file,'utf8');if(rel.startsWith('shared/')){if(/from ['"].*modules\//.test(source))issues.push(`${rel} imports a module`);continue;}
 if(rel.startsWith('modules/')){const owner=rel.split('/')[1];for(const match of source.matchAll(/from ['"]([^'"]+)['"]/g)){const spec=match[1]!;if(spec.includes('/modules/')){const target=spec.slice(spec.indexOf('modules/')+8).split('/')[0];if(target!==owner&&!spec.endsWith('/index.js'))issues.push(`${rel} imports another module's internals: ${spec}`);if(target!==owner&&spec.endsWith('/index.js')){const graph=join(modules,target,'index.ts');if(!existsSync(graph))issues.push(`${rel} imports missing module ${target}`);}}if(spec.includes('/cli/'))issues.push(`${rel} imports src/cli`);}}
}
if(issues.length){console.error(issues.join('\n'));process.exitCode=1;}else console.log('Module import boundaries are valid.');
import { existsSync } from 'node:fs';
