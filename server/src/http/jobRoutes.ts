/**
 * FR65 job routes (component C4 surface for the C16 jobs). Kept apart from buildRoutes.
 */

import { JobError, JobService } from "../jobs/jobs";
import type { Job } from "../jobs/jobStore";
import { listProjects, readProjectsConfig } from "../jobs/projects";
import type { OllamaChatClient } from "../generations/manager";
import type { Route } from "./server";

export interface JobsOptions {
  /** Directory holding one <id>.json record per job. */
  jobsDir: string;
  /** Directory holding one git worktree per job, at <worktreesDir>/<job id>. */
  worktreesDir?: string;
}

function json(data: unknown, status = 200): Response {
  return new Response(JSON.stringify(data), { status, headers: { "Content-Type": "application/json" } });
}
const fail = (error: string, reason: string, status: number, extra: Record<string, unknown> = {}) =>
  json({ error, message: reason, reason, ...extra }, status);

export function buildJobRoutes(options: JobsOptions | undefined, projects: { configFile: string } | undefined, ollama: OllamaChatClient): Route[] {
  if (!options) return [];
  const service = new JobService(options.jobsDir, ollama, (name) => {
    if (!projects) return null;
    try {
      return readProjectsConfig(projects.configFile).projects.find((p) => p.name === name) ?? null;
    } catch {
      return null;
    }
  }, options.worktreesDir);
  const decide = (run: () => Job | null): Response => {
    try {
      const job = run();
      return job ? json(job) : notFound();
    } catch (error) {
      if (error instanceof JobError) return fail(error.code, error.reason, error.code === "wrong_state" ? 409 : 400);
      throw error;
    }
  };
  const notFound = () => fail("job_not_found", "There is no job with that id.", 404);
  return [
    {
      method: "POST",
      path: "/v1/jobs",
      handler: async (req) => {
        let raw: unknown;
        try {
          raw = await req.json();
        } catch {
          return fail("invalid_request", "The request body must be JSON with project and request.", 400);
        }
        const body = (typeof raw === "object" && raw !== null ? raw : {}) as { project?: unknown; request?: unknown };
        if (typeof body.request !== "string" || body.request.trim() === "") {
          return fail("invalid_request", "The request must not be empty.", 400);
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
        return json(service.create({ name: entry.name, language: entry.language }, body.request.trim()), 201);
      },
    },
    { method: "GET", path: "/v1/jobs", handler: () => json({ jobs: service.list() }) },
    {
      method: "GET",
      path: "/v1/jobs/{id}",
      handler: (_req, params) => {
        const job = service.get(params.id);
        return job ? json(job) : notFound();
      },
    },
    {
      method: "GET",
      path: "/v1/jobs/{id}/sign-off",
      handler: (_req, params) => {
        try {
          const view = service.signOff(params.id);
          return view ? json(view) : notFound();
        } catch (error) {
          if (error instanceof JobError) return fail(error.code, error.reason, 409);
          throw error;
        }
      },
    },
    {
      method: "POST",
      path: "/v1/jobs/{id}/answers",
      handler: async (req, params) => {
        let raw: unknown;
        try {
          raw = await req.json();
        } catch {
          raw = undefined;
        }
        const list = (raw as { answers?: unknown } | undefined)?.answers;
        try {
          const wellFormed = Array.isArray(list) && list.every((a) => typeof a === "object" && a !== null);
          // State is judged first so a wrong-state call is 409 whatever the body says.
          const job = service.answer(params.id, wellFormed ? (list as never) : [{ question: "bad" }]);
          return job ? json(job) : notFound();
        } catch (error) {
          if (error instanceof JobError) return fail(error.code, error.reason, error.code === "wrong_state" ? 409 : 400);
          throw error;
        }
      },
    },
    {
      method: "POST",
      path: "/v1/jobs/{id}/approve",
      handler: (_req, params) => decide(() => service.approve(params.id)),
    },
    {
      method: "POST",
      path: "/v1/jobs/{id}/sign-off/approve",
      handler: async (_req, params) => {
        try {
          const job = await service.approveSignOff(params.id);
          return job ? json({ ...job, branch: job.worktree?.branch ?? null }) : notFound();
        } catch (error) {
          if (error instanceof JobError) return fail(error.code, error.reason, 409);
          throw error;
        }
      },
    },
    {
      method: "POST",
      path: "/v1/jobs/{id}/send-back",
      handler: async (req, params) => {
        let raw: unknown;
        try {
          raw = await req.json();
        } catch {
          raw = undefined;
        }
        const note = typeof raw === "object" && raw !== null ? (raw as { note?: unknown }).note : undefined;
        try {
          const job = service.sendBack(params.id, note);
          return job ? json(job) : notFound();
        } catch (error) {
          if (error instanceof JobError) return fail(error.code, error.reason, error.code === "invalid_request" ? 400 : 409);
          throw error;
        }
      },
    },
    {
      method: "POST",
      path: "/v1/jobs/{id}/throw-away",
      handler: async (req, params) => {
        let raw: unknown;
        try {
          raw = await req.json();
        } catch {
          raw = undefined;
        }
        const confirm = typeof raw === "object" && raw !== null ? (raw as { confirm?: unknown }).confirm : undefined;
        try {
          const job = await service.throwAway(params.id, confirm);
          return job ? json(job) : notFound();
        } catch (error) {
          if (error instanceof JobError) return fail(error.code, error.reason, error.code === "wrong_state" ? 409 : 400);
          throw error;
        }
      },
    },
    {
      method: "POST",
      path: "/v1/jobs/{id}/reject",
      handler: async (req, params) => {
        let raw: unknown;
        try {
          raw = await req.json();
        } catch {
          raw = undefined;
        }
        const note = (typeof raw === "object" && raw !== null ? (raw as { note?: unknown }).note : undefined);
        return decide(() => service.reject(params.id, note));
      },
    },
  ];
}
