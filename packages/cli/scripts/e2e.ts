import { buildMatrix, validateMatrix } from "./e2e/matrix.js";
import { runE2e } from "./e2e/run.js";

const args = process.argv.slice(2);
const full = args.includes("--full");
const fast = args.includes("--fast");
const comboIndex = args.indexOf("--combo");
const pmIndex = args.indexOf("--pm");
const comboPrefix = comboIndex >= 0 ? args[comboIndex + 1] : undefined;
const packageManager = pmIndex >= 0 ? args[pmIndex + 1] : undefined;

if (full && fast) throw new Error("Choose either --full or --fast.");
if (!full && !fast && comboPrefix)
  throw new Error("--combo requires --full or --fast.");

let combos = buildMatrix();
if (comboPrefix)
  combos = combos.filter(
    (combo) => combo.id === comboPrefix || combo.id.startsWith(comboPrefix),
  );
if (packageManager) {
  if (!["npm", "pnpm", "bun"].includes(packageManager))
    throw new Error(`Unsupported package manager: ${packageManager}`);
  combos = combos.map((combo) => ({
    ...combo,
    pm: packageManager as "npm" | "pnpm" | "bun",
  }));
}
if (!combos.length) throw new Error(`No e2e combos matched: ${comboPrefix}`);
if (full && !comboPrefix && !packageManager) validateMatrix(combos);

const results = await runE2e(combos, {
  full,
  fast,
  comboPrefix,
  pm: packageManager,
});
if (results.some((result) => result.status === "FAIL")) process.exitCode = 1;
