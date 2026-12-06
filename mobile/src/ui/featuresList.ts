/**
 * Pure logic of the Jobs screen's features (FR100, FR108): the filtered list,
 * the rows, and the New feature request. Same filter and New job rule as jobs.
 */

import type { FeatureView, Project } from "@shared/api";
import type { APIClient } from "@/api/client";
import { featureStateLabel } from "@/ui/featureScreen";
import type { NewJobTarget, ProjectFilter } from "@/ui/jobsProjectFilter";
import { attempt, type Result } from "@/ui/jobsScreen";

export const NEW_FEATURE_NO_PROJECT_MESSAGE = "Pick a project first.";
export const NEW_FEATURE_NO_DESCRIPTION_MESSAGE = "Write the feature you want, then try again.";

/** null -> every feature unchanged, same order. A project name -> only its features, and only when it is in `projects`. */
export function filterFeaturesByProject(features: FeatureView[], filter: ProjectFilter, projects: Project[]): FeatureView[] {
  if (filter === null) return features.slice();
  if (!projects.some((p) => p.name === filter)) return [];
  return features.filter((f) => f.project === filter);
}

export interface FeatureRow {
  id: string;
  project: string;
  title: string;
  stateLabel: string;
}

export function toFeatureRows(features: FeatureView[]): FeatureRow[] {
  return features.map((f) => ({
    id: f.id,
    project: f.project,
    title: f.title !== "" ? f.title : f.description,
    stateLabel: featureStateLabel(f),
  }));
}

/** New feature shows exactly when New job's form shows, for the same project. */
export function newFeatureTarget(target: NewJobTarget): { kind: "form"; project: string } | { kind: "none" } {
  return target.kind === "form" ? { kind: "form", project: target.project } : { kind: "none" };
}

export async function submitNewFeature(
  client: Pick<APIClient, "createFeature">,
  project: string | null,
  description: string
): Promise<Result<{ feature: FeatureView }>> {
  if (project === null) return { ok: false, message: NEW_FEATURE_NO_PROJECT_MESSAGE };
  const text = description.trim();
  if (text === "") return { ok: false, message: NEW_FEATURE_NO_DESCRIPTION_MESSAGE };
  return attempt(() => client.createFeature(project, text), (feature) => ({ ok: true as const, feature }));
}
