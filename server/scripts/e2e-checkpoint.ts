/**
 * Checkpoint lookup for the end-to-end loop (FR198). A checkpoint is a moved-aside snapshot folder
 * (<home>/moved-aside/<stamp>-<project>/) that test-server.ts move-aside wrote, plus the run's evidence folder.
 * resolveCheckpoint maps a run id to exactly one snapshot folder. It never uses timestamps or folder names.
 */
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

export type RunJson = { run_id: string; feature_ids: string[]; job_ids: string[]; moved_at: string };

export type CheckpointResolution =
  | { status: "found"; folder: string; by: "run_json" | "feature_id"; runJson?: RunJson }
  | { status: "none"; reason: string };

/** The direct subfolders of <home>/moved-aside/, sorted by name; none when the folder does not exist. */
function snapshotFolders(home: string): string[] {
  const root = join(home, "moved-aside");
  if (!existsSync(root)) return [];
  return readdirSync(root, { withFileTypes: true })
    .filter((e) => e.isDirectory())
    .map((e) => e.name)
    .sort()
    .map((name) => join(root, name));
}

/** The parsed run.json in `folder` when it is readable JSON with a string run_id; undefined otherwise. */
function readRunJson(folder: string): RunJson | undefined {
  const path = join(folder, "run.json");
  if (!existsSync(path)) return undefined;
  try {
    const parsed = JSON.parse(readFileSync(path, "utf8"));
    if (parsed && typeof parsed === "object" && typeof parsed.run_id === "string") return parsed;
  } catch {
    // unreadable or unparseable: not a match
  }
  return undefined;
}

/** The top-level string id of the evidence run's feature.json; undefined when missing, unreadable or without an id. */
function evidenceFeatureId(evidenceRoot: string, runId: string): string | undefined {
  const path = join(evidenceRoot, runId, "feature.json");
  if (!existsSync(path)) return undefined;
  try {
    const parsed = JSON.parse(readFileSync(path, "utf8"));
    if (parsed && typeof parsed === "object" && typeof parsed.id === "string" && parsed.id !== "") return parsed.id;
  } catch {
    // unreadable or unparseable: no id
  }
  return undefined;
}

/**
 * Maps a run id to exactly one snapshot folder. (1) A snapshot whose run.json names the run is the match; more than one is
 * ambiguous. (2) With none of those, the evidence run's feature id must match exactly one snapshot that has no run.json
 * and holds features/<id>.json.
 */
export function resolveCheckpoint(opts: { runId: string; home: string; evidenceRoot: string }): CheckpointResolution {
  const { runId, home, evidenceRoot } = opts;
  if (!runId || runId.includes("/") || runId.includes("\\") || runId.includes("..")) {
    return { status: "none", reason: `run id ${JSON.stringify(runId)} is not a usable run id` };
  }
  const snapshots = snapshotFolders(home);

  const byRunJson: Array<{ folder: string; runJson: RunJson }> = [];
  for (const folder of snapshots) {
    const runJson = readRunJson(folder);
    if (runJson && runJson.run_id === runId) byRunJson.push({ folder, runJson });
  }
  if (byRunJson.length === 1) return { status: "found", folder: byRunJson[0].folder, by: "run_json", runJson: byRunJson[0].runJson };
  if (byRunJson.length > 1) {
    return { status: "none", reason: `${byRunJson.length} snapshots name run ${runId} in run.json, so the match is ambiguous` };
  }

  const featureId = evidenceFeatureId(evidenceRoot, runId);
  if (featureId === undefined) {
    return { status: "none", reason: `no snapshot names run ${runId} and its evidence feature.json has no readable id` };
  }
  if (featureId.includes("/") || featureId.includes("\\") || featureId.includes("..")) {
    return { status: "none", reason: `the evidence feature id ${JSON.stringify(featureId)} is not a usable file name` };
  }
  const byFeature = snapshots.filter((folder) => !existsSync(join(folder, "run.json")) && existsSync(join(folder, "features", `${featureId}.json`)));
  if (byFeature.length === 1) return { status: "found", folder: byFeature[0], by: "feature_id" };
  return {
    status: "none",
    reason: `${byFeature.length} snapshots without run.json hold feature ${featureId}, so no single checkpoint matches run ${runId}`,
  };
}
