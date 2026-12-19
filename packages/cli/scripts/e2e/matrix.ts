export type PackageManager = "npm" | "pnpm" | "bun";

export type Combo = {
  id: string;
  arch: "mvc" | "mvvm" | "sdd" | "layered";
  lang: "ts" | "js";
  orm: "none" | "prisma" | "drizzle" | "typeorm" | "mongoose";
  db: "" | "sqlite" | "postgres" | "mysql" | "mongodb";
  validation: "none" | "zod" | "valibot" | "joi" | "class-validator";
  cjs: boolean;
  pm: PackageManager;
};

const managers: PackageManager[] = ["npm", "pnpm", "bun"];
const validations: Combo["validation"][] = [
  "none",
  "zod",
  "valibot",
  "joi",
  "class-validator",
];
const arches: Combo["arch"][] = ["mvc", "mvvm", "sdd", "layered"];
const orms: Combo["orm"][] = [
  "none",
  "prisma",
  "drizzle",
  "typeorm",
  "mongoose",
];

export function buildMatrix(): Combo[] {
  const combos: Combo[] = [];
  for (const [archIndex, arch] of arches.entries()) {
    for (const orm of orms) {
      const databases: Combo["db"][] =
        orm === "none"
          ? [""]
          : orm === "prisma"
            ? ["sqlite", "postgres", "mysql", "mongodb"]
            : orm === "mongoose"
              ? ["mongodb"]
              : ["sqlite", "postgres", "mysql"];
      const modes = orm === "typeorm" ? ["ts"] : ["ts", "js-esm", "js-cjs"];
      const group: Combo[] = [];
      for (const db of databases) {
        for (const mode of modes) {
          const lang = mode === "ts" ? "ts" : "js";
          const allowed =
            lang === "ts"
              ? validations
              : validations.filter((value) => value !== "class-validator");
          const index = group.length;
          group.push({
            id: `${arch}-${mode}-${orm}-${db || "memory"}`,
            arch,
            lang,
            orm,
            db,
            validation: allowed[index % allowed.length]!,
            cjs: mode === "js-cjs",
            pm: managers[(index + archIndex) % managers.length]!,
          });
        }
      }
      for (const validation of validations) {
        if (group.some((row) => row.validation === validation)) continue;
        const source = group.find((row) => row.lang === "ts")!;
        const index = group.length;
        group.push({
          ...source,
          id: `${source.id}-${validation}`,
          validation,
          pm: managers[(index + archIndex) % managers.length]!,
        });
      }
      combos.push(...group);
    }
  }
  return combos;
}

export function validateMatrix(combos: Combo[]): void {
  for (const arch of arches) {
    for (const orm of orms) {
      const group = combos.filter(
        (row) => row.arch === arch && row.orm === orm,
      );
      for (const validation of validations) {
        if (!group.some((row) => row.validation === validation)) {
          throw new Error(
            `Full e2e matrix omits ${validation} for ${arch}/${orm}`,
          );
        }
      }
      for (const manager of managers) {
        if (!group.some((row) => row.pm === manager)) {
          throw new Error(
            `Full e2e matrix omits ${manager} for ${arch}/${orm}`,
          );
        }
      }
    }
  }
}

export function uniqueRuntimeCombos(combos: Combo[]): Combo[] {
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

export function compileRows(fast: boolean): Combo[] {
  const row = (
    id: string,
    stack: Pick<Combo, "arch" | "lang" | "orm" | "db" | "cjs">,
  ): Combo => ({ ...stack, id, validation: "zod", pm: "npm" });
  const rows = [
    row("compile-mvc-ts-none", {
      arch: "mvc",
      lang: "ts",
      orm: "none",
      db: "",
      cjs: false,
    }),
    row("compile-layered-ts-drizzle", {
      arch: "layered",
      lang: "ts",
      orm: "drizzle",
      db: "sqlite",
      cjs: false,
    }),
    row("compile-mvc-js-cjs-none", {
      arch: "mvc",
      lang: "js",
      orm: "none",
      db: "",
      cjs: true,
    }),
    row("compile-mvc-ts-prisma", {
      arch: "mvc",
      lang: "ts",
      orm: "prisma",
      db: "sqlite",
      cjs: false,
    }),
  ];
  return fast ? rows.slice(0, 2) : rows;
}
