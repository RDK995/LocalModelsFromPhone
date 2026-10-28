import { describe, it, expect, beforeAll, afterAll } from "bun:test";
import { mkdtempSync, rmSync, writeFileSync, cpSync, mkdirSync, readFileSync } from "fs";
import { tmpdir } from "os";
import { join } from "path";
import { createProject } from "./createProject";
import {
  extractStepDefinitions,
  extractStepPatterns,
  readStepLibrary,
  readStepLibraryEntries,
  proposalSchema,
  placeholderCount,
  validateProposal,
  checkProposal,
  NO_NEW_SCENARIO_REASON,
  NEW_STEP_BRACE_REASON,
  NEW_STEP_SPECIAL_CHARACTERS,
  NEW_STEP_PLAIN_WORDS_EXAMPLE,
  NEW_STEP_PLAIN_WORDS_RULE,
  NEW_STEP_MATCHES_LIBRARY,
  renderFeature,
  renderPlainText,
  type Proposal,
} from "./scenarios";

const KIT_LIBRARY = ["the name {string}", "I greet them", "the greeting is {string}"];
const PY_LIBRARY = ['the name "{name}"', "I greet them", 'the greeting is "{expected}"'];

const dirs: string[] = [];
let tsProject = "";
let parse: (text: string) => unknown;

beforeAll(async () => {
  const root = mkdtempSync(join(tmpdir(), "scenarios-"));
  dirs.push(root);
  const configFile = join(root, "projects.json");
  writeFileSync(configFile, JSON.stringify({ projects_root: join(root, "projects"), projects: [] }));
  const created = await createProject(configFile, { name: "demo", language: "typescript" });
  tsProject = created.folder;
  const nm = join(tsProject, "node_modules", "@cucumber");
  const gherkin = await import(join(nm, "gherkin"));
  const messages = await import(join(nm, "messages"));
  parse = (text) => new gherkin.Parser(new gherkin.AstBuilder(messages.IdGenerator.uuid()), new gherkin.GherkinClassicTokenMatcher()).parse(text);
}, 240_000);

afterAll(() => {
  for (const d of dirs.splice(0)) rmSync(d, { recursive: true, force: true });
});

const lib = KIT_LIBRARY;
const simple = (): Proposal => ({
  feature: "Greeting",
  scenarios: [
    {
      name: "Greet Ann",
      given: [{ phrase: "the name {string}", args: ["Ann"] }],
      when: [{ phrase: "I greet them", args: [] }],
      then: [{ phrase: "the greeting is {string}", args: ["Hello, Ann!"] }],
    },
  ],
});
const raw = (): any => JSON.parse(JSON.stringify(simple()));

describe("readStepLibrary", () => {
  it("returns exactly the three phrases of the TypeScript kit", async () => {
    expect(await readStepLibrary(tsProject, "typescript")).toEqual(KIT_LIBRARY);
  });

  it("reads a Python kit copy, including @step and de-duplication", async () => {
    const d = mkdtempSync(join(tmpdir(), "scenarios-py-"));
    dirs.push(d);
    cpSync(join(import.meta.dir, "..", "..", "fixtures", "greeting-kits", "python"), d, { recursive: true });
    expect(await readStepLibrary(d, "python")).toEqual(PY_LIBRARY);
    mkdirSync(join(d, "features", "steps", "more"), { recursive: true });
    writeFileSync(
      join(d, "features", "steps", "more", "extra.py"),
      '@step("anything goes")\ndef a(c): pass\n\n@given(\'I greet them\')\ndef b(c): pass\n'
    );
    expect(await readStepLibrary(d, "python")).toEqual([...PY_LIBRARY, "anything goes"]);
  });

  it("returns an empty library when there is no steps folder", async () => {
    const d = mkdtempSync(join(tmpdir(), "scenarios-empty-"));
    dirs.push(d);
    expect(await readStepLibrary(d, "typescript")).toEqual([]);
  });
});

describe("proposalSchema", () => {
  it("lists the library phrases as an enum and bounds scenarios and steps", () => {
    const s = JSON.stringify(proposalSchema(lib));
    expect(s).toContain(JSON.stringify({ type: "string", enum: lib }));
    const schema = proposalSchema(lib) as any;
    const sc = schema.properties.scenarios;
    expect(sc.minItems).toBe(1);
    expect(sc.maxItems).toBe(3);
    expect(sc.items.properties.given.minItems).toBe(1);
    expect(sc.items.properties.when.minItems).toBe(1);
    expect(sc.items.properties.then.minItems).toBe(1);
    expect(sc.items.required).toEqual(["name", "label", "given", "when", "then"]);
    expect(sc.items.properties.given.items.anyOf).toHaveLength(2);
  });

  it("omits the library branch when the library is empty", () => {
    const schema = proposalSchema([]) as any;
    const step = schema.properties.scenarios.items.properties.given.items;
    expect(step.anyOf).toBeUndefined();
    expect(Object.keys(step.properties)).toEqual(["new_step"]);
    // only the scenario label (M51n) is an enum; there are no library phrases to list
    expect(JSON.stringify(schema).match(/enum/g)).toHaveLength(1);
  });
});

