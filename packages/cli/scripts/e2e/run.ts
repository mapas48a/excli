import { createHash } from "node:crypto";
import {
  cpSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  rmSync,
  statSync,
  writeFileSync,
} from "node:fs";
import { createServer } from "node:net";
import { homedir } from "node:os";
import { dirname, join, relative, resolve } from "node:path";
import { spawn, spawnSync } from "node:child_process";
import { compileRows, type Combo, type PackageManager } from "./matrix.js";
import { canCompile, detectBun } from "../../src/modules/doctor/index.js";
import {
  cachedNodeModules as cachedNodeModulesIn,
  exists,
  installCachedNodeModules,
} from "./dependency-cache.js";

export type RunOptions = {
  full: boolean;
  fast: boolean;
  comboPrefix?: string;
  pm?: string;
};
export type Result = {
  pm: string;
  id: string;
  status: "PASS" | "STATIC" | "FAIL";
  details: string;
  seconds: number;
};

const timeouts = { install: 90_000, phase: 90_000, server: 30_000 };
const cliDir = resolve(import.meta.dir, "../..");
const dist = join(cliDir, "dist/index.js");
const temporary =
  process.env.EXCLI_E2E_CACHE_DIR ||
  join(homedir(), ".cache", `excli-e2e-${process.pid}`);
const cacheRoot = join(temporary, "dependency-cache");
const sharedStore = join(temporary, "pnpm-store");
const packageCaches = new Map<string, Promise<string>>();
const typecheckCaches = new Map<string, Promise<void>>();
const results: Result[] = [];
let packedCliTarball = "";
let mongoTestQueue: Promise<void> = Promise.resolve();
const ownedContainers: string[] = [];
let postgresContainer: string | undefined;
let mysqlContainer: string | undefined;
let postgresBaseUrl: string | undefined;
let mysqlBaseUrl: string | undefined;
let mongoBaseUrl: string | undefined;

function executable(name: string): string {
  return Bun.which(name) || name;
}

async function run(
  command: string,
  args: string[],
  cwd: string,
  env: NodeJS.ProcessEnv = process.env,
  timeout = timeouts.phase,
): Promise<string> {
  const child = Bun.spawn([executable(command), ...args], {
    cwd,
    env,
    stdout: "pipe",
    stderr: "pipe",
  });
  let timer: ReturnType<typeof setTimeout> | undefined;
  const stdout = new Response(child.stdout).text();
  const stderr = new Response(child.stderr).text();
  const exit = child.exited;
  const status = await Promise.race([
    exit,
    new Promise<number>((_, reject) => {
      timer = setTimeout(() => {
        child.kill("SIGKILL");
        reject(
          new Error(
            `${command} ${args.join(" ")} timed out after ${timeout}ms`,
          ),
        );
      }, timeout);
    }),
  ]);
  if (timer) clearTimeout(timer);
  const [out, err] = await Promise.all([stdout, stderr]);
  if (status !== 0)
    throw new Error(
      `${command} ${args.join(" ")} failed (${status})\n${out}\n${err}`,
    );
  return out;
}

function runSync(command: string, args: string[], cwd = cliDir): string {
  const child = spawnSync(executable(command), args, {
    cwd,
    encoding: "utf8",
    timeout: timeouts.phase,
  });
  if (child.status !== 0)
    throw new Error(
      `${command} ${args.join(" ")} failed\n${child.stdout}\n${child.stderr}`,
    );
  return child.stdout;
}

function packageManagerCommand(
  pm: PackageManager,
  args: string[],
  cwd: string,
  env: NodeJS.ProcessEnv = process.env,
): Promise<string> {
  const cacheArgs =
    args[0] === "install" || args[0] === "add"
      ? pm === "npm"
        ? ["--cache", join(temporary, "npm-cache")]
        : pm === "pnpm"
          ? ["--store-dir", sharedStore]
          : ["--cache-dir", join(temporary, "bun-cache")]
      : [];
  if (pm === "npm") return run("npm", [...args, ...cacheArgs], cwd, env);
  if (pm === "pnpm") return run("pnpm", [...args, ...cacheArgs], cwd, env);
  return run("bun", [...args, ...cacheArgs], cwd, env);
}

const cachedNodeModules = (
  project: string,
  pm: PackageManager,
  production = false,
): Promise<string> =>
  cachedNodeModulesIn(project, pm, {
    cacheRoot,
    memo: packageCaches,
    production,
    install: (manager, args, cwd) => packageManagerCommand(manager, args, cwd),
  });


function readFiles(root: string): string[] {
  const files: string[] = [];
  const visit = (directory: string): void => {
    for (const entry of readdirSync(directory, { withFileTypes: true })) {
      if (
        entry.name === "node_modules" ||
        entry.name === "dist" ||
        entry.name === ".git"
      )
        continue;
      const path = join(directory, entry.name);
      if (entry.isDirectory()) visit(path);
      else if (entry.isFile()) files.push(path);
    }
  };
  visit(root);
  return files;
}

