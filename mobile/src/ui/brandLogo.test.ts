import { describe, it, expect } from "bun:test";
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import {
  BRAND_LOGOS,
  logoBackgroundLayout,
  logoSegmentLayouts,
  modeName,
  screenTitle,
  type LogoSpec,
} from "./brandLogo";

const srcDir = join(import.meta.dir, "..");
const mobileDir = join(srcDir, "..");
const read = (rel: string) => readFileSync(join(srcDir, rel), "utf8");

/** Distance from a point to the infinite line through a segment. */
function distanceToLine(spec: LogoSpec, segIndex: number, px: number, py: number): number {
  const { x1, y1, x2, y2 } = spec.segments[segIndex];
  const dx = x2 - x1;
  const dy = y2 - y1;
  return Math.abs(dy * px - dx * py + x2 * y1 - y2 * x1) / Math.hypot(dx, dy);
}

function walk(dir: string, out: string[] = []): string[] {
  for (const name of readdirSync(dir)) {
    if (name === "node_modules") continue;
    const p = join(dir, name);
    if (statSync(p).isDirectory()) walk(p, out);
    else out.push(p);
  }
  return out;
}

describe("Direction D specs (M31-AC2)", () => {
  it("Ken-GPT is a white joined chevron K on a #0F766E rounded square", () => {
    expect(BRAND_LOGOS.chat).toEqual({
      background: "#0F766E",
      edge: null,
      rx: 28,
      stroke: "#FFFFFF",
      strokeWidth: 13,
      segments: [
        { x1: 38, y1: 30, x2: 38, y2: 90 },
        { x1: 84, y1: 30, x2: 48, y2: 60 },
        { x1: 48, y1: 60, x2: 84, y2: 90 },
      ],
    });
  });

  it('Ken Code is "|<" in #5EEAD4 on #12201F with a #1F3533 edge', () => {
    expect(BRAND_LOGOS.coding).toEqual({
      background: "#12201F",
      edge: { color: "#1F3533", width: 2 },
      rx: 27,
      stroke: "#5EEAD4",
      strokeWidth: 13,
      segments: [
        { x1: 34, y1: 30, x2: 34, y2: 90 },
        { x1: 88, y1: 30, x2: 60, y2: 60 },
        { x1: 60, y1: 60, x2: 88, y2: 90 },
      ],
    });
  });

  it("Ken-GPT stem and chevron vertex are joined; Ken Code's are apart", () => {
    const chat = BRAND_LOGOS.chat;
    const coding = BRAND_LOGOS.coding;
    expect(distanceToLine(chat, 0, chat.segments[1].x2, chat.segments[1].y2)).toBeLessThanOrEqual(
      chat.strokeWidth
    );
    expect(distanceToLine(coding, 0, coding.segments[1].x2, coding.segments[1].y2)).toBeGreaterThan(
      coding.strokeWidth
    );
  });
});

describe("layout math", () => {
  it("a vertical stem at size 120 is a 73 x 13 bar rotated 90 degrees", () => {
    const [stem] = logoSegmentLayouts(BRAND_LOGOS.chat, 120);
    expect(stem.width).toBeCloseTo(73);
    expect(stem.height).toBeCloseTo(13);
    expect(stem.rotateDeg).toBeCloseTo(90);
    expect(stem.borderRadius).toBeCloseTo(6.5);
    // centred on the midpoint (38, 60)
    expect(stem.left + stem.width / 2).toBeCloseTo(38);
    expect(stem.top + stem.height / 2).toBeCloseTo(60);
  });

  it("scales with size", () => {
    const [stem] = logoSegmentLayouts(BRAND_LOGOS.chat, 60);
    expect(stem.width).toBeCloseTo(36.5);
    expect(stem.height).toBeCloseTo(6.5);
  });

  it("chevron arms rotate to their segment angle", () => {
    const [, upper, lower] = logoSegmentLayouts(BRAND_LOGOS.chat, 120);
    expect(upper.rotateDeg).toBeCloseTo((Math.atan2(30, -36) * 180) / Math.PI);
    expect(lower.rotateDeg).toBeCloseTo((Math.atan2(30, 36) * 180) / Math.PI);
    expect(upper.width).toBeCloseTo(Math.hypot(36, 30) + 13);
  });

  it("background radius and edge scale; Ken-GPT has no edge", () => {
    expect(logoBackgroundLayout(BRAND_LOGOS.chat, 120)).toEqual({ borderRadius: 28, borderWidth: 0 });
    expect(logoBackgroundLayout(BRAND_LOGOS.coding, 60)).toEqual({ borderRadius: 14, borderWidth: 1 });
  });
});

describe("names and titles", () => {
  it("names the modes", () => {
    expect(modeName("chat")).toBe("Ken-GPT");
    expect(modeName("coding")).toBe("Ken Code");
  });

  it("screen titles", () => {
    expect(screenTitle("conversations", "chat")).toBe("Ken-GPT");
    expect(screenTitle("chat", "coding")).toBe("Ken Code");
    expect(screenTitle("models", "coding")).toBe("Models");
    expect(screenTitle("models", "chat")).toBe("Models");
  });
});

describe("structure (M31-AC1, AC2)", () => {
  it("the switch is Ken-GPT | Ken Code with a logo on each side", () => {
    const src = read("ui/useAppMode.tsx");
    expect(src).toContain('label: modeName("chat")');
    expect(src).toContain('label: modeName("coding")');
    expect(src).toMatch(/<BrandLogo mode=\{option\.value\}/);
  });

  it("no old mode names remain in source", () => {
    const old = [
      ["Chat", "Coding"].join(" | "),
      ["CODING", "MODE"].join(" "),
      `label: "${"Chat"}"`,
      `label: "${"Coding"}"`,
    ];
    for (const file of walk(srcDir).filter((f) => /\.(ts|tsx)$/.test(f))) {
      const text = readFileSync(file, "utf8");
      for (const s of old) expect(text.includes(s) ? file : null).toBeNull();
    }
  });

  it("models, conversations and chat show the current mode's logo", () => {
    expect(read("app/_layout.tsx")).toMatch(/<BrandHeaderTitle screen="models" mode=\{mode\}/);
    expect(read("app/conversations.tsx")).toMatch(/<BrandHeaderTitle screen="conversations" mode=\{mode\}/);
    expect(read("app/chat.tsx")).toMatch(/<BrandHeaderTitle screen="chat" mode=\{mode\}/);
    expect(read("ui/BrandHeaderTitle.tsx")).toContain("<BrandLogo mode={mode}");
  });

  it("BrandLogo imports only react, react-native and ./brandLogo, with no network", () => {
    const src = read("ui/BrandLogoView.tsx");
    const imports = [...src.matchAll(/from "([^"]+)"/g)].map((m) => m[1]);
    for (const i of imports) {
      expect(["react", "react-native", "./brandLogo", "@/ui/appMode"]).toContain(i);
    }
    expect(src).not.toMatch(/fetch|<Image|uri|https?:/);
  });

  it("no svg or font dependency, and no font files", () => {
    const pkg = readFileSync(join(mobileDir, "package.json"), "utf8");
    expect(pkg).not.toContain("react-native-svg");
    expect(pkg).not.toContain("expo-font");
    const files = [...walk(join(mobileDir, "src")), ...walk(join(mobileDir, "assets"))];
    expect(files.filter((f) => /\.(ttf|otf)$/i.test(f))).toEqual([]);
  });
});