describe("validateProposal", () => {
  it("accepts a good proposal, with new steps and examples", () => {
    expect(validateProposal(simple(), lib)).toEqual({ ...simple(), scenarios: [{ ...simple().scenarios[0], label: "new" }] });
    const p = raw();
    p.scenarios[0].given.push({ new_step: "a thing happens" });
    p.scenarios[0].examples = { header: ["a", "b"], rows: [["1", "2"], ["3", "4"]] };
    p.scenarios[0].label = "new";
    expect(validateProposal(p, lib)).toEqual(p);
  });

  it("rejects non-objects without throwing", () => {
    for (const v of [null, undefined, 5, "x", [], { feature: "f" }, { feature: "f", scenarios: "no" }]) {
      expect(validateProposal(v, lib)).toBeNull();
    }
  });

  it("rejects 0 or more than 3 scenarios", () => {
    const p = raw();
    p.scenarios = [];
    expect(validateProposal(p, lib)).toBeNull();
    p.scenarios = [0, 1, 2, 3].map((i) => ({ ...raw().scenarios[0], name: `Greet ${i}` }));
    expect(validateProposal(p, lib)).toBeNull();
    p.scenarios.pop();
    expect(validateProposal(p, lib)).not.toBeNull();
  });

  it("rejects empty feature and empty scenario name", () => {
    const a = raw();
    a.feature = "  ";
    expect(validateProposal(a, lib)).toBeNull();
    const b = raw();
    b.scenarios[0].name = "";
    expect(validateProposal(b, lib)).toBeNull();
  });

  it("rejects a missing or empty given, when or then", () => {
    for (const k of ["given", "when", "then"]) {
      const missing = raw();
      delete missing.scenarios[0][k];
      expect(validateProposal(missing, lib)).toBeNull();
      const empty = raw();
      empty.scenarios[0][k] = [];
      expect(validateProposal(empty, lib)).toBeNull();
    }
  });

  it("rejects a phrase that is not in the library", () => {
    const p = raw();
    p.scenarios[0].when[0] = { phrase: "I shout", args: [] };
    expect(validateProposal(p, lib)).toBeNull();
  });

  it("rejects an args count that differs from the placeholder count", () => {
    const tooFew = raw();
    tooFew.scenarios[0].given[0].args = [];
    expect(validateProposal(tooFew, lib)).toBeNull();
    const tooMany = raw();
    tooMany.scenarios[0].when[0].args = ["x"];
    expect(validateProposal(tooMany, lib)).toBeNull();
    const notStrings = raw();
    notStrings.scenarios[0].given[0].args = [3];
    expect(validateProposal(notStrings, lib)).toBeNull();
  });

  it("counts typed placeholders like {int}", () => {
    const l = ["I add {int} and {float}"];
    const good: any = { feature: "f", scenarios: [{ name: "n", given: [{ new_step: "g" }], when: [{ phrase: l[0], args: ["1", "2.5"] }], then: [{ new_step: "t" }] }] };
    expect(validateProposal(good, l)).not.toBeNull();
    good.scenarios[0].when[0].args = ["1"];
    expect(validateProposal(good, l)).toBeNull();
  });

  it("rejects an examples table whose rows differ in length from the header", () => {
    const p = raw();
    p.scenarios[0].examples = { header: ["a", "b"], rows: [["1"]] };
    expect(validateProposal(p, lib)).toBeNull();
    p.scenarios[0].examples = { header: ["a"], rows: [["1", "2"]] };
    expect(validateProposal(p, lib)).toBeNull();
  });

  it("rejects an empty new_step and a step with neither shape", () => {
    const a = raw();
    a.scenarios[0].given = [{ new_step: " " }];
    expect(validateProposal(a, lib)).toBeNull();
    const b = raw();
    b.scenarios[0].given = [{ foo: "bar" }];
    expect(validateProposal(b, lib)).toBeNull();
  });

  it("M51za-AC1: a new_step containing { or } is rejected with the quoted-value reason, naming the step", () => {
    for (const text of ["I call farewell with {string}", "I say {", "I say }"]) {
      const p = raw();
      p.scenarios[0].when = [{ new_step: text }];
      const r = checkProposal(p, lib);
      if (r.ok) throw new Error(`expected "${text}" to be rejected`);
      expect(r.reason).toContain(NEW_STEP_BRACE_REASON);
      expect(r.reason).toContain(`Scenario "Greet Ann", When step "${text}"`);
    }
    expect(NEW_STEP_BRACE_REASON).toContain('I call farewell with "Ken"');
    expect(NEW_STEP_BRACE_REASON).toContain("I call farewell with {string}");
  });

  it("M51za-AC1: a new_step with the value written in quotes is accepted, and library phrases with {placeholders} are unaffected", () => {
    const p = raw();
    p.scenarios[0].when = [{ new_step: 'I call farewell with "Ken"' }];
    expect(checkProposal(p, lib).ok).toBe(true);
    const q = raw();
    q.scenarios[0].given = [{ phrase: "the name {string}", args: ["Ann"] }];
    expect(checkProposal(q, lib).ok).toBe(true);
  });

  it("M51za-AC2: run 6 job 01's stored proposal is rejected by the brace rule, with no model call", () => {
    const path = join(import.meta.dir, "..", "..", "..", ".harness", "evidence", "M51", "run6", "records", "01-ts-farewell.json");
    const stored = JSON.parse(readFileSync(path, "utf8"));
    const r = checkProposal(stored.approved_scenarios.proposal, lib);
    if (r.ok) throw new Error("expected the stored proposal to be rejected");
    expect(r.reason).toContain(NEW_STEP_BRACE_REASON);
    expect(r.reason).toContain('When step "I call farewell with {string}"');
  });
});

