/**
 * FR63 project routes (component C4 surface for the C16 projects registry).
 * Kept apart from buildRoutes, which is pinned to the chat routes.
 */

import type { ProjectsResponse } from "@shared/api";
import { listProjects, readProjectsConfig } from "../jobs/projects";
import type { Route } from "./server";

export interface ProjectsOptions {
  /** Path of the projects config file; re-read on every request. */
  configFile: string;
}

function json(data: unknown, status = 200): Response {
  return new Response(JSON.stringify(data), { status, headers: { "Content-Type": "application/json" } });
}

export function buildProjectRoutes(options?: ProjectsOptions): Route[] {
  return [
    {
      method: "GET",
      path: "/v1/projects",
      handler: () => {
        if (!options) return json({ projects: [] } satisfies ProjectsResponse);
        try {
          const config = readProjectsConfig(options.configFile);
          return json({ projects: listProjects(config.projects) } satisfies ProjectsResponse);
        } catch (error) {
          return json(
            {
              error: "projects_config_invalid",
              message: error instanceof Error ? error.message : String(error),
            },
            500
          );
        }
      },
    },
  ];
}
