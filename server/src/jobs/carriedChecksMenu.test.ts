import { describe, it, expect } from "bun:test";
import { readFileSync } from "fs";
import { join } from "path";
import { carriedChecksOffMenu, TYPESCRIPT_MENU } from "./checkMenu";
import { TYPESCRIPT_COMMANDS } from "./createProject";

/**
 * Fix 2026-11-24 (live jobs bba78ee4, d990dc40, c81fb2b7 of test-frontend-react): FR132's try again carried job f8b81ce1's approved
 * checks, written as new steps before menu mode, into menu jobs. A menu job writes no step code, so every step was undefined and
 * each try was stuck at the red gate within seconds. carriedChecksOffMenu names why carried checks cannot be a menu job's checks.
 */
const opts = { menu: TYPESCRIPT_MENU, library: [] as string[], commands: TYPESCRIPT_COMMANDS };

describe("carriedChecksOffMenu", () => {
  it("the live job's carried checks (new steps) are off the menu, with a reason", () => {
    const path = join(import.meta.dir, "..", "..", "fixtures", "carried-checks", "f8b81ce1.json");
    const approved = JSON.parse(readFileSync(path, "utf8"));
    const reason = carriedChecksOffMenu(approved.proposal, opts);
    expect(reason).toBeString();
    expect(reason).toContain("not a new step");
  });
  it("checks made only of menu steps fit the menu", () => {
    const proposal = {
      feature: "Feature checks",
      scenarios: [
        {
          name: "The entry exists",
          label: "new",
          given: [{ phrase: "the project folder has a package.json", args: [] }],
          when: [{ phrase: "I look at the project files", args: [] }],
          then: [{ phrase: "the file {string} contains {string}", args: ["index.html", "root"] }],
        },
      ],
    };
    expect(carriedChecksOffMenu(proposal, opts)).toBeUndefined();
  });
  it("a phrase not on the menu is off the menu", () => {
    const proposal = {
      feature: "Feature checks",
      scenarios: [{ name: "X", label: "new", given: [{ phrase: "a made up phrase", args: [] }], when: [{ phrase: "a made up phrase", args: [] }], then: [{ phrase: "a made up phrase", args: [] }] }],
    };
    expect(carriedChecksOffMenu(proposal, opts)).toContain("not on the menu");
  });
});