describe("M51zw: a new step is plain words", () => {
  const keyed = PY_LIBRARY.map((pattern, i) => ({ keyword: (["given", "when", "then"] as const)[i], pattern }));

  const pyRaw = (): any => ({
    feature: "Greeting",
    scenarios: [
      {
        name: "Greet Ann",
        given: [{ phrase: PY_LIBRARY[0], args: ["Ann"] }],
        when: [{ phrase: "I greet them", args: [] }],
        then: [{ phrase: PY_LIBRARY[2], args: ["Hello, Ann!"] }],
      },
    ],
  });

  it("M51zw-AC1: the refused characters are exactly ( ) { } / \\", () => {
    expect([...NEW_STEP_SPECIAL_CHARACTERS]).toEqual(["(", ")", "{", "}", "/", "\\"]);
    expect(NEW_STEP_PLAIN_WORDS_EXAMPLE).toBe('I say farewell to "Ken"');
  });

  for (const ch of ["(", ")", "{", "}", "/", "\\"]) {
    it(`M51zw-AC1: a new_step containing ${ch} is refused with a plain-words reason naming scenario, step and character`, () => {
      const text = `I call farewell ${ch} Ken`;
      for (const kl of [undefined, keyed] as const) {
        const p = kl ? pyRaw() : raw();
        p.scenarios[0].when = [{ new_step: text }];
        const r = kl ? checkProposal(p, PY_LIBRARY, kl) : checkProposal(p, lib);
        if (r.ok) throw new Error(`expected "${text}" to be rejected`);
        expect(r.reason).toContain('Scenario "Greet Ann", When step "' + text + '"');
        expect(r.reason).toContain(`the character "${ch}"`);
        expect(r.reason).toContain("plain words");
        expect(r.reason).toContain('I say farewell to "Ken"');
      }
    });
  }

  it("M51zw-AC1: a new_step with a double-quoted value and no special character is accepted, with and without a keyed library", () => {
    const p = raw();
    p.scenarios[0].when = [{ new_step: 'I say farewell to "Ken"' }];
    expect(checkProposal(p, lib).ok).toBe(true);
    const q = pyRaw();
    q.scenarios[0].when = [{ new_step: 'I say farewell to "Ken"' }];
    expect(checkProposal(q, PY_LIBRARY, keyed).ok).toBe(true);
  });

  for (const ch of ["/", "(", "\\"]) {
    it(`M51zzb-AC62: a ${ch} inside a pair of double quotes is not checked, the same ${ch} outside quotes is still refused`, () => {
      const inside = raw();
      inside.scenarios[0].when = [{ new_step: `the greeting shouts "a${ch}b"` }];
      expect(checkProposal(inside, lib).ok).toBe(true);
      const outside = raw();
      const text = `say "a${ch}b" then c${ch}d`;
      outside.scenarios[0].when = [{ new_step: text }];
      const r = checkProposal(outside, lib);
      if (r.ok) throw new Error(`expected "${text}" to be rejected`);
      expect(r.reason).toContain('Scenario "Greet Ann", When step "' + text + '"');
      expect(r.reason).toContain(`the character "${ch}"`);
    });
  }

  it("M51zzb-AC62: a file path in quotes is accepted, text after an unpaired double quote is still checked", () => {
    const ok = raw();
    ok.scenarios[0].when = [{ new_step: 'the greeting shouts "src/greet.ts"' }];
    expect(checkProposal(ok, lib).ok).toBe(true);
    const unpaired = raw();
    unpaired.scenarios[0].when = [{ new_step: 'say "a/b' }];
    const r = checkProposal(unpaired, lib);
    if (r.ok) throw new Error("expected the unpaired quote step to be rejected");
    expect(r.reason).toContain('the character "/"');
    const third = raw();
    third.scenarios[0].when = [{ new_step: 'say "a" and "b" then "c/d' }];
    const r3 = checkProposal(third, lib);
    if (r3.ok) throw new Error("expected the third unpaired quote step to be rejected");
    expect(r3.reason).toContain('the character "/"');
    const call = raw();
    call.scenarios[0].when = [{ new_step: 'I call farewell("Ken")' }];
    const rc = checkProposal(call, lib);
    if (rc.ok) throw new Error("expected farewell(...) to be rejected");
    expect(rc.reason).toContain('the character "("');
  });

  it("M51zzb-AC62: the rule text says text between a pair of double quotes is not checked", () => {
    expect(NEW_STEP_PLAIN_WORDS_RULE).toContain("between a pair of double quotes is not checked");
  });

  it("M51zw-AC1: library steps with {placeholders} are not affected, with and without a keyed library", () => {
    const p = raw();
    p.scenarios[0].given = [{ phrase: "the name {string}", args: ["Ann"] }];
    expect(checkProposal(p, lib).ok).toBe(true);
    expect(checkProposal(pyRaw(), PY_LIBRARY, keyed).ok).toBe(true);
  });
});

