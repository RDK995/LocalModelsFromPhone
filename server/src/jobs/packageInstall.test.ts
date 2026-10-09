import { describe, expect, test } from "bun:test";
import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { INSTALL_TIMEOUT_MS, MANIFEST_FILES, installCommand, runInstall, validatePackageRequest } from "./packageInstall";

const npm = (over: Record<string, unknown> = {}) => ({ registry: "npm", package: "left-pad", version: "1.3.0", reason: "pad strings", ...over });
const pypi = (over: Record<string, unknown> = {}) => ({ registry: "pypi", package: "requests", version: "2.31.0", reason: "http calls", ...over });

describe("validatePackageRequest", () => {
  test("accepts plain and scoped npm and pypi requests", () => {
    expect(validatePackageRequest(npm(), "typescript")).toEqual({ ok: true, request: npm() as never });
    expect(validatePackageRequest(npm({ package: "@types/node", version: "20.1.0-beta.1" }), "typescript").ok).toBe(true);
    expect(validatePackageRequest(pypi(), "python")).toEqual({ ok: true, request: pypi() as never });
    expect(validatePackageRequest(pypi({ package: "Flask_Cors" }), "python").ok).toBe(true);
  });

  test("rejects anything that is not an exact version", () => {
    for (const version of ["^1.0.0", "~1.0.0", ">=1.0", "*", "latest", "1.0.0 ", "1 .0", "-1.0.0", "--registry=x", "https://x.io/a.tgz", "../x", "git+https://x/y", "file:../x", ""]) {
      const r = validatePackageRequest(npm({ version }), "typescript");
      expect(r.ok).toBe(false);
    }
    expect(validatePackageRequest(npm({ version: "1".repeat(65) }), "typescript").ok).toBe(false);
  });

  test("rejects bad package names", () => {
    for (const name of ["Left-Pad", "--registry=x", "-x", "../x", "a b", "https://x.io/p", "", "a".repeat(215)]) {
      expect(validatePackageRequest(npm({ package: name }), "typescript").ok).toBe(false);
    }
    for (const name of ["-x", "--index-url=x", "../x", "a b", "x.", "", "a".repeat(101)]) {
      expect(validatePackageRequest(pypi({ package: name }), "python").ok).toBe(false);
    }
  });

  test("rejects a registry that does not match the project language, saying which one it uses", () => {
    const a = validatePackageRequest(pypi(), "typescript");
    expect(a.ok).toBe(false);
    if (!a.ok) expect(a.error).toContain("npm");
    const b = validatePackageRequest(npm(), "python");
    expect(b.ok).toBe(false);
    if (!b.ok) expect(b.error).toContain("PyPI");
    expect(validatePackageRequest(npm({ registry: "NPM" }), "typescript").ok).toBe(false);
    expect(validatePackageRequest(npm({ registry: "other" }), "typescript").ok).toBe(false);
  });

  test("requires a non-empty reason of at most 500 characters", () => {
    expect(validatePackageRequest(npm({ reason: "   " }), "typescript").ok).toBe(false);
    expect(validatePackageRequest(npm({ reason: undefined }), "typescript").ok).toBe(false);
    expect(validatePackageRequest(npm({ reason: "x".repeat(501) }), "typescript").ok).toBe(false);
    expect(validatePackageRequest(npm({ reason: "x".repeat(500) }), "typescript").ok).toBe(true);
  });

  test("rejects non-objects and non-string fields", () => {
    for (const raw of [null, undefined, "left-pad", 3, [], npm({ package: 4 }), npm({ version: 1 })]) {
      expect(validatePackageRequest(raw, "typescript").ok).toBe(false);
    }
  });
});

describe("installCommand", () => {
  const dir = () => mkdtempSync(join(tmpdir(), "pkginstall-"));
  const req = { registry: "npm", package: "left-pad", version: "1.3.0", reason: "r" } as const;

  test("uses bun when bun.lock is present, even with package-lock.json", () => {
    const d = dir();
    writeFileSync(join(d, "bun.lock"), "");
    writeFileSync(join(d, "package-lock.json"), "");
    expect(installCommand(d, req)).toEqual(["bun", "add", "--exact", "left-pad@1.3.0"]);
  });

  test("uses bun for bun.lockb or no lockfile", () => {
    const d = dir();
    expect(installCommand(d, req)).toEqual(["bun", "add", "--exact", "left-pad@1.3.0"]);
    writeFileSync(join(d, "bun.lockb"), "");
    expect(installCommand(d, req)).toEqual(["bun", "add", "--exact", "left-pad@1.3.0"]);
  });

  test("uses npm when only package-lock.json is present", () => {
    const d = dir();
    writeFileSync(join(d, "package-lock.json"), "");
    expect(installCommand(d, req)).toEqual(["npm", "install", "--save-exact", "left-pad@1.3.0"]);
  });

  test("uses uv for pypi", () => {
    expect(installCommand(dir(), { ...req, registry: "pypi", package: "requests", version: "2.31.0" })).toEqual(["uv", "add", "requests==2.31.0"]);
  });
});

describe("constants", () => {
  test("manifest files and timeout", () => {
    expect(MANIFEST_FILES.npm).toEqual(["package.json", "bun.lock", "bun.lockb", "package-lock.json"]);
    expect(MANIFEST_FILES.pypi).toEqual(["pyproject.toml", "uv.lock"]);
    expect(INSTALL_TIMEOUT_MS).toBe(300_000);
  });
});

describe("runInstall", () => {
  const cwd = tmpdir();

  test("reports exit status and output", async () => {
    const ok = await runInstall(cwd, ["echo", "hi"], 5000);
    expect(ok).toMatchObject({ exit_status: 0, timed_out: false });
    expect(ok.output).toContain("hi");
    const bad = await runInstall(cwd, ["false"], 5000);
    expect(bad.exit_status).not.toBe(0);
    expect(bad.timed_out).toBe(false);
  });

  test("stops a command that outlives the time limit", async () => {
    const r = await runInstall(cwd, ["sleep", "5"], 200);
    expect(r.timed_out).toBe(true);
    expect(r.exit_status).not.toBe(0);
  });
});
