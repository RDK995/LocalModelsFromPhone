/**
 * FR100 feature routes: ask for a feature on a ready project and read it back. FR101: with a feature model, the questions
 * are asked one at a time, answered over HTTP, and cut short with "enough".
 */

import { FeatureStore, featureHoldingProject, projectHeldReason, type Feature } from "../jobs/featureStore";
import { MAX_FEATURE_QUESTIONS, runFeatureQuestion, type FeatureModelChat, type FeatureQuestionDeps } from "../jobs/featureQuestions";
import { runFeaturePlan } from "../jobs/featurePlan";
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

export function buildFeatureRoutes(options: JobsOptions | undefined, projects: { configFile: string } | undefined, featureModel?: FeatureModelChat): Route[] {
  if (!options) return [];
  const store = new FeatureStore(options.featuresDir ?? join(dirname(options.jobsDir), "features"));
  const deps = (featureModel: FeatureModelChat): FeatureQuestionDeps => ({
    store,
    chat: featureModel,
    jobsDir: options.jobsDir,
    projectFolder: (name) => {
      if (!projects) return null;
      try {
        return readProjectsConfig(projects.configFile).projects.find((p) => p.name === name)?.folder ?? null;
      } catch {
        return null;
      }
    },
    onPlanning: (id) => startPlan(id),
  });
  /** FR103: with planning on and a feature model, the planning call starts in the background. */
  const startPlan = (id: string): void => {
    if (!featureModel || !options.featurePlanning) return;
    void runFeaturePlan(deps(featureModel), id).catch(() => {});
  };
  /** FR101: the next question starts in the background; nothing happens without a feature model. */
  const askNext = (id: string): void => {
    if (!featureModel) return;
    void runFeatureQuestion(deps(featureModel), id).catch(() => {});
  };
  const waitingQuestion = (f: Feature) => (f.state === "waiting_for_you" ? (f.questions ?? []).filter((q) => q.answer === undefined).pop() : undefined);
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
        const created = store.create({ name: entry.name, language: entry.language }, body.description);
        askNext(created.id);
        return json(created, 201);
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
    {
      method: "POST",
      path: "/v1/features/{id}/answers",
      handler: async (req, params) => {
        const feature = store.get(params.id);
        if (!feature) return fail("feature_not_found", "There is no feature with that id.", 404);
        let raw: unknown;
        try {
          raw = await req.json();
        } catch {
          return fail("invalid_request", "The request body must be JSON with an answer.", 400);
        }
        const answer = (typeof raw === "object" && raw !== null ? (raw as { answer?: unknown }).answer : undefined);
        if (typeof answer !== "string" || answer.trim() === "") return fail("invalid_request", "The answer must not be empty.", 400);
        const waiting = waitingQuestion(feature);
        if (!waiting) return fail("no_question_waiting", "No question is waiting for an answer from you.", 409);
        const questions = (feature.questions ?? []).map((q) => (q === waiting ? { ...q, answer: answer.trim() } : q));
        const answered = questions.filter((q) => q.answer !== undefined).length;
        if (answered >= MAX_FEATURE_QUESTIONS) {
          const planning = store.update(feature.id, { questions, state: "planning" });
          startPlan(feature.id);
          return json(planning);
        }
        const updated = store.update(feature.id, { questions, state: "asking" });
        askNext(feature.id);
        return json(updated);
      },
    },
    {
      method: "POST",
      path: "/v1/features/{id}/enough",
      handler: (_req, params) => {
        const feature = store.get(params.id);
        if (!feature) return fail("feature_not_found", "There is no feature with that id.", 404);
        if (feature.state !== "waiting_for_you" && feature.state !== "asking") {
          return fail("not_asking", "The feature is not being asked questions, so there is nothing to cut short.", 409);
        }
        const planning = store.update(feature.id, { state: "planning" });
        startPlan(feature.id);
        return json(planning);
      },
    },
  ];
}