function assertStatic(project: string, baseline?: Map<string, string>): void {
  const pkg = JSON.parse(
    readFileSync(join(project, "package.json"), "utf8"),
  ) as Record<string, Record<string, string>>;
  const declared = new Set([
    ...Object.keys(pkg.dependencies || {}),
    ...Object.keys(pkg.devDependencies || {}),
  ]);
  const serverFiles = readFiles(project).filter((file) =>
    /[\\/]src[\\/]server\.(?:ts|js)$/.test(file),
  );
  if (serverFiles.length !== 1)
    throw new Error(
      `Expected one generated server entry, found ${serverFiles.length}`,
    );
  const serverSource = readFileSync(serverFiles[0]!, "utf8").trimStart();
  const packageJson = JSON.parse(
    readFileSync(join(project, "package.json"), "utf8"),
  ) as { type?: string };
  const dotenvLoad =
    packageJson.type !== "module"
      ? "require('dotenv/config')"
      : "import 'dotenv/config'";
  const dotenvIndex = serverSource.indexOf(dotenvLoad);
  if (dotenvIndex !== 0 || serverSource.indexOf("process.env") < dotenvIndex)
    throw new Error(
      `${relative(project, serverFiles[0]!)} must load dotenv before reading process.env`,
    );
  const builtins = new Set([
    "assert",
    "buffer",
    "crypto",
    "events",
    "fs",
    "http",
    "https",
    "module",
    "os",
    "path",
    "process",
    "stream",
    "url",
    "util",
  ]);
  for (const file of readFiles(project)) {
    if (
      !/\.(?:ts|js|mjs|cjs)$/.test(file) ||
      /[\\/]node_modules[\\/]|[\\/]src[\\/]generated[\\/]/.test(file)
    )
      continue;
    const source = readFileSync(file, "utf8");
    for (const [index, line] of source.split(/\r?\n/).entries()) {
      if (line.length > 120)
        throw new Error(
          `Generated source exceeds 120 columns: ${file}:${index + 1}`,
        );
    }
    for (const match of source.matchAll(
      /(?:from\s*|import\s*|require\s*\()\s*['"]([^'"]+)['"]/g,
    )) {
      const spec = match[1]!;
      if (spec.startsWith(".")) {
        const target = resolve(dirname(file), spec);
        const candidates = [
          target,
          `${target}.ts`,
          `${target}.js`,
          `${target}.mjs`,
          `${target}.cjs`,
          target.replace(/\.m?js$/i, ".ts"),
          target.replace(/\.ts$/i, ".js"),
          join(target, "index.ts"),
          join(target, "index.js"),
        ];
        if (
          !candidates.some(exists) &&
          !(
            spec.includes("/generated/prisma/") &&
            exists(join(project, "prisma/schema.prisma"))
          )
        )
          throw new Error(`${relative(project, file)} imports missing ${spec}`);
        continue;
      }
      if (spec.startsWith("node:") || builtins.has(spec)) continue;
      const dependency = spec.startsWith("@")
        ? spec.split("/").slice(0, 2).join("/")
        : spec.split("/")[0]!;
      if (!declared.has(dependency))
        throw new Error(
          `${relative(project, file)} imports undeclared package ${dependency}`,
        );
    }
    if (!baseline || baseline.get(file) === source) continue;
    const identifiers = new Set<string>();
    const importPaths = new Set<string>();
    const namedPatterns = [
      /import\s*\{([^}]+)\}\s*from\s*['"]([^'"]+)['"]/g,
      /(?:const|let)\s*\{([^}]+)\}\s*=\s*require\(\s*['"]([^'"]+)['"]\s*\)/g,
    ];
    for (const pattern of namedPatterns) {
      for (const match of source.matchAll(pattern)) {
        const key = `${pattern.source.startsWith("import") ? "esm" : "cjs"}:${match[2]}`;
        if (importPaths.has(key))
          throw new Error(
            `${relative(project, file)} imports ${match[2]} more than once`,
          );
        importPaths.add(key);
        for (const specifier of match[1]!.split(",")) {
          const local = specifier
            .trim()
            .split(/\s+as\s+|\s*:\s*/)
            .at(-1)!;
          if (identifiers.has(local))
            throw new Error(
              `${relative(project, file)} imports ${local} more than once`,
            );
          identifiers.add(local);
        }
      }
    }
    if (
      file.endsWith(".js") ||
      file.endsWith(".mjs") ||
      file.endsWith(".cjs")
    ) {
      const checked = spawnSync("node", ["--check", file], {
        cwd: project,
        encoding: "utf8",
        timeout: 10_000,
      });
      if (checked.status !== 0)
        throw new Error(
          `node --check ${relative(project, file)}: ${checked.stderr}`,
        );
    }
  }
  const drizzleConfig = ["ts", "js", "cjs"]
    .map((extension) => join(project, `drizzle.config.${extension}`))
    .find(exists);
  if (drizzleConfig) {
    const config = readFileSync(drizzleConfig, "utf8");
    const schema = config.match(/schema:\s*['"]([^'"]+)['"]/i)?.[1];
    if (!schema || !exists(join(project, schema)))
      throw new Error(`Drizzle config points to missing schema: ${schema}`);
  }
  const prismaSchema = join(project, "prisma/schema.prisma");
  if (exists(prismaSchema)) {
    const schema = readFileSync(prismaSchema, "utf8");
    if (!schema.includes("datasource db"))
      throw new Error("Prisma schema has no datasource");
    for (const file of readFiles(project).filter((path) =>
      /client\.ts$/.test(path),
    )) {
      const importPath = readFileSync(file, "utf8").match(
        /from ['"]([^'"]*generated\/prisma\/client\.js)['"]/,
      )?.[1];
      if (importPath) {
        const expected = resolve(dirname(file), importPath).replace(
          /\.js$/,
          ".ts",
        );
        if (!expected.endsWith("/src/generated/prisma/client.ts"))
          throw new Error(`Unexpected Prisma client path: ${expected}`);
      }
    }
  }
}

