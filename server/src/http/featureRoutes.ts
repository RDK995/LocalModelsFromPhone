/**
 * FR100 feature routes: ask for a feature on a ready project and read it back. No model call here.
 */

import { FeatureStore, featureHoldingProject, projectHeldReason } from "../jobs/featureStore";
import { listProjects, readProjectsConfig } from "../jobs/projects";
import type { Route } from "./server";
import type { FeaturesListResponse } from "@shared/api";
import type { JobsOptions } from "./jobRoutes";
import { dirname, join } from "path";

function json(data: unknown, status = 200): Response {
  return new Response(JSON.stringify(data), { status, headers: { "Content-Type": "application/json" } });
}
const fail = (error: string, reason: string, status: number, extra: Record<string, unknown> = {}) =>
  json({ error, message: reason, reason, ...extra }, status);

export function buildFeatureRoutes(options: JobsOptions | undefined, projects: { configFile: string } | undefined): Route[] {
  if (!options) return [];
  const store = new FeatureStore(options.featuresDir ?? join(dirname(options.jobsDir), "features"));
  return [
    {
      method: "POST",
      path: "/v1/features",
      handler: async (req) => {
        let raw: unknown;
        try {
          raw = await req.json();
        } catch {
          return fail("invalid_request", "The request body must be JSON with project and description.", 400);
        }
        const body = (typeof raw === "object" && raw !== null ? raw : {}) as { project?: unknown; description?: unknown };
        if (typeof body.description !== "string" || body.description.trim() === "") {
          return fail("invalid_request", "The description must not be empty.", 400);
        }
        if (typeof body.project !== "string" || !projects) {
          return fail("unknown_project", "No project with that name is listed.", 404);
        }
        let entry;
        try {
          entry = readProjectsConfig(projects.configFile).projects.find((p) => p.name === body.project);
        } catch (error) {
          return fail("projects_config_invalid", error instanceof Error ? error.message : String(error), 500);
        }
        if (!entry) return fail("unknown_project", `No project named "${body.project}" is listed.`, 404);
        const [status] = listProjects([entry]);
        if (status.state !== "ready") {
          return fail("project_refused", status.message, 409, { reason: status.reason, message: status.message });
        }
        const holder = featureHoldingProject(store, entry.name);
        if (holder) return fail("project_held_by_feature", projectHeldReason(holder), 409, { feature_id: holder.id });
        return json(store.create({ name: entry.name, language: entry.language }, body.description), 201);
      },
    },
    {
      method: "GET",
      path: "/v1/features",
      handler: (req) => {
        const project = new URL(req.url).searchParams.get("project");
        const features = store.list().filter((f) => project === null || f.project === project);
        return json({ features } satisfies FeaturesListResponse);
      },
    },
    {
      method: "GET",
      path: "/v1/features/{id}",
      handler: (_req, params) => {
        const feature = store.get(params.id);
        return feature ? json(feature) : fail("feature_not_found", "There is no feature with that id.", 404);
      },
    },
  ];
}