describe("renderFeature", () => {
  it("renders the library step text with quoted string args", () => {
    expect(renderFeature(simple())).toBe(
      [
        "Feature: Greeting",
        "",
        "  Scenario: Greet Ann",
        '    Given the name "Ann"',
        "    When I greet them",
        '    Then the greeting is "Hello, Ann!"',
        "",
      ].join("\n")
    );
  });

  it("M51n-AC2: the @keeps_working tag appears only above keeps_working scenarios; unlabelled and new render as before", () => {
    const plain = renderFeature(simple());
    const p = simple();
    p.scenarios[0].label = "new";
    expect(renderFeature(p)).toBe(plain);
    expect(plain).not.toContain("@");
    p.scenarios.push({ ...simple().scenarios[0], name: "Greet Bo", label: "keeps_working" });
    const outline = { ...simple().scenarios[0], name: "Greet many", label: "keeps_working" as const, examples: { header: ["a"], rows: [["b"]] } };
    p.scenarios.push(outline);
    const text = renderFeature(p);
    expect(text.match(/@keeps_working/g)?.length).toBe(2);
    expect(text).toContain("\n  @keeps_working\n  Scenario: Greet Bo\n");
    expect(text).toContain("\n  @keeps_working\n  Scenario Outline: Greet many\n");
    expect(text).toContain("\n  Scenario: Greet Ann\n");
    expect(text).not.toContain("@keeps_working\n  Scenario: Greet Ann");
  });

  it("escapes quotes and backslashes in string args, leaves other args bare", () => {
    const p = simple();
    p.scenarios[0].given = [{ phrase: "the name {string}", args: ['say "hi" \\ there'] }];
    expect(renderFeature(p)).toContain('Given the name "say \\"hi\\" \\\\ there"');
    const q: Proposal = {
      feature: "F",
      scenarios: [{ name: "n", given: [{ phrase: "add {int} to {word}", args: ["5", "box"] }], when: [{ new_step: "x" }], then: [{ new_step: "y" }] }],
    };
    expect(renderFeature(q)).toContain("Given add 5 to box");
  });

  it("uses And for later steps and Scenario Outline with an Examples table", () => {
    const p = simple();
    p.scenarios[0].given.push({ new_step: "something else" }, { new_step: "a third thing" });
    p.scenarios[0].examples = { header: ["name", "greeting"], rows: [["Ann", "Hello, Ann!"], ["Bo|b", "Hi"]] };
    const text = renderFeature(p);
    expect(text).toContain("Scenario Outline: Greet Ann");
    expect(text).toContain("    And something else\n    And a third thing\n");
    expect(text).toContain("    Examples:\n      | name | greeting |\n      | Ann | Hello, Ann! |\n      | Bo\\|b | Hi |");
  });

  it("neutralises newlines and leading markers in free text", () => {
    const p = simple();
    p.feature = "# Feature\n@tag";
    p.scenarios[0].name = "Evil\nGiven injected\n  Scenario: two";
    p.scenarios[0].given.push({ new_step: "| table\nThen sneaky" });
    const text = renderFeature(p);
    expect(text).toContain("Feature: Feature @tag");
    expect(text).toContain("Scenario: Evil Given injected Scenario: two");
    expect(text).toContain("And table Then sneaky");
    expect(text.split("\n").filter((l) => /^\s*Scenario/.test(l))).toHaveLength(1);
  });

  describe("is parsed without errors by @cucumber/gherkin", () => {
    const outline = (): Proposal => {
      const p = simple();
      p.scenarios[0].examples = { header: ["name", "g"], rows: [["Ann", 'a "q" b'], ["Bo|b", "back\\slash"]] };
      return p;
    };
    const multi = (): Proposal => {
      const p = simple();
      p.scenarios[0].given.push({ phrase: "the name {string}", args: ["Cy"] }, { new_step: "a new thing" });
      p.scenarios.push({ ...raw().scenarios[0], name: "Second" });
      return p;
    };
    const quotes = (): Proposal => {
      const p = simple();
      p.scenarios[0].given = [{ phrase: "the name {string}", args: ['"""\\"x"\n# not a comment'] }];
      return p;
    };
    const injected = (): Proposal => {
      const p = simple();
      p.feature = "Feat\n  Scenario: sneaky";
      p.scenarios[0].name = "Name\n    Given injected\n@tag\n| a |";
      p.scenarios[0].then.push({ new_step: "#hash\n@at" });
      return p;
    };
    for (const [label, make] of [["simple", simple], ["outline", outline], ["multiple givens", multi], ["quotes", quotes], ["newline in name", injected]] as const) {
      it(label, () => {
        const text = renderFeature(make());
        expect(() => parse(text)).not.toThrow();
        const doc = parse(text) as any;
        expect(doc.feature.children.length).toBe(make().scenarios.length);
      });
    }
  });
});

