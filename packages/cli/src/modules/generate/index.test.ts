import { expect, test } from 'bun:test';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { generateComponent, componentPath } from './index.js';

function project(root: string, arch = 'mvc', module: 'esm' | 'cjs' = 'esm', validation = 'none') {
  mkdirSync(join(root, 'src'), { recursive: true });
  writeFileSync(join(root, 'package.json'), JSON.stringify({ dependencies: { express: '^5' }, type: module === 'esm' ? 'module' : 'commonjs' }));
  writeFileSync(join(root, 'src/app.ts'), "import express from 'express';\nconst app=express();\n// excli:routes\n");
  writeFileSync(join(root, 'src/index.ts'), '// excli:exports\n');
  return { root, isExpress: true, lang: 'ts' as const, module, arch, orm: 'none', validation, pm: 'npm' as const, sourceRoot: 'src', entry: 'src/index.ts', db: '' };
}

const options = { force: false, dryRun: false, flat: false, noBarrel: false, noExport: false };

test('AC-generate-01: uses nested folder-per-component paths', () => {
  expect(componentPath('mvc', 'controller', 'users/profile', 'src', 'ts')).toContain('users/profile');
  expect(componentPath('mvc', 'test', 'widget', 'src', 'ts')).toBe(join('src', 'test', 'widget.test.ts'));
});

test('AC-generate-02: resource output has handlers, validation, HTTP test, and every barrel', async () => {
  const root = mkdtempSync(join(tmpdir(), 'excli-resource-test-'));
  try {
    const d = project(root, 'sdd', 'esm', 'zod');
    await generateComponent('resource', 'posts', d, options);
    expect(readFileSync(join(root, 'src/modules/posts/posts.routes.ts'), 'utf8')).toContain('postsRouter');
    expect(readFileSync(join(root, 'src/modules/posts/posts.controller.ts'), 'utf8')).toContain('parsePosts');
    expect(readFileSync(join(root, 'src/modules/posts/posts.controller.ts'), 'utf8')).toContain('from');
    expect(readFileSync(join(root, 'src/test/posts.test.ts'), 'utf8')).toContain('fetch(');
    for (const file of ['posts.repository.ts', 'posts.model.ts', 'posts.service.ts', 'posts.schema.ts', 'posts.controller.ts', 'posts.routes.ts', 'index.ts']) {
      expect(existsSync(join(root, 'src/modules/posts', file)), file).toBe(true);
    }
    expect(readFileSync(join(root, 'src/modules/posts/index.ts'), 'utf8')).toContain('export * as controller');
  } finally { rmSync(root, { recursive: true, force: true }); }
});

test('AC-generate-03: tests health when a named route does not exist', async () => {
  const root = mkdtempSync(join(tmpdir(), 'excli-test-health-'));
  try {
    const d = project(root);
    await generateComponent('test', 'widget', d, options);
    expect(readFileSync(join(root, 'src/test/widget.test.ts'), 'utf8')).toContain('/health');
  } finally { rmSync(root, { recursive: true, force: true }); }
});

test('AC-generate-04: refuses a non-Express directory unless detection is overridden', async () => {
  const root = mkdtempSync(join(tmpdir(), 'excli-no-express-'));
  try {
    const d = { ...project(root), isExpress: false };
    await expect(generateComponent('controller', 'users', d, options)).rejects.toThrow('No Express project detected');
    await expect(generateComponent('controller', 'users', d, { ...options, forceDetect: true })).resolves.toBeDefined();
  } finally { rmSync(root, { recursive: true, force: true }); }
});

test('AC-generate-05: maps interface paths and exports from the configured entry', async () => {
  const root = mkdtempSync(join(tmpdir(), 'excli-interface-path-'));
  try {
    const d = project(root);
    writeFileSync(join(root, 'package.json'), JSON.stringify({ dependencies: { express: '^5' }, type: 'module', main: 'dist/esm/index.js' }));
    writeFileSync(join(root, 'tsconfig.json'), JSON.stringify({ compilerOptions: { outDir: 'dist/esm', rootDir: 'src' } }));
    await generateComponent('interface', 'user-dto', d, { ...options, path: 'src\\contracts' });
    expect(existsSync(join(root, 'src/contracts/user-dto.interface.ts'))).toBe(true);
    expect(readFileSync(join(root, 'src/index.ts'), 'utf8')).toContain('./contracts/user-dto.interface.js');
  } finally { rmSync(root, { recursive: true, force: true }); }
});

