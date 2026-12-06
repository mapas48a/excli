#!/usr/bin/env node
import { run } from './cli/index.js';
import { fileURLToPath } from 'node:url';
import { realpathSync } from 'node:fs';
import { resolve } from 'node:path';
export { run };
if(process.argv[1]&&resolve(realpathSync(process.argv[1]))===resolve(fileURLToPath(import.meta.url)))run().catch(error=>{console.error(`excli: ${error instanceof Error?error.message:String(error)}`);process.exitCode=1;});
