/** M51zzzc (FR91): structure of the Projects screen's naming message wiring. */

import { describe, it, expect } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";

const projects = readFileSync(join(import.meta.dir, "..", "app/projects.tsx"), "utf8");
const errStart = projects.indexOf('testID="project-create-error"');
const errBlock = projects.slice(Math.max(0, errStart - 300), errStart + 300);
const createStart = projects.indexOf("const handleCreate");
const createBody = projects.slice(createStart, projects.indexOf("}, [", createStart));

describe("projects.tsx naming message (FR91)", () => {
  it("M51zzzc-AC1: imports and calls projectFormMessage and renders its result, not raw createError", () => {
    expect(projects).toMatch(/import\s*\{[^}]*\bprojectFormMessage\b[^}]*\}\s*from\s*"@\/ui\/projectsScreen"/);
    expect(projects).toMatch(/projectFormMessage\(/);
    expect(errStart).toBeGreaterThan(-1);
    expect(errBlock.includes("{formMessage}")).toBe(true);
    expect(errBlock.includes("{createError}")).toBe(false);
    expect(projects.includes("PROJECT_INVALID_NAME_MESSAGE")).toBe(false);
  });

  it("M51zzzc-AC2: createTappedEmpty is set on an empty-name Create and reset on success", () => {
    expect(projects).toMatch(/\[createTappedEmpty,\s*setCreateTappedEmpty\]\s*=\s*useState\(false\)/);
    expect(createBody).toMatch(/name === ""[\s\S]*setCreateTappedEmpty\(true\)/);
    expect(createBody).toMatch(/result\.ok[\s\S]*setCreateTappedEmpty\(false\)/);
  });

  it("M51zzzc-AC3: server refusals still go to createError", () => {
    expect(createBody).toMatch(/setCreateError\(result\.message\)/);
    expect(createBody.includes("submitNewProject(")).toBe(true);
  });
});
