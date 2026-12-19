export type CliArgs={_:string[];[key:string]:string|boolean|string[]};
const booleanFlags=new Set(['help','h','version','v','V','yes','force','dry-run','install','no-install','git','no-git','json','cjs','no-export','no-barrel','flat','no-wiring','force-detect','compile','no-aot']);
export function parseArgs(argv:string[]):CliArgs{
 const out:CliArgs={_:[]};for(let i=0;i<argv.length;i++){
  if(argv[i]==="--"){out.passthrough=argv.slice(i+1);break;}
  const token=argv[i]!;if(!token.startsWith('-')){out._.push(token);continue;}
  const raw=token.replace(/^-+/,''),eq=raw.indexOf('=');if(eq>=0){out[raw.slice(0,eq)]=raw.slice(eq+1);continue;}
  const key=raw==='V'?'version':raw;const next=argv[i+1];if(!booleanFlags.has(raw)&&next&&!next.startsWith('-')){out[key]=next;i++;}else out[key]=true;
 }
 if(out.n)out.name=out.n;return out;
}
