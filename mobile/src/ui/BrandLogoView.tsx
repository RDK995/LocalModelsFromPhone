/**
 * A mode's logo drawn from bundled geometry (brandLogo.ts) with plain Views:
 * no image file, no network, no native module. (M31, FR57/FR58)
 */

import React from "react";
import { View } from "react-native";
import type { AppMode } from "@/ui/appMode";
import { BRAND_LOGOS, logoBackgroundLayout, logoSegmentLayouts } from "./brandLogo";

export function BrandLogo({ mode, size }: { mode: AppMode; size: number }) {
  const spec = BRAND_LOGOS[mode];
  const background = logoBackgroundLayout(spec, size);
  return (
    <View
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={{
        width: size,
        height: size,
        backgroundColor: spec.background,
        borderColor: spec.edge?.color,
        borderRadius: background.borderRadius,
        borderWidth: background.borderWidth,
        overflow: "hidden",
      }}
    >
      {logoSegmentLayouts(spec, size).map((seg, index) => (
        <View
          key={index}
          style={{
            position: "absolute",
            // The parent's border insets absolutely positioned children.
            left: seg.left - background.borderWidth,
            top: seg.top - background.borderWidth,
            width: seg.width,
            height: seg.height,
            borderRadius: seg.borderRadius,
            backgroundColor: spec.stroke,
            transform: [{ rotate: `${seg.rotateDeg}deg` }],
          }}
        />
      ))}
    </View>
  );
}
