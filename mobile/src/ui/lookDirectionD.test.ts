import { describe, it, expect } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { chatLook, codingLook, type Look } from "./look";
import { contrastRatio } from "./contrast";
import { contextFigureColor } from "./contextFigure";

type Role = Exclude<keyof Look, "fontFamily">;

/** FR59 role table: [Ken-GPT, Ken Code]. */
const TABLE: Record<Role, [string, string]> = {
  spinner: ["#0F766E", "#5EEAD4"],
  background: ["#FFFFFF", "#0A1214"],
  backgroundSubtle: ["#F1F7F6", "#0A1214"],
  surface: ["#FFFFFF", "#12201F"],
  inputBackground: ["#F1F7F6", "#12201F"],
  text: ["#10201E", "#E2F1EE"],
  textBody: ["#10201E", "#E2F1EE"],
  textSecondary: ["#4F6461", "#7A9592"],
  textFaint: ["#5D716E", "#7A9592"],
  textMuted: ["#5D716E", "#7A9592"],
  textHeading: ["#4F6461", "#7A9592"],
  placeholder: ["#5D716E", "#7A9592"],
  divider: ["#DDE9E7", "#1A2B2A"],
  inputBorder: ["#DDE9E7", "#1F3533"],
  border: ["#DDE9E7", "#1F3533"],
  accent: ["#0F766E", "#5EEAD4"],
  buttonPrimary: ["#0F766E", "#5EEAD4"],
  onAccent: ["#FFFFFF", "#0A1214"],
  danger: ["#B42318", "#FF8A80"],
  dangerFill: ["#B42318", "#FF8A80"],
  success: ["#0F766E", "#5EEAD4"],
  deepResearchButton: ["#0B5A54", "#5EEAD4"],
  secondaryButton: ["#E9EEED", "#1F3533"],
  secondaryButtonText: ["#10201E", "#E2F1EE"],
  userBubble: ["#0F766E", "#12201F"],
  userBubbleText: ["#FFFFFF", "#E2F1EE"],
  assistantBubble: ["#E6F2F0", "#12201F"],
  codeBackground: ["#F1F7F6", "#12201F"],
  codeText: ["#10201E", "#E2F1EE"],
  warningBackground: ["#F1F7F6", "#12201F"],
  warningBorder: ["#F5C26B", "#F5C26B"],
  warningText: ["#0B5A54", "#F5C26B"],
  errorBackground: ["#FDECEC", "#2A1517"],
  segmentBorder: ["#0F766E", "#1F3533"],
  segmentSelected: ["#0F766E", "#5EEAD4"],
  segmentText: ["#0F766E", "#5EEAD4"],
  segmentTextSelected: ["#FFFFFF", "#0A1214"],
  headerTint: ["#0F766E", "#5EEAD4"],
  stepAnd: ["#6D28D9", "#C4B5FD"],
};

const BOARD = [
  "#0F766E", "#FFFFFF", "#5EEAD4", "#0A1214", "#4F6461", "#12201F", "#E2F1EE",
  "#1F3533", "#1A2B2A", "#10201E", "#F5C26B", "#F1F7F6", "#E6F2F0", "#DDE9E7",
  "#7A9592", "#E9EEED", "#5D716E", "#0B5A54", "#6D28D9", "#C4B5FD",
];
const GITHUB_DARK = [
  "#0d1117", "#7ee787", "#e6edf3", "#7d8590", "#21262d", "#30363d",
  "#79c0ff", "#ff7b72", "#e3b341", "#238636", "#161b22",
];

function colours(look: Look): Record<string, string> {
  const { fontFamily, ...rest } = look;
  void fontFamily;
  return rest;
}

const LOOKS: [string, Look, 0 | 1, string[]][] = [
  ["Ken-GPT", chatLook, 0, ["#B42318", "#FDECEC"]],
  ["Ken Code ios", codingLook("ios"), 1, ["#FF8A80", "#2A1517"]],
  ["Ken Code android", codingLook("android"), 1, ["#FF8A80", "#2A1517"]],
];

