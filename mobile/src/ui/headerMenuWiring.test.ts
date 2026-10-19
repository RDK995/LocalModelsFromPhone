/**
 * M51zu (FR85): the conversations list and the chat screen show one ☰ button
 * that opens a drop-down menu (ui/HeaderMenuView.tsx) instead of a row of links.
 * Checked on comment-stripped source text because .tsx is not bun-importable.
 */

import { describe, it, expect } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";

function code(rel: string): string {
  return readFileSync(join(import.meta.dir, "..", rel), "utf8")
    .replace(/\/\*[\s\S]*?\*\//g, "")
    .replace(/(^|\s)\/\/.*$/gm, "$1");
}

function count(s: string, needle: string): number {
  return s.split(needle).length - 1;
}

describe("M51zu-AC3: screens use the ☰ menu, not a link row", () => {
  for (const screen of ["conversations", "chat"] as const) {
    const s = code(`app/${screen}.tsx`);
    it(`M51zu-AC3: ${screen}.tsx renders exactly one HeaderMenu`, () => {
      expect(count(s, "<HeaderMenu ")).toBe(1);
      expect(s.includes(`<HeaderMenu screen="${screen}" mode={mode} />`)).toBe(true);
    });
    it(`M51zu-AC3: ${screen}.tsx has no old link row`, () => {
      for (const banned of ["headerLinks", "styles.headerLink", "settingsButton"]) {
        expect(s.includes(banned)).toBe(false);
      }
      for (const text of [">Projects<", ">Jobs<", ">Models<", ">Settings<", ">Conversations<"]) {
        expect(s.includes(text)).toBe(false);
      }
    });
    it(`M51zu-AC3: ${screen}.tsx keeps its BrandHeaderTitle`, () => {
      expect(s.includes(`<BrandHeaderTitle screen="${screen}" mode={mode} />`)).toBe(true);
    });
  }

  it("M51zu-AC3: HeaderMenuView.tsx has one ☰ button and takes items from headerMenuItems", () => {
    const s = code("ui/HeaderMenuView.tsx");
    expect(count(s, "testID=\"header-menu-button\"")).toBe(1);
    expect(count(s, "☰")).toBe(1);
    expect(s.includes("headerMenuItems(screen, mode)")).toBe(true);
  });
});

describe("M51zu-AC2: HeaderMenu wiring", () => {
  const s = code("ui/HeaderMenuView.tsx");
  it("M51zu-AC2: item press selects and navigates with router.push", () => {
    expect(s.includes("testID={item.testID}")).toBe(true);
    expect(/testID=\{item\.testID\}[\s\S]*?onPress=\{\(\) => setMenu\(selectMenuItem\(menu, item, \(route\) => router\.push\(/.test(s)).toBe(true);
  });
  it("M51zu-AC2: backdrop press dismisses and never navigates", () => {
    expect(count(s, "testID=\"header-menu-backdrop\"")).toBe(1);
    const backdrop = s.slice(s.indexOf("testID=\"header-menu-backdrop\""));
    const onPress = backdrop.match(/onPress=\{([^}]*)\}/);
    expect(onPress?.[1]).toBe("() => setMenu(dismissMenu(menu))");
  });
  it("M51zu-AC2: the ☰ button toggles", () => {
    const button = s.slice(s.indexOf("testID=\"header-menu-button\""), s.indexOf("☰"));
    expect(button.includes("accessibilityLabel=\"Menu\"")).toBe(true);
    expect(button.includes("onPress={() => setMenu(toggleMenu(menu))}")).toBe(true);
  });
  it("M51zu-AC2: the Modal is shown from the menu state and closes on request", () => {
    expect(/<Modal\s+transparent\s+visible=\{menu\.open\}\s+onRequestClose=\{\(\) => setMenu\(dismissMenu\(menu\)\)\}/.test(s)).toBe(true);
    expect(s.includes("useState<HeaderMenuState>(closedMenu)")).toBe(true);
    expect(s.includes("useRouter()")).toBe(true);
  });
});