describe("renderPlainText", () => {
  it("marks steps from new_step as new and lists every step", () => {
    const p = simple();
    p.scenarios[0].then.push({ new_step: "an email is sent" });
    p.scenarios[0].examples = { header: ["a"], rows: [["1"]] };
    const { text, steps } = renderPlainText(p);
    expect(steps).toEqual([
      { keyword: "Given", text: 'the name "Ann"', new: false },
      { keyword: "When", text: "I greet them", new: false },
      { keyword: "Then", text: 'the greeting is "Hello, Ann!"', new: false },
      { keyword: "And", text: "an email is sent", new: true },
    ]);
    expect(text).toContain("Scenario Outline: Greet Ann");
    expect(text).toContain("  And an email is sent (new)");
    expect(text).not.toContain('"Ann" (new)');
    expect(text).toContain("| a |");
  });
});

describe("extractStepPatterns", () => {
  it("lists the unescaped patterns defined in one file's text", () => {
    expect(extractStepPatterns('When("I greet them", () => {});\nThen(\'it\\\'s {string}\', () => {});', "typescript")).toEqual([
      "I greet them",
      "it's {string}",
    ]);
    expect(extractStepPatterns('@when("I greet them")\ndef f(): pass\n', "python")).toEqual(["I greet them"]);
    expect(extractStepPatterns("// nothing", "python")).toEqual([]);
  });
});

describe("M51e keyword-aware step library", () => {
  const PY_SRC = '@given(\'the name "{name}"\')\ndef a(c): pass\n\n@then("shared")\ndef b(c): pass\n\n@step("anything goes")\ndef d(c): pass\n';
  it("extractStepDefinitions keeps the decorator keyword, lowercased, for Python and TypeScript", () => {
    expect(extractStepDefinitions(PY_SRC, "python")).toEqual([
      { keyword: "given", pattern: 'the name "{name}"' },
      { keyword: "then", pattern: "shared" },
      { keyword: "step", pattern: "anything goes" },
    ]);
    expect(extractStepDefinitions('Given("a {string}", f);\nThen("b", g);', "typescript")).toEqual([
      { keyword: "given", pattern: "a {string}" },
      { keyword: "then", pattern: "b" },
    ]);
  });
  it("readStepLibraryEntries reads (keyword, phrase) pairs of the Python kit", async () => {
    const d = mkdtempSync(join(tmpdir(), "scenarios-pyk-"));
    dirs.push(d);
    cpSync(join(import.meta.dir, "..", "..", "fixtures", "greeting-kits", "python"), d, { recursive: true });
    expect(await readStepLibraryEntries(d, "python")).toEqual([
      { keyword: "given", pattern: 'the name "{name}"' },
      { keyword: "when", pattern: "I greet them" },
      { keyword: "then", pattern: 'the greeting is "{expected}"' },
    ]);
  });
  const entries = [
    { keyword: "given" as const, pattern: 'the name "{name}"' },
    { keyword: "then" as const, pattern: 'the greeting is "{expected}"' },
    { keyword: "step" as const, pattern: "anything goes" },
    { keyword: "any" as const, pattern: "from the server store" },
  ];
  const asGiven = (): Proposal => ({
    feature: "F",
    scenarios: [
      {
        name: "S",
        given: [{ phrase: 'the greeting is "{expected}"', args: ["a"] }, { phrase: 'the name "{name}"', args: ["Ann"] }],
        when: [{ phrase: "anything goes", args: [] }],
        then: [{ phrase: 'the greeting is "{expected}"', args: ["b"] }, { phrase: "from the server store", args: [] }],
      },
    ],
  });
  it("marks a library phrase new when used under a keyword it is not defined under; And inherits the group; @step and server phrases match any", () => {
    const { text, steps } = renderPlainText(asGiven(), entries);
    expect(steps.map((s) => [s.keyword, s.kind, s.new])).toEqual([
      ["Given", "given", true],
      ["And", "given", false],
      ["When", "when", false],
      ["Then", "then", false],
      ["And", "then", false],
    ]);
    expect(text).toContain('Given the greeting is "a" (new)');
    expect(text).toContain('And the name "Ann"\n');
    const andAsThen = asGiven();
    andAsThen.scenarios[0].then.push({ phrase: 'the name "{name}"', args: ["Cy"] });
    const all = renderPlainText(andAsThen, entries).steps;
    expect(all[all.length - 1]).toMatchObject({ keyword: "And", kind: "then", new: true });
  });
  it("without a keyword-aware library (TypeScript) nothing is marked new and no kind is recorded", () => {
    const { steps } = renderPlainText(asGiven());
    expect(steps.every((s) => !s.new && s.kind === undefined)).toBe(true);
  });
  it("renderFeature is unchanged by the new marking", () => {
    expect(renderFeature(asGiven())).toContain('Given the greeting is "a"\n');
  });
});