const generatedComponentTypes = [
  "controller",
  "service",
  "route",
  "model",
  "middleware",
  "schema",
  "repository",
  "viewmodel",
  "view",
  "spec",
  "interface",
  "class",
  "resource",
  "test",
];

function generatorStackMatrix(combos: Combo[]): Combo[] {
  const seen = new Set<string>();
  const selected: Combo[] = [];
  for (const combo of combos) {
    const key = [combo.arch, combo.lang, combo.cjs, combo.orm].join(":");
    if (seen.has(key)) continue;
    seen.add(key);
    const db =
      combo.orm === "none"
        ? ""
        : combo.orm === "mongoose"
          ? "mongodb"
          : "sqlite";
    selected.push({ ...combo, db, validation: "zod", pm: "npm" });
  }
  return selected;
}

async function staticGeneratorRun(stack: Combo, index: number): Promise<void> {
  const id = `${stack.arch}-${stack.lang}-${stack.cjs ? "cjs" : "esm"}-${stack.orm}`;
  const project = join(temporary, `components-${index}-${id}`);
  const started = Date.now();
  try {
    await scaffold(project, stack, "npm");
    if (stack.lang === "ts") {
      const cache = await cachedNodeModules(project, "npm");
      installCachedNodeModules(project, cache);
    }
    const baseline = new Map(
      readFiles(project)
        .filter((file) => /\.(?:ts|js|mjs|cjs)$/.test(file))
        .map((file) => [file, readFileSync(file, "utf8")]),
    );
    for (const type of generatedComponentTypes) {
      const name = `r6-${type}`;
      try {
        await run("node", [dist, "g", type, name], project);
      } catch (error) {
        if (type === "interface" && stack.lang === "js") {
          const message =
            error instanceof Error ? error.message : String(error);
          if (message.includes("Interfaces require a TypeScript project"))
            continue;
        }
        throw error;
      }
    }
    assertStatic(project, baseline);
    if (stack.lang === "ts")
      await packageManagerCommand("npm", ["run", "typecheck"], project);
    results.push({
      pm: "npm",
      id: `generator-${id}`,
      status: "STATIC",
      details: `${generatedComponentTypes.length} component types checked`,
      seconds: Math.round((Date.now() - started) / 1000),
    });
  } catch (error) {
    results.push({
      pm: "npm",
      id: `generator-${id}`,
      status: "FAIL",
      details:
        error instanceof Error
          ? error.message.replaceAll("\n", " ")
          : String(error),
      seconds: Math.round((Date.now() - started) / 1000),
    });
  } finally {
    rmSync(project, { recursive: true, force: true });
    const latest = results.at(-1)!;
    process.stdout.write(
      `\r[${results.length}] ${latest.status} generator:${latest.id} (${latest.seconds}s)`,
    );
    if (latest.status === "FAIL") console.error(latest.details);
  }
}

async function staticGeneratorMatrix(combos: Combo[]): Promise<void> {
  const stacks = generatorStackMatrix(combos);
  await pool(stacks, 4, staticGeneratorRun);
  process.stdout.write("\n");
}

