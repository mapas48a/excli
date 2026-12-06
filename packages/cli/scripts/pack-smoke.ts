import { mkdtempSync, readdirSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { spawnSync } from 'node:child_process';
const dir=mkdtempSync(join(tmpdir(),'excli-pack-'));const pkg=join(import.meta.dir,'..');
const run=(cmd:string,args:string[],cwd:string)=>{const r=spawnSync(cmd,args,{cwd,encoding:'utf8'});if(r.status!==0)throw new Error(`${cmd} failed: ${r.stderr}`);return r.stdout;};
try{run('npm',['pack','--pack-destination',dir],pkg);const tar=join(dir,readdirSync(dir).find(x=>x.endsWith('.tgz'))!);run('npm',['exec','--yes','--package',tar,'--','excli','--help'],dir);console.log('Packed tarball runs through npm exec.');}finally{rmSync(dir,{recursive:true,force:true});}