describe("checkProposal (M51f)", () => {
  const reason = (v: unknown, requireNewStep = false, keyed?: Parameters<typeof checkProposal>[2]): string => {
    const r = checkProposal(v, lib, keyed, requireNewStep);
    if (r.ok) throw new Error("expected a rejection");
    return r.reason;
  };

  it("names the scenario, the step and the rule: a phrase without placeholders takes no values", () => {
    const p = raw();
    p.scenarios[0].then = [{ phrase: "I greet them", args: ["Goodbye, Alice!"] }];
    const r = reason(p);
    expect(r).toContain(`Scenario "${p.scenarios[0].name}"`);
    expect(r).toContain('Then step "I greet them"');
    expect(r).toContain("takes no values");
  });

  it("says when too few values are given, and when the phrase is unknown or the values are not strings", () => {
    const few = raw();
    few.scenarios[0].given = [{ phrase: "the name {string}", args: [] }];
    expect(reason(few)).toContain("takes exactly 1 value, but 0 were given");
    const unknown = raw();
    unknown.scenarios[0].when = [{ phrase: "nope", args: [] }];
    expect(reason(unknown)).toContain('When step "nope": this phrase is not in the step library');
    const nonString = raw();
    nonString.scenarios[0].given = [{ phrase: "the name {string}", args: [5] }];
    expect(reason(nonString)).toContain('Given step "the name {string}": "args" must be a list of strings');
  });

  it("says which group is empty, and what is wrong with an examples table, a title or the scenario list", () => {
    const empty = raw();
    empty.scenarios[0].when = [];
    expect(reason(empty)).toContain("the When group must be a list with at least one step");
    const ex = raw();
    ex.scenarios[0].examples = { header: ["a", "b"], rows: [["1"]] };
    expect(reason(ex)).toContain("Examples table");
    expect(reason({ feature: " ", scenarios: [] })).toContain("feature");
    expect(reason({ feature: "f", scenarios: [] })).toContain("1 to 3 scenarios");
    expect(reason(null)).toContain("JSON object");
  });

  it("rejects a plan with no new step only when asked to, and accepts one with a new step", () => {
    expect(checkProposal(simple(), lib).ok).toBe(true);
    expect(reason(simple(), true)).toContain("adds no new step to check");
    const p = raw();
    p.scenarios[0].then.push({ new_step: "a log line is written" });
    expect(checkProposal(p, lib, undefined, true).ok).toBe(true);
  });

  it("Python (M51e): a library phrase under another keyword is a new step, so it is not 'all library'", () => {
    const keyed = PY_LIBRARY.map((pattern, i) => ({ keyword: (["given", "when", "then"] as const)[i], pattern }));
    const py = (steps: any) => ({ feature: "F", scenarios: [{ name: "s", ...steps }] });
    const own = py({
      given: [{ phrase: PY_LIBRARY[0], args: ["Alice"] }],
      when: [{ phrase: "I greet them", args: [] }],
      then: [{ phrase: PY_LIBRARY[2], args: ["Hi"] }],
    });
    expect(checkProposal(own, PY_LIBRARY, keyed, true)).toMatchObject({ ok: false });
    const other = py({
      given: [{ phrase: PY_LIBRARY[2], args: ["Alice"] }],
      when: [{ phrase: "I greet them", args: [] }],
      then: [{ phrase: PY_LIBRARY[2], args: ["Hi"] }],
    });
    expect(checkProposal(other, PY_LIBRARY, keyed, true).ok).toBe(true);
  });
});

describe("placeholderCount (M51j)", () => {
  it("counts the {placeholders} the checker requires values for", () => {
    expect(placeholderCount("I greet them")).toBe(0);
    expect(placeholderCount("the name {string}")).toBe(1);
    expect(placeholderCount('the name "{name}" and "{other}"')).toBe(2);
  });
});