function fastStaticSubset(combos: Combo[]): Combo[] {
  const seen = new Set<string>();
  return combos.filter((combo) => {
    const key = `${combo.arch}:${combo.orm}`;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

function sourceHash(project: string): string {
  const hash = createHash("sha256");
  for (const path of readFiles(project)
    .filter((file) => /\.(?:ts|js)$/.test(file))
    .sort()) {
    hash.update(relative(project, path));
    hash.update(readFileSync(path));
  }
  return hash.digest("hex");
}

async function verifyTypesOnce(
  project: string,
  pm: PackageManager,
  env: NodeJS.ProcessEnv = process.env,
): Promise<void> {
  const key = sourceHash(project);
  const prior = typecheckCaches.get(key);
  if (prior) return prior;
  const check = packageManagerCommand(
    pm,
    ["run", "typecheck"],
    project,
    env,
  ).then(() => undefined);
  typecheckCaches.set(key, check);
  return check;
}

async function runGeneratedTests(
  project: string,
  manager: PackageManager,
  env: NodeJS.ProcessEnv,
  mongoBacked: boolean,
): Promise<void> {
  const runTests = () =>
    packageManagerCommand(
      manager,
      manager === "bun" ? ["run", "test"] : ["test"],
      project,
      env,
    ).then(() => undefined);
  if (!mongoBacked) return runTests();
  const previous = mongoTestQueue;
  let release!: () => void;
  mongoTestQueue = new Promise<void>((resolve) => {
    release = resolve;
  });
  await previous;
  try {
    await runTests();
  } finally {
    release();
  }
}

async function availablePort(): Promise<number> {
  const server = createServer();
  await new Promise<void>((resolve, reject) =>
    server.listen(0, "127.0.0.1", resolve).once("error", reject),
  );
  const address = server.address();
  if (!address || typeof address === "string")
    throw new Error("Unable to allocate an HTTP port");
  await new Promise<void>((resolve, reject) =>
    server.close((error) => (error ? reject(error) : resolve())),
  );
  return address.port;
}

function startDatabase(
  image: string,
  name: string,
  containerPort: number,
  env: string[],
  ready: string[],
  command: string[] = [],
  hostPort?: number,
): number {
  runSync("docker", [
    "run",
    "-d",
    "--rm",
    "--name",
    name,
    "-p",
    hostPort
      ? `127.0.0.1:${hostPort}:${containerPort}`
      : `127.0.0.1::${containerPort}`,
    ...env.flatMap((value) => ["-e", value]),
    image,
    ...command,
  ]);
  ownedContainers.push(name);
  for (let attempt = 0; attempt < 180; attempt++) {
    const check = spawnSync(executable("docker"), ["exec", name, ...ready], {
      encoding: "utf8",
      timeout: 5_000,
    });
    if (check.status === 0) {
      return Number(
        runSync("docker", ["port", name, `${containerPort}/tcp`])
          .trim()
          .split(":")
          .at(-1),
      );
    }
    Bun.sleepSync(1000);
  }
  throw new Error(`${name} did not become ready`);
}

async function setupDatabases(combos: Combo[]): Promise<void> {
  if (
    combos.some((combo) => combo.db === "postgres") &&
    !process.env.EXCLI_E2E_POSTGRES_URL
  ) {
    const name = `excli-e2e-pg-${process.pid}`;
    const port = startDatabase(
      "postgres:17-alpine",
      name,
      5432,
      ["POSTGRES_USER=user", "POSTGRES_PASSWORD=password", "POSTGRES_DB=excli"],
      ["pg_isready", "-U", "user", "-d", "excli"],
    );
    postgresContainer = name;
    postgresBaseUrl = `postgres://user:password@127.0.0.1:${port}/excli`;
  } else postgresBaseUrl = process.env.EXCLI_E2E_POSTGRES_URL;
  if (
    combos.some((combo) => combo.db === "mysql") &&
    !process.env.EXCLI_E2E_MYSQL_URL
  ) {
    const name = `excli-e2e-mysql-${process.pid}`;
    const port = startDatabase(
      "mysql:8",
      name,
      3306,
      ["MYSQL_ROOT_PASSWORD=password", "MYSQL_DATABASE=excli"],
      [
        "mysqladmin",
        "ping",
        "--silent",
        "-h",
        "127.0.0.1",
        "-uroot",
        "-ppassword",
      ],
    );
    mysqlContainer = name;
    mysqlBaseUrl = `mysql://root:password@127.0.0.1:${port}/excli`;
  } else mysqlBaseUrl = process.env.EXCLI_E2E_MYSQL_URL;
  if (
    combos.some((combo) => combo.db === "mongodb") &&
    !process.env.EXCLI_E2E_MONGODB_URL
  ) {
    const name = `excli-e2e-mongo-${process.pid}`;
    const port = await availablePort();
    startDatabase(
      "mongo:8",
      name,
      port,
      [],
      [
        "mongosh",
        "--port",
        String(port),
        "--quiet",
        "--eval",
        'db.adminCommand("ping").ok',
      ],
      ["mongod", "--replSet", "rs0", "--bind_ip_all", "--port", String(port)],
      port,
    );
    runSync("docker", [
      "exec",
      name,
      "mongosh",
      "--port",
      String(port),
      "--quiet",
      "--eval",
      `rs.initiate({_id:"rs0",members:[{_id:0,host:"127.0.0.1:${port}"}]})`,
    ]);
    for (let attempt = 0; attempt < 60; attempt++) {
      const status = spawnSync(
        executable("docker"),
        [
          "exec",
          name,
          "mongosh",
          "--port",
          String(port),
          "--quiet",
          "--eval",
          "rs.status().myState",
        ],
        { encoding: "utf8", timeout: 5_000 },
      );
      if (status.status === 0 && status.stdout.trim() === "1") break;
      if (attempt === 59)
        throw new Error("MongoDB replica set did not become primary");
      Bun.sleepSync(1000);
    }
    mongoBaseUrl = `mongodb://127.0.0.1:${port}/excli?replicaSet=rs0`;
  } else mongoBaseUrl = process.env.EXCLI_E2E_MONGODB_URL;
}

async function runCli(
  manager: PackageManager,
  args: string[],
  cwd: string,
): Promise<string> {
  void manager;
  return run("node", [dist, ...args], cwd);
}

async function scaffold(
  project: string,
  combo: Combo,
  manager: PackageManager,
  extra: string[] = [],
): Promise<void> {
  const args = [
    "new",
    project,
    "--lang",
    combo.lang,
    "--arch",
    combo.arch,
    "--orm",
    combo.orm,
    "--validation",
    combo.validation,
    "--pm",
    manager,
    "--no-install",
    "--no-git",
    "--agents",
    "none",
    ...extra,
  ];
  if (combo.db) args.push("--db", combo.db);
  if (combo.cjs) args.push("--cjs");
  await runCli(manager, args, temporary);
}

async function databaseUrl(
  combo: Combo,
  index: number,
): Promise<string | undefined> {
  if (combo.db === "postgres" && postgresBaseUrl) {
    const url = new URL(postgresBaseUrl);
    const name = `excli_${process.pid}_${index}`;
    if (postgresContainer)
      await run(
        "docker",
        [
          "exec",
          postgresContainer,
          "psql",
          "-U",
          "user",
          "-d",
          "postgres",
          "-c",
          `CREATE DATABASE "${name}"`,
        ],
        cliDir,
      );
    url.pathname = `/${name}`;
    return url.toString();
  }
  if (combo.db === "mysql" && mysqlBaseUrl) {
    const url = new URL(mysqlBaseUrl);
    const name = `excli_${process.pid}_${index}`;
    if (mysqlContainer)
      await run(
        "docker",
        [
          "exec",
          mysqlContainer,
          "mysql",
          "--user=root",
          "--password=password",
          "-e",
          `CREATE DATABASE \`${name}\``,
        ],
        cliDir,
      );
    url.pathname = `/${name}`;
    return url.toString();
  }
  if (combo.db === "mongodb" && mongoBaseUrl) {
    const url = new URL(mongoBaseUrl);
    url.pathname = `/excli_${process.pid}_${index}`;
    return url.toString();
  }
  return undefined;
}

function reportReadability(project: string): void {
  for (const file of readFiles(project)) {
    if (
      !/\.(?:ts|js|mjs)$/.test(file) ||
      file.includes("/node_modules/") ||
      file.includes("/src/generated/")
    )
      continue;
    for (const [lineNumber, line] of readFileSync(file, "utf8")
      .split(/\r?\n/)
      .entries()) {
      if (line.length > 120)
        throw new Error(
          `Generated source exceeds 120 columns: ${relative(project, file)}:${lineNumber + 1}`,
        );
    }
  }
}

async function testAndBuild(
  project: string,
  manager: PackageManager,
  combo: Combo,
  key: string,
  env: NodeJS.ProcessEnv,
): Promise<void> {
  await runGeneratedTests(project, manager, env, combo.orm === "mongoose");
  await packageManagerCommand(manager, ["run", "build"], project, env);
  if (combo.lang === "ts") await verifyTypesOnce(project, manager, env);
  else {
    for (const file of readFiles(project).filter((path) =>
      path.endsWith(".js"),
    )) {
      const checked = spawnSync("node", ["--check", file], {
        cwd: project,
        encoding: "utf8",
        timeout: 10_000,
      });
      if (checked.status !== 0)
        throw new Error(
          `${relative(project, file)} failed node --check: ${checked.stderr}`,
        );
    }
  }
  void key;
}

async function startServer(
  project: string,
  manager: PackageManager,
  env: NodeJS.ProcessEnv,
): Promise<{ child: ReturnType<typeof spawn>; logs: () => string }> {
  let logs = "";
  const child = spawn(manager, ["run", "start"], {
    cwd: project,
    env,
    detached: process.platform !== "win32",
    stdio: ["ignore", "ignore", "pipe"],
  });
  child.stderr?.on("data", (chunk) => {
    logs += String(chunk);
  });
  return { child, logs: () => logs };
}

function stopServer(child: ReturnType<typeof spawn>): void {
  if (child.pid && process.platform !== "win32") {
    try {
      process.kill(-child.pid, "SIGTERM");
    } catch {
      child.kill();
    }
  } else child.kill();
}

async function awaitHttp(
  url: string,
  child: ReturnType<typeof spawn>,
  timeout = timeouts.server,
): Promise<Response> {
  const until = Date.now() + timeout;
  while (Date.now() < until) {
    if (child.exitCode !== null)
      throw new Error(`Server exited with code ${child.exitCode}`);
    try {
      const response = await fetch(url);
      if (response.ok) return response;
    } catch {
      /* The server has not bound its port yet. */
    }
    await new Promise((resolve) => setTimeout(resolve, 250));
  }
  throw new Error(`Server did not answer ${url} within ${timeout}ms`);
}

async function dynamicRun(
  combo: Combo,
  manager: PackageManager,
  index: number,
): Promise<void> {
  const project = join(temporary, `project-${index}-${combo.id}`);
  const started = Date.now();
  let server: ReturnType<typeof spawn> | undefined;
  try {
    await scaffold(project, combo, manager);
    assertStatic(project);
    const fullCache = await cachedNodeModules(project, manager);
    installCachedNodeModules(project, fullCache);
    const database = await databaseUrl(combo, index);
    const port = await availablePort();
    const mongoTemp = join(temporary, "mongo-temp");
    mkdirSync(mongoTemp, { recursive: true });
    const env: NodeJS.ProcessEnv = {
      ...process.env,
      PORT: String(port),
      TMPDIR: mongoTemp,
    };
    if (database) env.DATABASE_URL = database;
    if (combo.orm === "mongoose" && !database)
      throw new Error("Mongoose run has no test database URL");
    let runtimeEnv = env;
    if (combo.orm === "mongoose" && combo.lang === "js" && combo.cjs) {
      const customDatabase = database!.replace(
        /\/[^/?]+(?=\?|$)/,
        `/excli_env_check_${index}`,
      );
      writeFileSync(
        join(project, ".env"),
        `PORT=3000\nDATABASE_URL=${customDatabase}\n`,
      );
      runtimeEnv = { ...env };
      delete runtimeEnv.DATABASE_URL;
    }
    await testAndBuild(project, manager, combo, combo.id, env);
    const productionCache = await cachedNodeModules(project, manager, true);
    installCachedNodeModules(project, productionCache);
    const first = await startServer(project, manager, runtimeEnv);
    server = first.child;
    const base = `http://127.0.0.1:${port}`;
    await awaitHttp(`${base}/health`, server);
    const initial = await fetch(`${base}/users`);
    if (!Array.isArray(await initial.json()))
      throw new Error("GET /users did not return a collection");
    const recordName = `Persistence ${index}`;
    if (combo.validation !== "none") {
      const invalid = await fetch(`${base}/users`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: "{}",
      });
      if (invalid.status !== 400)
        throw new Error(`Invalid POST returned ${invalid.status}`);
    }
    const createdResponse = await fetch(`${base}/users`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ name: recordName }),
    });
    if (createdResponse.status !== 201)
      throw new Error(`POST /users returned ${createdResponse.status}`);
    const created = (await createdResponse.json()) as { id: string | number };
    const rows = (await (await fetch(`${base}/users`)).json()) as Array<{
      id: string | number;
      name: string;
    }>;
    if (
      !rows.some(
        (row) =>
          String(row.id) === String(created.id) && row.name === recordName,
      )
    )
      throw new Error("POST result was not returned by a subsequent GET");
    stopServer(server);
    server = undefined;
    await new Promise((resolve) => setTimeout(resolve, 500));
    server = (await startServer(project, manager, runtimeEnv)).child;
    await awaitHttp(`${base}/health`, server);
    const persisted = (await (await fetch(`${base}/users`)).json()) as Array<{
      id: string | number;
    }>;
    const survived = persisted.some(
      (row) => String(row.id) === String(created.id),
    );
    if (combo.orm === "none" ? survived : !survived)
      throw new Error(
        "Persistence behavior did not match the selected repository",
      );
    stopServer(server);
    server = undefined;
    await runCli(manager, ["g", "resource", "users/profile"], project);
    await runCli(manager, ["g", "route", "users/profile", "--force"], project);
    await runCli(manager, ["g", "resource", "items"], project);
    await runCli(manager, ["g", "class", "mailer"], project);
    reportReadability(project);
    results.push({
      pm: manager,
      id: combo.id,
      status: "PASS",
      details: "",
      seconds: Math.round((Date.now() - started) / 1000),
    });
  } catch (error) {
    if (server) stopServer(server);
    results.push({
      pm: manager,
      id: combo.id,
      status: "FAIL",
      details:
        error instanceof Error
          ? error.message.replaceAll("\n", " ")
          : String(error),
      seconds: Math.round((Date.now() - started) / 1000),
    });
  } finally {
    rmSync(project, { recursive: true, force: true });
  }
  const latest = results.at(-1)!;
  process.stdout.write(
    `\r[${results.length}] ${latest.status} ${manager}:${combo.id} (${latest.seconds}s)`,
  );
  if (latest.status === "FAIL") console.error(latest.details);
}

