/**
 * M48-T2: the Projects screen's pure logic (FR63, FR64) and the structure of
 * the files that wire the screen in (screens are .tsx, not bun-importable).
 */

import { describe, it, expect } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { headerMenuItems } from "@/ui/headerMenu";
import type { Project } from "@shared/api";
import { ServerError, UnreachableError } from "@/api/client";
import {
  PROJECT_FOLDER_EXISTS_MESSAGE,
  PROJECT_INVALID_NAME_MESSAGE,
  PROJECT_NAME_TAKEN_MESSAGE,
  PROJECTS_CONFIG_INVALID_MESSAGE,
  UNREACHABLE_MESSAGE,
} from "@/api/errorMessages";
import { projectRefusalMessage } from "@/api/projectMessages";
import {
  LANGUAGE_CHOICES,
  loadProjects,
  showProjectsEntry,
  submitNewProject,
  toProjectRows,
  validateProjectName,
} from "./projectsScreen";

const ready = (name: string, language = "typescript"): Project => ({
  name,
  folder: `/p/${name}`,
  language,
  state: "ready",
});

describe("showProjectsEntry", () => {
  it("is true only in coding", () => {
    expect(showProjectsEntry("coding")).toBe(true);
    expect(showProjectsEntry("chat")).toBe(false);
  });
});

describe("toProjectRows", () => {
  it("gives ready and each refusal sentence, in order, with language labels", () => {
    const projects: Project[] = [
      ready("a", "typescript"),
      ready("b", "python"),
      { name: "c", folder: "/c", language: "ruby", state: "refused", reason: "unsupported_language", message: "x" },
      { name: "d", folder: "/d", language: "python", state: "refused", reason: "folder_missing", message: "x" },
      { name: "e", folder: "/e", language: "typescript", state: "refused", reason: "not_git_repository", message: "x" },
    ];
    expect(toProjectRows(projects)).toEqual([
      { name: "a", languageLabel: "TypeScript", status: "ready" },
      { name: "b", languageLabel: "Python", status: "ready" },
      { name: "c", languageLabel: "ruby", status: projectRefusalMessage("unsupported_language") },
      { name: "d", languageLabel: "Python", status: projectRefusalMessage("folder_missing") },
      { name: "e", languageLabel: "TypeScript", status: projectRefusalMessage("not_git_repository") },
    ]);
    expect(projectRefusalMessage("folder_missing")).toBe("Not ready: its folder isn't on the Mac");
  });
});

describe("validateProjectName", () => {
  it("accepts letters, digits and dashes up to 64", () => {
    expect(validateProjectName("my-app-2")).toBeNull();
    expect(validateProjectName("A")).toBeNull();
    expect(validateProjectName("a".repeat(64))).toBeNull();
  });
  it("rejects everything else with the invalid-name sentence", () => {
    for (const bad of ["", "my app", "my_app", "app!", "a".repeat(65), " ab"]) {
      expect(validateProjectName(bad)).toBe(PROJECT_INVALID_NAME_MESSAGE);
    }
  });
});

describe("LANGUAGE_CHOICES", () => {
  it("offers TypeScript and Python", () => {
    expect(LANGUAGE_CHOICES).toEqual([
      { value: "typescript", label: "TypeScript" },
      { value: "python", label: "Python" },
    ]);
  });
});

describe("loadProjects", () => {
  it("returns rows on success", async () => {
    const r = await loadProjects({ listProjects: async () => [ready("a")] });
    expect(r).toEqual({ ok: true, rows: [{ name: "a", languageLabel: "TypeScript", status: "ready" }] });
  });
  it("returns the plain sentence on a server error", async () => {
    const r = await loadProjects({
      listProjects: async () => {
        throw new ServerError("projects_config_invalid");
      },
    });
    expect(r).toEqual({ ok: false, message: PROJECTS_CONFIG_INVALID_MESSAGE });
  });
  it("returns the unreachable message when the Mac cannot be reached", async () => {
    const r = await loadProjects({
      listProjects: async () => {
        throw new UnreachableError();
      },
    });
    expect(r).toEqual({ ok: false, message: UNREACHABLE_MESSAGE });
  });
});

describe("submitNewProject", () => {
  it("never calls the client for an invalid name", async () => {
    let calls = 0;
    const client = {
      createProject: async () => {
        calls++;
        return ready("x") as Extract<Project, { state: "ready" }>;
      },
    };
    const r = await submitNewProject(client, "my app", "python");
    expect(r).toEqual({ ok: false, message: PROJECT_INVALID_NAME_MESSAGE });
    expect(calls).toBe(0);
  });
  it("creates a valid project and returns it", async () => {
    const seen: unknown[][] = [];
    const project = ready("my-app", "python") as Extract<Project, { state: "ready" }>;
    const r = await submitNewProject(
      {
        createProject: async (...args: unknown[]) => {
          seen.push(args);
          return project;
        },
      },
      "my-app",
      "python"
    );
    expect(seen).toEqual([["my-app", "python"]]);
    expect(r).toEqual({ ok: true, project });
  });
  it("returns the sentence for name_taken and folder_exists", async () => {
    for (const [code, msg] of [
      ["name_taken", PROJECT_NAME_TAKEN_MESSAGE],
      ["folder_exists", PROJECT_FOLDER_EXISTS_MESSAGE],
    ] as const) {
      const r = await submitNewProject(
        {
          createProject: async () => {
            throw new ServerError(code);
          },
        },
        "my-app",
        "python"
      );
      expect(r).toEqual({ ok: false, message: msg });
    }
  });
});

describe("Projects screen wiring (structure)", () => {
  const src = (f: string) => readFileSync(join(import.meta.dir, "..", f), "utf8");

  it("projects.tsx loads, creates, offers both languages and uses the look", () => {
    const s = src("app/projects.tsx");
    expect(s.includes("loadProjects")).toBe(true);
    expect(s.includes("submitNewProject")).toBe(true);
    expect(s.includes("LANGUAGE_CHOICES")).toBe(true);
    expect(s.includes("useLook()")).toBe(true);
  });
  it("conversations.tsx offers /projects through the ☰ menu behind showProjectsEntry(mode)", () => {
    expect(src("app/conversations.tsx").includes('<HeaderMenu screen="conversations" mode={mode}')).toBe(true);
    expect(src("ui/headerMenu.ts").includes("showProjectsEntry(mode)")).toBe(true);
    expect(headerMenuItems("conversations", "coding")).toContainEqual({
      label: "Projects",
      route: "/projects",
      testID: "projects-entry",
    });
    expect(headerMenuItems("conversations", "chat").some((i) => i.route === "/projects")).toBe(false);
    expect(src("ui/HeaderMenuView.tsx").includes("router.push")).toBe(true);
  });
  it("_layout.tsx registers the projects route", () => {
    expect(src("app/_layout.tsx").includes('name="projects"')).toBe(true);
  });
});