describe("scenario labels (M51n)", () => {
  const two = (a?: unknown, b?: unknown): any => {
    const p = raw();
    const second = JSON.parse(JSON.stringify(p.scenarios[0]));
    second.name = "Greet Bob";
    if (a !== undefined) p.scenarios[0].label = a;
    if (b !== undefined) second.label = b;
    p.scenarios.push(second);
    return p;
  };
  const reasonOf = (v: unknown): string => {
    const r = checkProposal(v, lib);
    if (r.ok) throw new Error("expected a rejection");
    return r.reason;
  };

  it("M51n-AC1: a scenario with no label is read as new, and the accepted scenarios carry their labels", () => {
    const r = checkProposal(raw(), lib);
    expect(r.ok && r.value.scenarios[0].label).toBe("new");
    const mixed = checkProposal(two("new", "keeps_working"), lib);
    expect(mixed.ok && mixed.value.scenarios.map((s) => s.label)).toEqual(["new", "keeps_working"]);
  });

  it("M51n-AC1: a label that is not new or keeps_working is refused, naming the scenario and both values", () => {
    const r = reasonOf(two("old", "new"));
    expect(r).toContain('Scenario "Greet Ann"');
    expect(r).toContain('"new"');
    expect(r).toContain('"keeps_working"');
  });

  it("M51n-AC1: two scenarios with the same name are refused, naming it", () => {
    const p = two("new", "keeps_working");
    p.scenarios[1].name = "Greet Ann";
    expect(reasonOf(p)).toContain('"Greet Ann"');
  });

  it("M51n-AC1: a proposal with every scenario keeps_working is refused with NO_NEW_SCENARIO_REASON, even without requireNewStep", () => {
    expect(reasonOf(two("keeps_working", "keeps_working"))).toBe(NO_NEW_SCENARIO_REASON);
  });

  it("M51n-AC1: the schema requires a label of new or keeps_working on every scenario", () => {
    const item = (proposalSchema(lib) as any).properties.scenarios.items;
    expect(item.properties.label).toEqual({ type: "string", enum: ["new", "keeps_working"] });
    expect(item.required).toContain("label");
  });

  it("M51n-AC1: the plain text shows the label on the scenario line; the feature file is unchanged", () => {
    const p = checkProposal(two("new", "keeps_working"), lib);
    if (!p.ok) throw new Error("expected acceptance");
    const text = renderPlainText(p.value).text;
    expect(text).toContain("Scenario: Greet Ann (new)\n");
    expect(text).toContain("Scenario: Greet Bob (keeps working)\n");
    expect(renderFeature(p.value)).toContain("Scenario: Greet Bob\n");
  });
});

describe("checkProposal new step matching a library step (M51zj)", () => {
  const prop = (given: unknown[], when: unknown[], then: unknown[]) => ({
    feature: "Greeting",
    scenarios: [{ name: "Greets", label: "new", given, when, then }],
  });
  const tsLib = ["the name {string}", "I greet them", "the greeting is {string}"];
  const pyKeyed = [
    { keyword: "given" as const, pattern: 'the name "{name}"' },
    { keyword: "when" as const, pattern: "I greet them" },
    { keyword: "then" as const, pattern: 'the greeting is "{expected}"' },
  ];
  const pyLib = pyKeyed.map((e) => e.pattern);

  it("M51zj-AC1: TypeScript: a new step the library pattern matches is sent back naming the step and the pattern", () => {
    const r = checkProposal(
      prop([{ phrase: "the name {string}", args: ['"Ann"'] }], [{ new_step: "I wave" }], [{ new_step: 'the greeting is "Hello, Ann!"' }]),
      tsLib
    );
    expect(r.ok).toBe(false);
    if (r.ok) return;
    expect(r.reason).toContain('the new step "the greeting is "Hello, Ann!""');
    expect(r.reason).toContain('"the greeting is {string}"');
    expect(r.reason).toContain(NEW_STEP_MATCHES_LIBRARY);
    expect(r.reason).toContain('Scenario "Greets"');
  });

  it("M51zj-AC1: Python: a Then new step matching a library Then is sent back; the same text as a When new step is not", () => {
    const thenNew = checkProposal(prop([{ new_step: "x" }], [{ new_step: "I wave" }], [{ new_step: 'the greeting is "Hello, Ann!"' }]), pyLib, pyKeyed);
    expect(thenNew.ok).toBe(false);
    if (!thenNew.ok) {
      expect(thenNew.reason).toContain('"the greeting is "{expected}""');
      expect(thenNew.reason).toContain(NEW_STEP_MATCHES_LIBRARY);
    }
    const whenNew = checkProposal(prop([{ new_step: "x" }], [{ new_step: 'the greeting is "Hello, Ann!"' }], [{ new_step: "y" }]), pyLib, pyKeyed);
    expect(whenNew.ok).toBe(true);
  });

  it("M51zj-AC2: new steps matching no library step, and library steps reused as phrase/args, pass", () => {
    const own = checkProposal(prop([{ new_step: "a farewell" }], [{ new_step: "I wave" }], [{ new_step: 'the farewell is "Bye"' }]), tsLib);
    expect(own.ok).toBe(true);
    const reused = checkProposal(
      prop([{ phrase: "the name {string}", args: ['"Ann"'] }], [{ phrase: "I greet them", args: [] }], [{ phrase: "the greeting is {string}", args: ['"Hi"'] }, { new_step: "other" }]),
      tsLib
    );
    expect(reused.ok).toBe(true);
  });

  it("M51zq-AC3: a new step that matches the library and sits in a scenario with a new When is told only to reword, with a worked example", () => {
    const r = checkProposal(prop([{ new_step: "x" }], [{ new_step: "I wave" }], [{ new_step: 'the greeting is "Hello, Ann!"' }]), tsLib);
    expect(r.ok).toBe(false);
    if (r.ok) return;
    expect(r.reason).toContain(NEW_STEP_MATCHES_LIBRARY);
    expect(r.reason).toContain('the new step "the greeting is "Hello, Ann!""');
    expect(r.reason).toContain('word your new step differently so no library step matches it, for example greet returns "Hello, friend!"');
    expect(r.reason).not.toContain("use the library step");
  });

  it("M51zq-AC3: with a library When the reason still offers the library step or rewording", () => {
    const r = checkProposal(prop([{ new_step: "x" }], [{ phrase: "I greet them", args: [] }], [{ new_step: 'the greeting is "Hello, Ann!"' }]), tsLib);
    expect(r.ok).toBe(false);
    if (r.ok) return;
    expect(r.reason).toContain("either use the library step as");
    expect(r.reason).toContain("or word your new step differently so no library step matches it.");
    expect(r.reason).not.toContain("greet returns");
  });

  it("M51zj-AC2: a library pattern the regex does not model never sends a proposal back", () => {
    const r = checkProposal(prop([{ new_step: "I have a cucumber" }], [{ new_step: "I wave" }], [{ new_step: "I have cucumber" }]), ["I have (a )cucumber"]);
    expect(r.ok).toBe(true);
  });
});

