#!/usr/bin/env node
// Readability gate. Fails loudly with file:line for every violation.
import { readdirSync, readFileSync, statSync, existsSync } from 'node:fs';
import { join, relative, dirname, extname } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const MAX_LINES = 150;
const MAX_COLS = 110;
const CHECKED = new Set(['.astro', '.ts', '.css', '.mjs', '.md']);
const IGNORED = new Set(['node_modules', 'dist', '.astro', 'assets']);
const problems = [];

const fail = (file, line, message) => problems.push(`${relative(root, file)}:${line}  ${message}`);

function walk(dir) {
  return readdirSync(dir).flatMap((name) => {
    const full = join(dir, name);
    if (IGNORED.has(name)) return [];
    return statSync(full).isDirectory() ? walk(full) : [full];
  });
}

function checkFile(file) {
  const ext = extname(file);
  if (!CHECKED.has(ext) || file.endsWith('.d.ts')) return;
  const lines = readFileSync(file, 'utf8').split('\n');
  const count = lines.at(-1) === '' ? lines.length - 1 : lines.length;
  if (count > MAX_LINES) fail(file, MAX_LINES + 1, `file has ${count} lines (max ${MAX_LINES})`);
  lines.forEach((text, index) => {
    const n = index + 1;
    if (text.length > MAX_COLS) fail(file, n, `line is ${text.length} chars (max ${MAX_COLS})`);
    if (ext === '.mjs' && file.endsWith('check-quality.mjs')) return;
    if (/\sstyle\s*=/.test(text) && ext === '.astro') fail(file, n, 'inline style= attribute');
    if (/!important/.test(text) && ext !== '.md') fail(file, n, '!important is not allowed');
    if (ext === '.ts' && /(:\s*any\b|\bas any\b|<any>|any\[\])/.test(text)) {
      fail(file, n, 'the any type is not allowed');
    }
    if (ext === '.astro' && /<style[\s>]/.test(text)) fail(file, n, '<style> block in markup');
  });
}

function checkComponents() {
  const base = join(root, 'src/components');
  for (const name of readdirSync(base)) {
    const dir = join(base, name);
    if (!statSync(dir).isDirectory()) continue;
    for (const needed of [`${name}.astro`, `${name}.css`]) {
      if (!existsSync(join(dir, needed))) fail(join(dir, needed), 1, 'component folder is missing this file');
    }
  }
}

walk(root).forEach(checkFile);
checkComponents();

if (problems.length) {
  console.error(`\ncheck:quality failed with ${problems.length} problem(s):\n`);
  console.error(problems.map((p) => `  ${p}`).join('\n'));
  process.exit(1);
}
console.log('check:quality passed');
