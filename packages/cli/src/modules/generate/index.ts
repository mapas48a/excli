import { applyGenerationPlan } from "./apply.js";
import type { Detection } from "../detect/index.js";
import { planGeneration } from "./plan.js";
import type { GenerateOptions, GenerateResult } from "./types.js";

export type {
  GenerateOptions,
  GenerateResult,
  GenerationPlan,
} from "./types.js";
export { componentPath } from "./paths.js";
export { planGeneration } from "./plan.js";

export async function generateComponent(
  type: string,
  name: string,
  d: Detection,
  options: GenerateOptions,
): Promise<GenerateResult> {
  const plan = await planGeneration(type, name, d, options);
  return { files: applyGenerationPlan(plan, options, d), hints: plan.hints };
}
