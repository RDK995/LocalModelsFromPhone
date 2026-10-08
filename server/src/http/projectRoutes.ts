/**
 * FR63 project routes (component C4 surface for the C16 projects registry).
 * Kept apart from buildRoutes, which is pinned to the chat routes.
 */

import type { CreateProjectResponse, ProjectsResponse } from "@shared/api";
import { createProject, CreateProjectError } from "../jobs/createProject";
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
    {
      method: "POST",
      path: "/v1/projects",
      handler: async (req) => {
        if (!options) {
          return json({ error: "projects_not_configured", message: "No projects file is configured." }, 503);
        }
        let raw: unknown;
        try {
          raw = await req.json();
        } catch {
          return json({ error: "invalid_name", message: "The request body must be JSON with name and language." }, 400);
        }
        const body = (typeof raw === "object" && raw !== null ? raw : {}) as { name?: unknown; language?: unknown };
        try {
          const project = await createProject(options.configFile, { name: body.name, language: body.language });
          return json({ project } satisfies CreateProjectResponse, 201);
        } catch (error) {
          if (error instanceof CreateProjectError) {
            const status = { invalid_name: 400, unsupported_language: 400, name_taken: 409, folder_exists: 409, create_failed: 500 }[error.code];
            return json({ error: error.code, message: error.message }, status);
          }
          return json({ error: "create_failed", message: error instanceof Error ? error.message : String(error) }, 500);
        }
      },
    },
  ];
}
