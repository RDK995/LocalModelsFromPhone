/**
 * Header title: the current mode's logo beside the screen's title (M31).
 */

import React from "react";
import { StyleSheet, Text, View } from "react-native";
import type { AppMode } from "@/ui/appMode";
import { BrandLogo } from "./BrandLogoView";
import { screenTitle, type BrandScreen } from "./brandLogo";
import { useLook } from "./useLook";

export function BrandHeaderTitle({ screen, mode }: { screen: BrandScreen; mode: AppMode }) {
  const look = useLook();
  return (
    <View style={styles.row}>
      <BrandLogo mode={mode} size={22} />
      <Text style={[styles.title, { color: look.text, fontFamily: look.fontFamily }]}>
        {screenTitle(screen, mode)}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: "row", alignItems: "center" },
  title: { fontSize: 17, fontWeight: "600", marginLeft: 8 },
});
