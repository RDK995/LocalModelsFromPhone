import { describe, it, expect, afterEach } from "bun:test";
import { mkdtempSync, writeFileSync, rmSync, mkdirSync, readFileSync, readdirSync } from "fs";
import { tmpdir } from "os";
import { join } from "path";
import {
  DEFAULT_PROJECTS_ROOT,
  readProjectsConfig,
  listProjects,
  appendProject,
  type ProjectEntry,
} from "./projects";

const dirs: string[] = [];
function tmp(): string {
  const d = mkdtempSync(join(tmpdir(), "projects-"));
  dirs.push(d);
  return d;
}
afterEach(() => {
  for (const d of dirs.splice(0)) rmSync(d, { recursive: true, force: true });
});

const commands = { unit: "u", typecheck: "t", lint: "l", scenarios: "s" };
const entry = (over: Record<string, unknown> = {}) => ({
  name: "a",
  folder: "/abs/a",
  language: "typescript",
  commands,
  ...over,
});
function configFile(content: unknown): string {
  const file = join(tmp(), "projects.json");
  writeFileSync(file, typeof content === "string" ? content : JSON.stringify(content));
  return file;
}

describe("readProjectsConfig", () => {
  it("missing file means no projects and the default root", () => {
    const cfg = readProjectsConfig(join(tmp(), "nope.json"));
    expect(cfg.projects).toEqual([]);
    expect(cfg.projectsRoot).toBe(DEFAULT_PROJECTS_ROOT);
    expect(DEFAULT_PROJECTS_ROOT.endsWith(join("Projects", "ken-code"))).toBe(true);
  });

  it("reads root and entries in order", () => {
    const file = configFile({
      projects_root: "/abs/root",
      projects: [entry(), entry({ name: "b", commands: { ...commands, format: "f" } })],
    });
    const cfg = readProjectsConfig(file);
    expect(cfg.projectsRoot).toBe("/abs/root");
    expect(cfg.projects.map((p) => p.name)).toEqual(["a", "b"]);
    expect(cfg.projects[1].commands.format).toBe("f");
  });

  it("keeps an unsupported language (per-entry refusal, not a file error)", () => {
    const cfg = readProjectsConfig(configFile({ projects: [entry({ language: "rust" })] }));
    expect(cfg.projects[0].language).toBe("rust");
  });

  const bad: Array<[string, unknown]> = [
    ["malformed JSON", "{nope"],
    ["not an object", "[]"],
    ["projects not an array", { projects: {} }],
    ["projects missing", {}],
    ["entry not an object", { projects: [3] }],
    ["missing name", { projects: [entry({ name: undefined })] }],
    ["missing folder", { projects: [entry({ folder: undefined })] }],
    ["missing commands", { projects: [entry({ commands: undefined })] }],
    ["non-string command", { projects: [entry({ commands: { ...commands, unit: 5 } })] }],
    ["missing required command", { projects: [entry({ commands: { unit: "u" } })] }],
    ["non-string format", { projects: [entry({ commands: { ...commands, format: 1 } })] }],
    ["relative folder", { projects: [entry({ folder: "rel/a" })] }],
    ["duplicate names", { projects: [entry(), entry()] }],
    ["relative projects_root", { projects_root: "rel", projects: [] }],
  ];
  for (const [label, content] of bad) {
    it(`throws naming the file for ${label}`, () => {
      const file = configFile(content);
      expect(() => readProjectsConfig(file)).toThrow(file);
    });
  }

  it("throws naming the file when the path is a directory", () => {
    const dir = tmp();
    expect(() => readProjectsConfig(dir)).toThrow(dir);
  });
});

describe("listProjects", () => {
  it("checks language, then folder, then git", () => {
    const root = tmp();
    const ready = join(root, "ready");
    mkdirSync(join(ready, ".git"), { recursive: true });
    const nogit = join(root, "nogit");
    mkdirSync(nogit);
    const aFile = join(root, "afile");
    writeFileSync(aFile, "x");
    const mk = (name: string, folder: string, language = "python"): ProjectEntry => ({
      name,
      folder,
      language,
      commands: commands as ProjectEntry["commands"],
    });
    const list = listProjects([
      mk("ready", ready),
      mk("missing", join(root, "gone")),
      mk("nogit", nogit),
      mk("rust", join(root, "gone"), "rust"),
      mk("file", aFile),
    ]);
    expect(list.map((p) => [p.name, p.state, "reason" in p ? p.reason : undefined])).toEqual([
      ["ready", "ready", undefined],
      ["missing", "refused", "folder_missing"],
      ["nogit", "refused", "not_git_repository"],
      ["rust", "refused", "unsupported_language"],
      ["file", "refused", "folder_missing"],
    ]);
    const refused = list[1] as { message: string };
    expect(refused.message.length).toBeGreaterThan(10);
    expect(list[0]).toEqual({ name: "ready", folder: ready, language: "python", state: "ready" });
  });
});

describe("appendProject", () => {
  it("appends to an existing file keeping other content, with no temp file left", () => {
    const file = configFile({ projects_root: "/abs/root", extra: 1, projects: [entry()] });
    appendProject(file, entry({ name: "b", folder: "/abs/b" }) as unknown as ProjectEntry);
    const raw = JSON.parse(readFileSync(file, "utf-8"));
    expect(raw.projects_root).toBe("/abs/root");
    expect(raw.extra).toBe(1);
    expect(raw.projects.map((p: { name: string }) => p.name)).toEqual(["a", "b"]);
    expect(readProjectsConfig(file).projects).toHaveLength(2);
    expect(readdirSync(join(file, "..")).length).toBe(1);
  });

  it("creates the file (and directory) when missing", () => {
    const file = join(tmp(), "sub", "projects.json");
    appendProject(file, entry() as unknown as ProjectEntry);
    expect(readProjectsConfig(file).projects.map((p) => p.name)).toEqual(["a"]);
  });

  it("refuses a duplicate name and leaves the file alone", () => {
    const file = configFile({ projects: [entry()] });
    const before = readFileSync(file, "utf-8");
    expect(() => appendProject(file, entry() as unknown as ProjectEntry)).toThrow(file);
    expect(readFileSync(file, "utf-8")).toBe(before);
  });
});
