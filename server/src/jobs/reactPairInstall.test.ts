import { describe, it, expect } from "bun:test";
import { mkdtempSync, rmSync } from "fs";
import { tmpdir } from "os";
import { join } from "path";
import { installCommand, reactPairPartner } from "./packageInstall";

/** FR193 (2): react and react-dom (and their @types) are installed together at one exact version. */
describe("reactPairPartner", () => {
  const pkg = (o: object) => JSON.stringify(o);
  it("react with react-dom in dependencies gives react-dom", () => {
    expect(reactPairPartner("react", pkg({ dependencies: { "react-dom": "^19.0.0" } }))).toBe("react-dom");
  });
  it("react-dom with react in devDependencies gives react", () => {
    expect(reactPairPartner("react-dom", pkg({ devDependencies: { react: "^19.0.0" } }))).toBe("react");
  });
  it("@types/react with @types/react-dom listed gives @types/react-dom", () => {
    expect(reactPairPartner("@types/react", pkg({ devDependencies: { "@types/react-dom": "^19" } }))).toBe("@types/react-dom");
  });
  it("peer and optional dependencies count", () => {
    expect(reactPairPartner("react", pkg({ peerDependencies: { "react-dom": "*" } }))).toBe("react-dom");
    expect(reactPairPartner("react", pkg({ optionalDependencies: { "react-dom": "*" } }))).toBe("react-dom");
  });
  it("react with no react-dom listed gives null", () => {
    expect(reactPairPartner("react", pkg({ dependencies: { "left-pad": "1.0.0" } }))).toBeNull();
  });
  it("other packages give null", () => {
    expect(reactPairPartner("left-pad", pkg({ dependencies: { "react-dom": "1.0.0", react: "1.0.0" } }))).toBeNull();
  });
  it("absent or unparsable package.json gives null", () => {
    expect(reactPairPartner("react", null)).toBeNull();
    expect(reactPairPartner("react", "{ not json")).toBeNull();
    expect(reactPairPartner("react", "[]")).toBeNull();
  });
  it("installCommand still names one package", () => {
    const dir = mkdtempSync(join(tmpdir(), "react-pair-"));
    try {
      expect(installCommand(dir, { registry: "npm", package: "react", version: "19.0.0", reason: "x" })).toEqual(["bun", "add", "--exact", "react@19.0.0"]);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });
});