async function staticRun(
  combo: Combo,
  manager: PackageManager,
  index: number,
  typecheck: boolean,
): Promise<void> {
  const project = join(temporary, `static-${index}-${combo.id}`);
  const started = Date.now();
  try {
    await scaffold(project, combo, manager);
    assertStatic(project);
    if (typecheck && combo.lang === "ts") {
      const dependencyCache = await cachedNodeModules(project, manager);
      installCachedNodeModules(project, dependencyCache);
      await verifyTypesOnce(project, manager);
    }
    results.push({
      pm: manager,
      id: combo.id,
      status: "STATIC",
      details: "",
      seconds: Math.round((Date.now() - started) / 1000),
    });
  } catch (error) {
    results.push({
      pm: manager,
      id: combo.id,
      status: "FAIL",
      details:
        error instanceof Error
          ? error.message.replaceAll("\n", " ")
          : String(error),
      seconds: Math.round((Date.now() - started) / 1000),
    });
  } finally {
    rmSync(project, { recursive: true, force: true });
  }
}

async function compileRun(combo: Combo, index: number): Promise<void> {
  const manager = combo.pm;
  const project = join(temporary, `compile-${index}-${combo.id}`);
  const standalone = join(temporary, `binary-${index}-${combo.id}`);
  const started = Date.now();
  let server: ReturnType<typeof spawn> | undefined;
  let status: Result["status"] = "PASS";
  let details = "";
  try {
    await scaffold(project, combo, manager, ["--compile"]);
    const packagePath = join(project, "package.json");
    const packageJson = JSON.parse(readFileSync(packagePath, "utf8"));
    packageJson.devDependencies["@mapache47/excli"] = `file:${packedCliTarball}`;
    writeFileSync(packagePath, `${JSON.stringify(packageJson, null, 2)}\n`);
    const cache = await cachedNodeModules(project, manager);
    installCachedNodeModules(project, cache);
    const port = await availablePort();
    const env: NodeJS.ProcessEnv = { ...process.env, PORT: String(port) };
    delete env.DATABASE_URL;
    if (combo.orm === "prisma")
      await packageManagerCommand(manager, ["run", "db:generate"], project, env);
    if (combo.orm !== "none")
      await packageManagerCommand(manager, ["run", "db:push"], project, env);
    await packageManagerCommand(manager, ["run", "compile"], project, env);
    // Run outside the project so nothing is resolved from its node_modules.
    mkdirSync(standalone, { recursive: true });
    cpSync(join(project, "bin/server"), join(standalone, "server"));
    for (const file of [".env", "dev.db"])
      if (exists(join(project, file)))
        cpSync(join(project, file), join(standalone, file));
    let logs = "";
    server = spawn(join(standalone, "server"), [], {
      cwd: standalone,
      env,
      detached: process.platform !== "win32",
      stdio: ["ignore", "ignore", "pipe"],
    });
    server.stderr?.on("data", (chunk) => {
      logs += String(chunk);
    });
    const base = `http://127.0.0.1:${port}`;
    try {
      await awaitHttp(`${base}/health`, server);
    } catch (error) {
      throw new Error(`${(error as Error).message}\n${logs}`);
    }
    const created = await fetch(`${base}/users`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ name: "Compiled" }),
    });
    if (created.status !== 201)
      throw new Error(`POST /users returned ${created.status}\n${logs}`);
    const rows = (await (await fetch(`${base}/users`)).json()) as Array<{
      name: string;
    }>;
    if (!rows.some((row) => row.name === "Compiled"))
      throw new Error("POST result was not returned by a subsequent GET");
  } catch (error) {
    status = "FAIL";
    details = (error as Error).message.replaceAll("\n", " ");
  } finally {
    if (server) stopServer(server);
    rmSync(project, { recursive: true, force: true });
    rmSync(standalone, { recursive: true, force: true });
  }
  const seconds = Math.round((Date.now() - started) / 1000);
  results.push({ pm: manager, id: combo.id, status, details, seconds });
  console.log(`${status} ${manager}:${combo.id} (${seconds}s) ${details}`);
}

