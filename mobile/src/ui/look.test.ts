import { describe, it, expect } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { createMemoryStorage } from "../store/storagePort";
import { createAppModeStore } from "../store/appMode";
import { createAppModeController } from "./appMode";
import {
  CHAT_LOOK_SOURCES,
  chatLook,
  codingLook,
  lookFor,
  type Look,
} from "./look";

const srcDir = join(import.meta.dir, "..");

/** Direction D board values (FR59) plus Ken Code's two chosen reds. */
const DIRECTION_D_CODING = [
  "#0F766E", "#FFFFFF", "#5EEAD4", "#0A1214", "#4F6461", "#12201F", "#E2F1EE",
  "#1F3533", "#1A2B2A", "#10201E", "#F5C26B", "#F1F7F6", "#E6F2F0", "#DDE9E7",
  "#7A9592", "#E9EEED", "#5D716E", "#0B5A54", "#FF8A80", "#2A1517", "#C4B5FD",
].map((c) => c.toLowerCase());

/** The old GitHub-dark values: none may remain in the coding look. */
const GITHUB_DARK = [
  "#0d1117", "#7ee787", "#e6edf3", "#7d8590", "#21262d", "#30363d",
  "#79c0ff", "#ff7b72", "#e3b341", "#238636", "#161b22",
];

/** FR59 values of the Ken-GPT look, by role (the full table is in lookDirectionD.test.ts). */
const FR59_CHAT: Record<string, string> = {
  spinner: "#0F766E", background: "#FFFFFF", backgroundSubtle: "#F1F7F6",
  surface: "#FFFFFF", inputBackground: "#F1F7F6", text: "#10201E",
  textBody: "#10201E", textSecondary: "#4F6461", textFaint: "#5D716E",
  textMuted: "#5D716E", textHeading: "#4F6461", placeholder: "#5D716E",
  divider: "#DDE9E7", inputBorder: "#DDE9E7", border: "#DDE9E7",
  accent: "#0F766E", buttonPrimary: "#0F766E", onAccent: "#FFFFFF",
  danger: "#B42318", dangerFill: "#B42318", success: "#0F766E",
  deepResearchButton: "#0B5A54", secondaryButton: "#E9EEED",
  secondaryButtonText: "#10201E", userBubble: "#0F766E",
  userBubbleText: "#FFFFFF", assistantBubble: "#E6F2F0",
  codeBackground: "#F1F7F6", codeText: "#10201E",
  warningBackground: "#F1F7F6", warningBorder: "#F5C26B",
  warningText: "#0B5A54", errorBackground: "#FDECEC",
  segmentBorder: "#0F766E", segmentSelected: "#0F766E",
  segmentText: "#0F766E", segmentTextSelected: "#FFFFFF",
  headerTint: "#0F766E", stepAnd: "#6D28D9",
};

/** Roles added after the M27c inventory; each is in the FR59 table. */
const ROLES_ADDED_AFTER_INVENTORY = ["userBubbleText", "stepAnd"];

function norm(c: string): string {
  const v = c.toLowerCase();
  if (v === "#fff") return "#ffffff";
  return v;
}

function colourValues(look: Look): string[] {
  const { fontFamily, ...colours } = look;
  void fontFamily;
  return Object.values(colours) as string[];
}

describe("coding look (M27c-AC1)", () => {
  it("has a near-black background", () => {
    expect(codingLook("ios").background).toBe("#0A1214");
  });

  it("uses the built-in monospace font of each platform", () => {
    expect(codingLook("ios").fontFamily).toBe("Menlo");
    expect(codingLook("android").fontFamily).toBe("monospace");
  });

  it("carries Aqua, Amber and its red as role values", () => {
    const values = colourValues(codingLook("ios")).map(norm);
    for (const c of ["#5eead4", "#f5c26b", "#ff8a80"]) {
      expect(values).toContain(c);
    }
  });

  it("uses only Direction D board values plus its chosen reds, and no GitHub-dark value", () => {
    for (const os of ["ios", "android"]) {
      for (const v of colourValues(codingLook(os))) {
        expect(DIRECTION_D_CODING).toContain(norm(v));
        expect(GITHUB_DARK).not.toContain(norm(v));
      }
    }
  });

  it("references no bundled or custom font", () => {
    const src = readFileSync(join(import.meta.dir, "look.ts"), "utf-8");
    expect(src).not.toMatch(/expo-font|useFonts|\.ttf|\.otf/);
  });
});

