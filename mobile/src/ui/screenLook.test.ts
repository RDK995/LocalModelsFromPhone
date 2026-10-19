import { describe, it, expect } from "bun:test";
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import { createMemoryStorage } from "../store/storagePort";
import { createAppModeStore, type AppMode } from "../store/appMode";
import { createAppModeBinding, createAppModeController } from "./appMode";
import { chatLook, codingLook, lookFor } from "./look";

const srcDir = join(import.meta.dir, "..");

/** Files that must take every colour and font from the current look. */
const LOOK_FILES = [
  "app/models.tsx",
  "ui/HeaderMenuView.tsx",
  "app/conversations.tsx",
  "app/settings.tsx",
  "app/_layout.tsx",
  "ui/useAppMode.tsx",
  "ui/useLook.tsx",
  "app/chat.tsx",
  "ui/MarkdownText.tsx",
  "ui/SourceList.tsx",
  "app/setup.tsx",
  "app/projects.tsx",
  "app/jobs.tsx",
  "app/job/[id].tsx",
];

function stripComments(source: string): string {
  return source
    .replace(/\/\*[\s\S]*?\*\//g, "")
    .replace(/(^|\s)\/\/.*$/gm, "$1");
}

function code(file: string): string {
  return stripComments(readFileSync(join(srcDir, file), "utf8"));
}

const NAMED_COLOURS = [
  "white", "black", "red", "green", "blue", "gray", "grey", "yellow",
  "orange", "purple", "pink", "brown", "cyan", "magenta", "transparent",
];

describe("screens take colours and font from the look (M27c-AC2)", () => {
  for (const file of LOOK_FILES) {
    describe(file, () => {
      const src = code(file);

      it("has no hex or rgb colour literal", () => {
        expect(src.match(/#[0-9a-fA-F]{3,8}\b/g)).toBeNull();
        expect(src.match(/\brgba?\(/g)).toBeNull();
      });

      it("has no named colour string", () => {
        for (const name of NAMED_COLOURS) {
          expect(src.includes(`"${name}"`)).toBe(false);
          expect(src.includes(`'${name}'`)).toBe(false);
        }
      });

      it("has no fontFamily string literal", () => {
        expect(src.match(/fontFamily\s*:\s*["'`]/)).toBeNull();
      });

      if (file !== "ui/useLook.tsx") {
        it("uses the look, and its font wherever Text or a header title renders", () => {
          // useAppMode.tsx cannot import useLook (useLook imports it), so its ModeSwitch calls lookFor(mode, ...) directly.
          expect(
            src.includes("useLook()") ||
              (file === "ui/useAppMode.tsx" && src.includes("lookFor(mode,"))
          ).toBe(true);
          if (/<Text\b/.test(src) || file === "app/_layout.tsx") {
            expect(src.includes("look.fontFamily")).toBe(true);
          }
        });
      }
    });
  }

  it("useLook derives the look from useAppMode() and lookFor(", () => {
    const src = code("ui/useLook.tsx");
    expect(src.includes("useAppMode()")).toBe(true);
    expect(src.includes("lookFor(")).toBe(true);
  });

  it("adds no setting to choose a look", () => {
    const settings = code("app/settings.tsx");
    expect(settings.includes("lookFor")).toBe(false);
    expect(/\b(chatLook|codingLook)\b/.test(settings)).toBe(false);
    const lookSrc = code("ui/look.ts");
    expect(/export\s+(async\s+)?function\s+set\w*/.test(lookSrc)).toBe(false);
    expect(/export\s+(const|let)\s+\w*(store|setter|set)\w*/i.test(lookSrc)).toBe(false);
    // no file chooses a look other than through lookFor(mode)
    const offenders: string[] = [];
    const walk = (dir: string) => {
      for (const name of readdirSync(dir)) {
        const p = join(dir, name);
        if (statSync(p).isDirectory()) walk(p);
        else if (/\.tsx?$/.test(name) && !name.endsWith(".test.ts") && /(Look|look)(Choice|Setting|Preference)/.test(readFileSync(p, "utf8")))
          offenders.push(p);
      }
    };
    walk(srcDir);
    expect(offenders).toEqual([]);
  });
});

describe("the screens' look follows the real mode", () => {
  it("a mount after flipping to coding gets the coding look, and after flipping back, chat's", async () => {
    const controller = createAppModeController(createAppModeStore(createMemoryStorage()));
    const binding = createAppModeBinding(controller);
    const seen: AppMode[] = [];
    const off = binding.mount((m) => seen.push(m));
    await new Promise((r) => setTimeout(r, 0)); // let the persisted mode load
    await controller.flip();
    expect(lookFor(binding.current(), "ios")).toEqual(codingLook("ios"));
    expect(lookFor(seen[seen.length - 1]!, "ios")).toEqual(codingLook("ios"));
    await controller.flip();
    expect(lookFor(binding.current(), "ios")).toBe(chatLook);
    expect(lookFor(seen[seen.length - 1]!, "ios")).toBe(chatLook);
    off();
  });
});
