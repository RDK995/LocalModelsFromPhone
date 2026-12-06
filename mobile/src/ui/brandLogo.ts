/**
 * Ken-GPT / Ken Code brand data (FR57/FR58, M31). Pure data plus pure layout
 * math, no react-native import, so bun tests and the app-icon script (M31-T2)
 * can both import it. The geometry is the Direction D board's SVG, verbatim
 * (.harness/design/ken-brand-direction-d.dc.html), in a 0 0 120 120 box.
 *
 * Stable exports: LOGO_BOX, BRAND_LOGOS, modeName, screenTitle,
 * logoBackgroundLayout, logoSegmentLayouts.
 */

import type { AppMode } from "@/ui/appMode";

/** Side of the square the artwork is drawn in (the SVG viewBox). */
export const LOGO_BOX = 120;

export interface LogoSegment {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
}

export interface LogoSpec {
  /** Rounded-square fill. */
  background: string;
  /** Edge drawn centred on the rect's outline (SVG stroke), or null for none. */
  edge: { color: string; width: number } | null;
  /** Corner radius `rx` of the SVG rect, in the 120 box. */
  rx: number;
  /** Colour of the K / "|<" strokes. */
  stroke: string;
  /** Stroke width; every segment has round caps and joins. */
  strokeWidth: number;
  /** Stroke segments in the 120 box. */
  segments: LogoSegment[];
}

export const BRAND_LOGOS: Record<AppMode, LogoSpec> = {
  // Joined chevron K: the stem and the chevron's vertex overlap.
  chat: {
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
  },
  // "|<": the stem and the chevron stand apart.
  coding: {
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
  },
};

export function modeName(mode: AppMode): string {
  return mode === "coding" ? "Ken Code" : "Ken-GPT";
}

export type BrandScreen = "models" | "conversations" | "chat";

/** Header title: the mode's name on conversations and chat; models keeps "Models". */
export function screenTitle(screen: BrandScreen, mode: AppMode): string {
  return screen === "models" ? "Models" : modeName(mode);
}

export interface SegmentLayout {
  left: number;
  top: number;
  width: number;
  height: number;
  /** Clockwise degrees (screen coordinates, y down), as RN `rotate`. */
  rotateDeg: number;
  borderRadius: number;
}

/** One bar per stroke segment: length + strokeWidth long (round caps), centred on the segment midpoint, rotated to its angle. */
export function logoSegmentLayouts(spec: LogoSpec, size: number): SegmentLayout[] {
  const s = size / LOGO_BOX;
  const height = spec.strokeWidth * s;
  return spec.segments.map(({ x1, y1, x2, y2 }) => {
    const dx = x2 - x1;
    const dy = y2 - y1;
    const width = Math.hypot(dx, dy) * s + height;
    const cx = ((x1 + x2) / 2) * s;
    const cy = ((y1 + y2) / 2) * s;
    return {
      left: cx - width / 2,
      top: cy - height / 2,
      width,
      height,
      rotateDeg: (Math.atan2(dy, dx) * 180) / Math.PI,
      borderRadius: height / 2,
    };
  });
}

/** Rounded square at `size` px; the edge is an inner border, so the outer radius is rx plus half the edge. */
export function logoBackgroundLayout(
  spec: LogoSpec,
  size: number
): { borderRadius: number; borderWidth: number } {
  const s = size / LOGO_BOX;
  const edge = spec.edge?.width ?? 0;
  return { borderRadius: (spec.rx + edge / 2) * s, borderWidth: edge * s };
}