describe("checkProposal library-match way through (M51zzp)", () => {
  const tsLib = ["the name {string}", "I greet them", "the greeting is {string}"];
  const pyKeyed = [
    { keyword: "given" as const, pattern: 'the name "{name}"' },
    { keyword: "when" as const, pattern: "I greet them" },
    { keyword: "then" as const, pattern: 'the greeting is "{expected}"' },
  ];
  const pyLib = pyKeyed.map((e) => e.pattern);
  const greet = { phrase: "I greet them", args: [] };
  const given = { phrase: "the name {string}", args: ['"Ken"'] };
  const sc = (name: string, label: string, given: unknown[], when: unknown[], then: unknown[]) => ({ name, label, given, when, then });
  const REWORD = 'word your new step differently so no library step matches it, for example greet returns "Hello, friend!"';

  it("M51zzp: a matched new Then that is the only new step is told only to reword (TypeScript)", () => {
    const r = checkProposal(
      { feature: "Greeting", scenarios: [sc("new", "new", [{ phrase: "the name {string}", args: ['""'] }], [greet], [{ new_step: 'the greeting is "Hello, friend!"' }])] },
      tsLib
    );
    expect(r.ok).toBe(false);
    if (r.ok) return;
    expect(r.reason).toContain('the new step "the greeting is "Hello, friend!""');
    expect(r.reason).toContain(REWORD);
    expect(r.reason).not.toContain("use the library step");
  });

  it("M51zzp: the same only-new-step shape is told only to reword (Python keyed library)", () => {
    const r = checkProposal(
      { feature: "Greeting", scenarios: [sc("new", "new", [{ phrase: 'the name "{name}"', args: ["Ann"] }], [greet], [{ new_step: 'the greeting is "Hello, friend!"' }])] },
      pyLib,
      pyKeyed
    );
    expect(r.ok).toBe(false);
    if (r.ok) return;
    expect(r.reason).toContain(REWORD);
    expect(r.reason).not.toContain("use the library step");
  });

  it("M51zzp: two matched new steps in two scenarios are named in one rejection, with every match listed", () => {
    const r = checkProposal(
      {
        feature: "Greeting",
        scenarios: [
          sc("new", "new", [given], [greet], [{ new_step: 'the greeting is "Hello, friend!"' }]),
          sc("keeps_working", "keeps_working", [given], [greet], [{ new_step: 'the greeting is "Hello, Ken!"' }]),
        ],
      },
      tsLib
    );
    expect(r.ok).toBe(false);
    if (r.ok) return;
    expect(r.reason).toContain('Scenario "new": the new step "the greeting is "Hello, friend!"" matches the library step "the greeting is {string}".');
    expect(r.reason).toContain('Scenario "keeps_working": the new step "the greeting is "Hello, Ken!"" matches the library step "the greeting is {string}".');
    expect(r.reason).toContain(NEW_STEP_MATCHES_LIBRARY);
    expect(r.reason).toContain(REWORD);
    expect(r.libraryMatches?.length).toBe(2);
    expect(r.libraryMatch).toEqual({ step: 'the greeting is "Hello, friend!"', pattern: "the greeting is {string}" });
    expect(r.libraryMatches?.[0]).toEqual({ scenario: "new", step: 'the greeting is "Hello, friend!"', pattern: "the greeting is {string}" });
  });

  it("M51zzp: a matched new Then beside another genuinely new step keeps the either/or wording", () => {
    const r = checkProposal(
      { feature: "Greeting", scenarios: [sc("new", "new", [{ new_step: "a farewell" }], [greet], [{ new_step: 'the greeting is "Hello, Ann!"' }])] },
      tsLib
    );
    expect(r.ok).toBe(false);
    if (r.ok) return;
    expect(r.reason).toContain("either use the library step as");
    expect(r.reason).toContain("or word your new step differently so no library step matches it.");
  });
});
