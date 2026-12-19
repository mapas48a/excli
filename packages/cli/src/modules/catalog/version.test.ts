import { expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { versions } from "./versions.js";

test("AC-catalog-05: the scaffolded excli version matches the published package version", () => {
  const pkg = JSON.parse(readFileSync(join(import.meta.dir, "../../../package.json"), "utf8"));
  expect(versions.excli).toBe(pkg.version);
  expect(pkg.version).toBe("0.2.0");
});
