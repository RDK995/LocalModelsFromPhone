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

/** The variation-3 palette (plus #161b22, the raised surface the mockup lacks). */
const VARIATION_3 = [
  "#0d1117",
  "#7ee787",
  "#e6edf3",
  "#7d8590",
  "#21262d",
  "#30363d",
  "#79c0ff",
  "#ff7b72",
  "#e3b341",
  "#238636",
  "#ffffff",
  "#161b22",
];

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
    expect(codingLook("ios").background).toBe("#0d1117");
  });

  it("uses the built-in monospace font of each platform", () => {
    expect(codingLook("ios").fontFamily).toBe("Menlo");
    expect(codingLook("android").fontFamily).toBe("monospace");
  });

  it("carries the variation-3 green, blue, yellow and red as role values", () => {
    const values = colourValues(codingLook("ios")).map(norm);
    for (const c of ["#7ee787", "#79c0ff", "#e3b341", "#ff7b72"]) {
      expect(values).toContain(c);
    }
  });

  it("uses only variation-3 colours", () => {
    for (const os of ["ios", "android"]) {
      for (const v of colourValues(codingLook(os))) {
        expect(VARIATION_3).toContain(norm(v));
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

  it("every inventory entry equals the literal recorded for it", () => {
    expect(CHAT_LOOK_SOURCES.length).toBe(89);
    for (const entry of CHAT_LOOK_SOURCES) {
      expect(chatLook[entry.role]).toBe(entry.value);
    }
  });

  it("every colour role of the look appears in the inventory", () => {
    const used = new Set(CHAT_LOOK_SOURCES.map((e) => e.role));
    for (const role of Object.keys(chatLook)) {
      if (role === "fontFamily") continue;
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