async function compileMatrix(options: RunOptions): Promise<void> {
  if (options.comboPrefix) return;
  const bun = detectBun();
  if (!canCompile(bun)) {
    console.log(
      `SKIP compile rows: need Bun >= 1.5, found ${bun || "no bun on PATH"}`,
    );
    return;
  }
  const rows = compileRows(options.fast).map((row) => ({
    ...row,
    pm: (options.pm as PackageManager | undefined) || row.pm,
  }));
  await pool(rows, 2, compileRun);
}

async function pool<T>(
  items: T[],
  concurrency: number,
  task: (item: T, index: number) => Promise<void>,
): Promise<void> {
  let cursor = 0;
  await Promise.all(
    Array.from({ length: Math.min(concurrency, items.length) }, async () => {
      while (true) {
        const index = cursor++;
        if (index >= items.length) return;
        await task(items[index]!, index);
      }
    }),
  );
}

export async function runE2e(
  combos: Combo[],
  options: RunOptions,
): Promise<Result[]> {
  mkdirSync(temporary, { recursive: true });
  mkdirSync(cacheRoot, { recursive: true });
  const start = Date.now();
  try {
    await setupDatabases(combos);
    const packDir = join(temporary, "pack");
    mkdirSync(packDir, { recursive: true });
    await run("npm", ["pack", "--pack-destination", packDir], cliDir);
    const tarball = join(
      packDir,
      readdirSync(packDir).find((file) => file.endsWith(".tgz"))!,
    );
    packedCliTarball = tarball;
    const staticStart = Date.now();
    await staticGeneratorMatrix(combos);
    const fastRuntime = combos.slice(0, Math.min(6, combos.length));
    const mongooseCjs = combos.find(
      (combo) => combo.orm === "mongoose" && combo.lang === "js" && combo.cjs,
    );
    const runtime = options.fast
      ? [
          ...fastRuntime,
          ...(mongooseCjs &&
          !fastRuntime.some((row) => row.id === mongooseCjs.id)
            ? [mongooseCjs]
            : []),
        ]
      : uniqueRuntime(combos);
    const runtimeKeys = new Set(runtime.map((combo) => combo.id));
    const staticOnly = (
      options.fast ? fastStaticSubset(combos) : combos
    ).filter((combo) => !runtimeKeys.has(combo.id));
    await pool(staticOnly, 4, async (combo, index) =>
      staticRun(combo, combo.pm, index, options.full),
    );
    const staticSeconds = Math.round((Date.now() - staticStart) / 1000);
    const runtimeStart = Date.now();
    await pool(runtime, 4, async (combo, index) =>
      dynamicRun(combo, combo.pm, index),
    );
    process.stdout.write("\n");
    await compileMatrix(options);
    const runtimeSeconds = Math.round((Date.now() - runtimeStart) / 1000);
    const failed = results.filter((row) => row.status === "FAIL").length;
    const totalSeconds = Math.round((Date.now() - start) / 1000);
    writeReport(results, {
      totalSeconds,
      staticSeconds,
      runtimeSeconds,
      mode: options.fast ? "fast" : options.full ? "full" : "default",
    });
    console.log(
      `E2E complete: ${results.length} records, ${failed} failures; static ${staticSeconds}s, dynamic ${runtimeSeconds}s, total ${totalSeconds}s.`,
    );
    return results;
  } finally {
    for (const name of ownedContainers)
      spawnSync(executable("docker"), ["rm", "-f", name], { stdio: "ignore" });
    rmSync(temporary, { recursive: true, force: true });
  }
}

