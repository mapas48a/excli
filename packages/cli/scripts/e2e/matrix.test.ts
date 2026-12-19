import { expect, test } from "bun:test";
import {
  buildMatrix,
  compileRows,
  uniqueRuntimeCombos,
  validateMatrix,
} from "./matrix.js";

test("the exhaustive matrix covers architectures, modes, ORMs, validations, and package managers", () => {
  const matrix = buildMatrix();
  validateMatrix(matrix);
  for (const arch of ["mvc", "mvvm", "sdd", "layered"]) {
    for (const orm of ["none", "prisma", "drizzle", "typeorm", "mongoose"]) {
      const group = matrix.filter(
        (combo) => combo.arch === arch && combo.orm === orm,
      );
      const databases =
        orm === "none"
          ? [""]
          : orm === "prisma"
            ? ["sqlite", "postgres", "mysql", "mongodb"]
            : orm === "mongoose"
              ? ["mongodb"]
              : ["sqlite", "postgres", "mysql"];
      const modes =
        orm === "typeorm"
          ? [["ts", false]]
          : [
              ["ts", false],
              ["js", false],
              ["js", true],
            ];
      for (const db of databases) {
        for (const [lang, cjs] of modes) {
          expect(
            group.some(
              (combo) =>
                combo.db === db && combo.lang === lang && combo.cjs === cjs,
            ),
          ).toBe(true);
        }
      }
      for (const validation of [
        "none",
        "zod",
        "valibot",
        "joi",
        "class-validator",
      ]) {
        expect(group.some((combo) => combo.validation === validation)).toBe(
          true,
        );
      }
      for (const pm of ["npm", "pnpm", "bun"]) {
        expect(group.some((combo) => combo.pm === pm)).toBe(true);
      }
    }
  }
  expect(uniqueRuntimeCombos(matrix).length).toBeLessThan(matrix.length);
  expect(matrix.length).toBeGreaterThan(100);
});

test("compile rows cover the listed stacks and at most two in fast", () => {
  const full = compileRows(false);
  expect(full.map((row) => row.id)).toEqual([
    "compile-mvc-ts-none",
    "compile-layered-ts-drizzle",
    "compile-mvc-js-cjs-none",
    "compile-mvc-ts-prisma",
  ]);
  expect(compileRows(true).map((row) => row.id)).toEqual(
    full.slice(0, 2).map((row) => row.id),
  );
});
