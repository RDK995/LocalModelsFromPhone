// FR243 (3): the server's known fixes for an off-limits block, as ONE ordered list of named repairs. Each wraps code the server
// already has (FR162/FR240 tsconfig merges, FR241's server files commit, FR223's fixed rules, FR239 (2)'s matcher message drop);
// a later repair is added by appending to KNOWN_REPAIRS. A repair only changes files; the job runner commits what it names,
// keeps the locked red test's stored content in step, runs the same check again and records one off_limits_repair event.

import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import type { BlockDecision } from "./offLimits";
import { setTsconfigDom, setTsconfigForReact, typecheckAsksForDom } from "./reactTsconfig";
import { dropMatcherMessages } from "./redRules";

export interface RepairContext {
  worktree: string;
  /** The blocked check run's output. */
  output: string;
  /** The task's locked red test (project-relative), when it has one. */
  lockedRedTest?: string;
  /** Files the server wrote for this task (set-up, preload, kit, FR241 files). */
  serverFiles: readonly string[];
  /** Project-relative paths with uncommitted changes in the worktree. */
  changedFiles: readonly string[];
  /** The task's files (empty for the job's final checks). */
  taskFiles: readonly string[];
  /** FR242 (4): a screen kit project has its tsconfig set up already. */
  screenKit: boolean;
}

export type RepairRun =
  | { outcome: "unchanged" }
  | {
      outcome: "changed";
      /** Files to commit the way the server commits its own changes. */
      commit?: string[];
      /** The locked red test's new content, when the repair rewrote it. */
      lockedTestContent?: string;
    };

export interface KnownRepair {
  name: string;
  applies(file: string, decision: BlockDecision, ctx: RepairContext): boolean;
  run(file: string, decision: BlockDecision, ctx: RepairContext): Promise<RepairRun>;
}

const textsFor = (file: string, decision: BlockDecision): string => decision.pointers.filter((p) => p.file === file).map((p) => p.text).join("\n");
const typeErrorIn = (file: string, decision: BlockDecision): boolean => decision.pointers.some((p) => p.file === file && p.kind === "type");

export const KNOWN_REPAIRS: readonly KnownRepair[] = [
  {
    // FR162 (2) / FR240: the React settings merge (jsx "react-jsx", "DOM" in lib) for a tsconfig.json error in a React task.
    name: "react-tsconfig-settings",
    applies: (file, decision, ctx) =>
      file === "tsconfig.json" && !ctx.screenKit && (ctx.taskFiles.some((f) => f.endsWith(".tsx")) || /\bjsx\b/i.test(textsFor(file, decision))),
    run: async (_file, _decision, ctx) => (setTsconfigForReact(ctx.worktree).kind === "set" ? { outcome: "changed", commit: ["tsconfig.json"] } : { outcome: "unchanged" }),
  },
  {
    // FR240 (1), (2): the DOM lib path, when the blocked run asks for the browser types.
    name: "tsconfig-dom-lib",
    applies: (file, _decision, ctx) => !ctx.screenKit && typecheckAsksForDom(ctx.output) && (file === "tsconfig.json" || file === ctx.lockedRedTest || ctx.serverFiles.includes(file)),
    run: async (_file, _decision, ctx) => (setTsconfigDom(ctx.worktree).kind === "set" ? { outcome: "changed", commit: ["tsconfig.json"] } : { outcome: "unchanged" }),
  },
  {
    // FR241: a file the server wrote itself that is still uncommitted is committed the way the server commits its own files.
    name: "server-files-commit",
    applies: (file, _decision, ctx) => ctx.serverFiles.includes(file) && ctx.changedFiles.includes(file),
    run: async (file) => ({ outcome: "changed", commit: [file] }),
  },
  {
    // FR223: the four fixed dispute rules prove a locked test can never pass; none of them yields a deterministic test fix
    // (each sends the test back to red through FR223's dispute, left as today), so this entry never applies.
    name: "fr223-fixed-rules",
    applies: () => false,
    run: async () => ({ outcome: "unchanged" }),
  },
  {
    // FR239 (2) / M63zzzzzw: the extra string message argument of a one-argument matcher in the locked red test is dropped.
    name: "matcher-message-dropped",
    applies: (file, decision, ctx) => {
      if (ctx.lockedRedTest === undefined || file !== ctx.lockedRedTest || !typeErrorIn(file, decision)) return false;
      const path = join(ctx.worktree, file);
      return existsSync(path) && dropMatcherMessages(readFileSync(path, "utf-8")).changes.length > 0;
    },
    run: async (file, _decision, ctx) => {
      const path = join(ctx.worktree, file);
      const dropped = dropMatcherMessages(readFileSync(path, "utf-8"));
      if (dropped.changes.length === 0) return { outcome: "unchanged" };
      writeFileSync(path, dropped.source);
      return { outcome: "changed", lockedTestContent: dropped.source };
    },
  },
];