describe("chat look (M27c-AC1)", () => {
  it("uses the system font", () => {
    expect(chatLook.fontFamily).toBeUndefined();
  });

  it("every inventory role is a role of the Ken-GPT look with its FR59 value", () => {
    expect(CHAT_LOOK_SOURCES.length).toBe(89);
    for (const entry of CHAT_LOOK_SOURCES) {
      expect(Object.keys(chatLook)).toContain(entry.role);
      expect(chatLook[entry.role]).toBe(FR59_CHAT[entry.role]!);
    }
  });

  it("every colour role of the look appears in the inventory", () => {
    const used = new Set(CHAT_LOOK_SOURCES.map((e) => e.role));
    for (const role of Object.keys(chatLook)) {
      if (role === "fontFamily") continue;
      if (ROLES_ADDED_AFTER_INVENTORY.includes(role)) {
        expect(FR59_CHAT[role]).toBeDefined();
        expect(chatLook[role as keyof Look]).toBe(FR59_CHAT[role]!);
        continue;
      }
      expect(used.has(role as never)).toBe(true);
    }
  });

  it("every colour literal still in the screens is a chat look value", () => {
    const files = [
      "app/models.tsx",
      "app/conversations.tsx",
      "app/chat.tsx",
      "app/settings.tsx",
      "app/_layout.tsx",
      "ui/useAppMode.tsx",
      "ui/MarkdownText.tsx",
      "ui/SourceList.tsx",
    ];
    const known = new Set(colourValues(chatLook).map(norm));
    for (const f of files) {
      const text = readFileSync(join(srcDir, f), "utf-8");
      for (const m of text.match(/#[0-9a-fA-F]{3,8}\b/g) ?? []) {
        expect(known.has(norm(m))).toBe(true);
      }
    }
  });

  it("the inventory covers the colour literals of the baseline screens", () => {
    // Fixed record of the baseline literal set (hex values used by the 8 files).
    const baseline = [
      "#007AFF", "#fff", "#eee", "#000", "#666", "#999", "#ff3b30", "#34c759",
      "#f5f5f5", "#333", "#ddd", "#e0e0e0", "#f0f0f0", "#fff9e6", "#ffa500",
      "#ff6b00", "#888", "#ffe6e6", "#5856D6", "#555", "#ccc",
    ];
    const recorded = new Set(CHAT_LOOK_SOURCES.map((e) => norm(e.value)));
    for (const b of baseline) expect(recorded.has(norm(b))).toBe(true);
  });
});

describe("lookFor", () => {
  it("chat mode gets the chat look on both platforms", () => {
    expect(lookFor("chat", "ios")).toBe(chatLook);
    expect(lookFor("chat", "android")).toBe(chatLook);
  });

  it("coding mode gets the terminal look", () => {
    expect(lookFor("coding", "ios")).toEqual(codingLook("ios"));
    expect(lookFor("coding", "android")).toEqual(codingLook("android"));
  });

  it("flipping coding to chat gives the chat look again", async () => {
    const storage = createMemoryStorage();
    const controller = createAppModeController(createAppModeStore(storage));
    await controller.init();
    await controller.flip();
    expect(lookFor(controller.getMode(), "ios")).toEqual(codingLook("ios"));
    await controller.flip();
    expect(lookFor(controller.getMode(), "ios")).toBe(chatLook);
  });
});