function uniqueRuntime(combos: Combo[]): Combo[] {
  const seen = new Set<string>();
  return combos.filter((combo) => {
    const key = [combo.orm, combo.db, combo.arch, combo.lang, combo.cjs].join(
      ":",
    );
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

function writeReport(
  rows: Result[],
  timings: {
    totalSeconds: number;
    staticSeconds: number;
    runtimeSeconds: number;
    mode: string;
  },
): void {
  const passed = rows.filter((row) => row.status !== "FAIL").length;
  const body = rows
    .map(
      (row) =>
        `| ${row.pm} | ${row.id} | ${row.status} | ${row.seconds}s | ${row.details} |`,
    )
    .join("\n");
  writeFileSync(
    join(cliDir, "E2E-REPORT.md"),
    `# CLI e2e verification\n\n${passed}/${rows.length} rows passed static or dynamic verification. Mode: ${timings.mode}. Static phase: ${timings.staticSeconds}s; dynamic phase: ${timings.runtimeSeconds}s; total: ${timings.totalSeconds}s.\n\nThe generator matrix scaffolds each valid architecture, language/module, and ORM stack, generates every component type, validates imports and syntax, and typechecks TypeScript stacks from a shared dependency cache. The full runtime matrix installs packages, builds, starts servers, checks health and CRUD persistence across restart, and runs generated tests.\n\n| Package manager | Stack combo | Result | Seconds | Details |\n| --- | --- | --- | ---: | --- |\n${body}\n`,
  );
}