describe("Direction D values (M32-AC1, M32-AC2)", () => {
  for (const [name, look, idx, reds] of LOOKS) {
    it(`${name}: every role equals the FR59 table value and the table covers every role`, () => {
      const actual = colours(look);
      expect(Object.keys(actual).sort()).toEqual(Object.keys(TABLE).sort());
      for (const role of Object.keys(TABLE) as Role[]) {
        expect(actual[role]).toBe(TABLE[role][idx]);
      }
    });

    it(`${name}: only board values plus its chosen reds`, () => {
      for (const v of Object.values(colours(look))) {
        expect([...BOARD, ...reds]).toContain(v);
      }
    });
  }

  it("Ken Code has no GitHub-dark value", () => {
    for (const os of ["ios", "android"]) {
      for (const v of Object.values(colours(codingLook(os)))) {
        expect(GITHUB_DARK).not.toContain(v.toLowerCase());
      }
    }
  });

  it("fonts are unchanged (M32-AC4)", () => {
    expect(chatLook.fontFamily).toBeUndefined();
    expect(codingLook("ios").fontFamily).toBe("Menlo");
    expect(codingLook("android").fontFamily).toBe("monospace");
  });
});

const PAIRS: [Role, Role][] = [
  ...(["text", "textBody", "textSecondary", "textFaint", "textMuted", "textHeading", "accent",
    "success", "danger", "warningText", "headerTint", "segmentText"] as Role[]).map(
    (r): [Role, Role] => [r, "background"]
  ),
  ["text", "backgroundSubtle"], ["textBody", "backgroundSubtle"],
  ["text", "surface"], ["placeholder", "surface"],
  ["text", "inputBackground"], ["placeholder", "inputBackground"],
  ["text", "assistantBubble"], ["textSecondary", "assistantBubble"],
  ["textMuted", "assistantBubble"], ["textHeading", "assistantBubble"],
  ["accent", "assistantBubble"],
  ["userBubbleText", "userBubble"],
  ["onAccent", "buttonPrimary"], ["onAccent", "dangerFill"], ["onAccent", "deepResearchButton"],
  ["secondaryButtonText", "secondaryButton"],
  ["segmentTextSelected", "segmentSelected"],
  ["codeText", "codeBackground"], ["text", "codeBackground"],
  ["warningText", "warningBackground"], ["textBody", "warningBackground"],
  ["danger", "errorBackground"],
];

describe("WCAG contrast (M32-AC3)", () => {
  it("contrast function sanity", () => {
    expect(contrastRatio("#FFFFFF", "#000000")).toBeCloseTo(21, 5);
    expect(contrastRatio("#777777", "#777777")).toBeCloseTo(1, 5);
  });

  for (const [name, look] of LOOKS) {
    for (const [fg, bg] of PAIRS) {
      it(`${name}: ${fg} on ${bg} >= 4.5`, () => {
        const l = colours(look);
        expect(contrastRatio(l[fg]!, l[bg]!)).toBeGreaterThanOrEqual(4.5);
      });
    }
    it(`${name}: context figure colours >= 4.5 on background`, () => {
      for (const used of [95, 10]) {
        const c = contextFigureColor({ used, size: 100 }, look);
        expect(contrastRatio(c, look.background)).toBeGreaterThanOrEqual(4.5);
      }
    });
  }
});

describe("screens take the colours (M32-AC3)", () => {
  const src = (f: string) => readFileSync(join(import.meta.dir, "..", f), "utf-8");

  it("chat.tsx draws the user's own message text in look.userBubbleText", () => {
    const s = src("app/chat.tsx");
    expect(s).toMatch(/userMessageText:\s*\[[^\]]*look\.userBubbleText/);
    expect(s).toContain("styles.userMessageText");
  });

  it("_layout.tsx sets header and content colours from the look in both modes", () => {
    const s = src("app/_layout.tsx");
    expect(s).not.toContain("codingOptions");
    expect(s).not.toMatch(/mode === "coding"\s*\?\s*\{/);
    expect(s).toMatch(/headerStyle:\s*\{\s*backgroundColor:\s*look\.background/);
    expect(s).toMatch(/headerTitleStyle:\s*\{\s*color:\s*look\.text/);
    expect(s).toMatch(/contentStyle:\s*\{\s*backgroundColor:\s*look\.background/);
  });
});
