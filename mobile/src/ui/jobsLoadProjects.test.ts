/**
 * M51zzzd (FR89, FR90): the Jobs screen sets the token before it asks the Mac
 * for the project list. Fake client refuses the list (as the Mac's 401 does)
 * unless the token was set first.
 */

import { describe, it, expect } from "bun:test";
import type { JobView, Project } from "@shared/api";
import { UnauthorizedError } from "@/api/client";
import { NEW_JOB_NO_PROJECT_MESSAGE, loadProjectsWithToken, readyProjectChoices, submitNewJob } from "./jobsScreen";
import { ALL_PROJECTS, newJobTarget, projectFilterChoices } from "./jobsProjectFilter";
import { filterFromJobsParam } from "./projectJobsRoute";

const ready = (name: string): Project => ({ name, folder: `/work/${name}`, language: "typescript", state: "ready" });
const PROJECTS = [ready("m51-ts"), ready("m51-py"), ready("m52-ts")];

function makeFake() {
  const calls: string[] = [];
  const fake = {
    token: null as string | null,
    calls,
    setToken(t: string) {
      fake.token = t;
      calls.push("setToken:" + t);
    },
    async listProjects(): Promise<Project[]> {
      calls.push("listProjects");
      if (fake.token === null) throw new UnauthorizedError();
      return PROJECTS;
    },
  };
  return fake;
}

const slowToken = (value: string | null) => () =>
  new Promise<string | null>((res) => setTimeout(() => res(value), 5));

describe("M51zzzd-AC1: project list loads after the token is set", () => {
  it("M51zzzd-AC1: sets the token (async read) before asking for the list, and returns the projects", async () => {
    const fake = makeFake();
    const r = await loadProjectsWithToken(fake, slowToken("t"));
    expect(r).toEqual({ ok: true, projects: PROJECTS });
    expect(fake.calls).toEqual(["setToken:t", "listProjects"]);
  });

  it("M51zzzd-AC1: with no token the refusal is reported, not swallowed into an empty list", async () => {
    const fake = makeFake();
    const r = await loadProjectsWithToken(fake, slowToken(null));
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.message.length).toBeGreaterThan(0);
  });

  it("M51zzzd-AC1: the old order (list asked before the awaited token) is refused", async () => {
    const fake = makeFake();
    const tokenRead = slowToken("t")().then((t) => fake.setToken(t as string));
    await expect(fake.listProjects()).rejects.toBeInstanceOf(UnauthorizedError);
    await tokenRead;
  });
});

describe("M51zzzd-AC2: with the list so loaded, both ways in work", () => {
  const fakeJobClient = {
    calls: 0,
    async createJob(project: string, request: string): Promise<JobView> {
      fakeJobClient.calls++;
      return { id: "j1", project, request } as unknown as JobView;
    },
  };

  it("M51zzzd-AC2: project tap gives All + every project, and the tapped project preselected so Create is not refused", async () => {
    const r = await loadProjectsWithToken(makeFake(), slowToken("t"));
    if (!r.ok) throw new Error("load failed");
    const list = r.projects;
    expect(projectFilterChoices(list).map((c) => c.label)).toEqual(["All", "m51-ts", "m51-py", "m52-ts"]);
    expect(filterFromJobsParam("m52-ts")).toBe("m52-ts");
    const target = newJobTarget(filterFromJobsParam("m52-ts"), list, readyProjectChoices(list));
    expect(target).toEqual({ kind: "form", project: "m52-ts" });
    const chosen = target.kind === "form" ? target.project : null;
    const res = await submitNewJob(fakeJobClient, chosen, "make it shout");
    expect(res.ok).toBe(true);
    if (!res.ok) expect(res.message).not.toBe(NEW_JOB_NO_PROJECT_MESSAGE);
  });

  it("M51zzzd-AC2: the menu way in starts on All and offers every ready project", async () => {
    const r = await loadProjectsWithToken(makeFake(), slowToken("t"));
    if (!r.ok) throw new Error("load failed");
    expect(filterFromJobsParam(undefined)).toBe(ALL_PROJECTS);
    expect(readyProjectChoices(r.projects)).toEqual(["m51-ts", "m51-py", "m52-ts"]);
  });
});
