/**
 * Review bench variant: the step-definition review is shown only the NEW step files (and project files they import), so it
 * cannot see the existing library steps a feature also uses and sometimes fails good step definitions with "no step
 * definition exists". This variant appends the starter kit's own step-definition files (what the toy projects start with) to
 * the user message of every step_definition_review case. Scenario-review cases are left as they are.
 *
 *   bun run scripts/review-bench.ts --variant show-library-steps --out <dir> ...
 */
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import type { BenchCase } from "../review-bench-lib";

const KITS = join(import.meta.dir, "..", "..", "fixtures", "greeting-kits");

function libraryFiles(language: string): Array<{ path: string; content: string }> {
  const dir = join(KITS, language, "features", "steps");
  if (!existsSync(dir)) return [];
  const ext = language === "typescript" ? ".ts" : ".py";
  return readdirSync(dir)
    .filter((f) => f.endsWith(ext))
    .sort()
    .map((f) => ({ path: `features/steps/${f}`, content: readFileSync(join(dir, f), "utf8") }));
}

export function transform(request: any, benchCase: BenchCase): any {
  if (benchCase.call !== "step_definition_review") return request;
  const files = libraryFiles(benchCase.language);
  if (files.length === 0) return request;
  const extra =
    "The project's existing step definitions (already in the project, not part of this review; the feature may use these steps, and the new files must not define them again):\n" +
    files.map((f) => `--- ${f.path}\n${f.content}`).join("\n\n");
  const messages = request.messages.map((m: any) => (m.role === "user" ? { ...m, content: `${m.content}\n\n${extra}` } : m));
  return { ...request, messages };
}