test('AC-generate-06: TypeScript CommonJS projects still emit TS module syntax', async () => {
  const root = mkdtempSync(join(tmpdir(), 'excli-ts-cjs-'));
  try {
    const d = project(root, 'mvc', 'cjs');
    await generateComponent('resource', 'r1', d, options);
    await generateComponent('interface', 'i1', d, options);
    const controller = readFileSync(join(root, 'src/controllers/r1/r1.controller.ts'), 'utf8');
    const barrel = readFileSync(join(root, 'src/index.ts'), 'utf8');
    expect(controller).toContain("import type { Request, Response }");
    expect(controller).not.toContain('require(');
    expect(controller).not.toContain('module.exports');
    expect(barrel).toContain('export * from');
    expect(barrel).not.toContain('Object.assign');
  } finally { rmSync(root, { recursive: true, force: true }); }
});

test('AC-generate-07: numeric and Unicode names stay valid and URL-safe', async () => {
  const root = mkdtempSync(join(tmpdir(), 'excli-name-edge-'));
  try {
    const d = project(root);
    await generateComponent('resource', '123abc', d, options);
    expect(readFileSync(join(root, 'src/controllers/123abc/123abc.controller.ts'), 'utf8')).toContain('function list_123abc');
    const other = mkdtempSync(join(tmpdir(), 'excli-unicode-'));
    try {
      await generateComponent('resource', '日本語', project(other), options);
      expect(readFileSync(join(other, 'src/test/日本語.test.ts'), 'utf8')).toContain(encodeURIComponent('日本語'));
    } finally { rmSync(other, { recursive: true, force: true }); }
  } finally { rmSync(root, { recursive: true, force: true }); }
});

test('AC-generate-08: formatting preserves CRLF and force reports unchanged output', async () => {
  const root = mkdtempSync(join(tmpdir(), 'excli-crlf-'));
  try {
    const d = project(root);
    const app = "const app = {}\r\n// excli:routes\r\n";
    writeFileSync(join(root, 'src/app.ts'), app);
    await generateComponent('route', 'foo-bar', d, options);
    const updated = readFileSync(join(root, 'src/app.ts'), 'utf8');
    expect(updated).toContain('\r\n');
    expect(updated.replaceAll('\r\n', '')).not.toContain('\n');
    await generateComponent('interface', 'same', d, options);
    const result = await generateComponent('interface', 'same', d, { ...options, force: true });
    expect(result.files.some(x => x.startsWith('Unchanged '))).toBe(true);
  } finally { rmSync(root, { recursive: true, force: true }); }
});

test('AC-generate-09: JavaScript class generation avoids TypeScript parameter properties', async () => {
  const root = mkdtempSync(join(tmpdir(), 'excli-js-class-'));
  try {
    const d = { ...project(root), lang: 'js' as const };
    await generateComponent('class', 'mailer', d, options);
    expect(readFileSync(join(root, 'src/classes/mailer/mailer.class.js'), 'utf8')).toContain('constructor(name)');
  } finally { rmSync(root, { recursive: true, force: true }); }
});

test('AC-generate-10: resource uses configured ORM and validation schema', async () => {
  const root = mkdtempSync(join(tmpdir(), 'excli-orm-resource-'));
  try {
    const d = { ...project(root, 'layered', 'esm', 'zod'), orm: 'prisma' };
    mkdirSync(join(root, 'prisma'), { recursive: true });
    writeFileSync(join(root, 'prisma/schema.prisma'), 'model User { id String @id name String }\n');
    await generateComponent('resource', 'posts', d, options);
    expect(readFileSync(join(root, 'src/infrastructure/repositories/posts/posts.repository.ts'), 'utf8')).toContain(').post');
    expect(readFileSync(join(root, 'src/interfaces/http/controllers/posts/posts.controller.ts'), 'utf8')).toContain("from '../../routes/posts/posts.schema.js'");
    expect(readFileSync(join(root, 'src/interfaces/http/routes/posts/posts.routes.ts'), 'utf8')).toContain('postsRouter');
    expect(readFileSync(join(root, 'prisma/schema.prisma'), 'utf8')).toContain('model Post');
  } finally { rmSync(root, { recursive: true, force: true }); }
});
