/**
 * FR85 (M51zu): the ☰ header menu. One small button in the header opens a
 * drop-down list of the screen's links, so the header never overflows the
 * phone's width. The items and the open / close / select transitions live in
 * the pure module ./headerMenu. Named HeaderMenuView so it never collides with
 * headerMenu.ts on a case-insensitive file system (like BrandLogoView.tsx).
 */

import React, { useState } from "react";
import { Modal, Pressable, StyleSheet, Text, TouchableOpacity, View } from "react-native";
import { useRouter } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import type { AppMode } from "./appMode";
import {
  closedMenu,
  dismissMenu,
  headerMenuItems,
  selectMenuItem,
  toggleMenu,
} from "./headerMenu";
import type { HeaderMenuState } from "./headerMenu";
import { useLook } from "./useLook";

const HEADER_HEIGHT = 52;

export function HeaderMenu({ screen, mode }: { screen: "conversations" | "chat"; mode: AppMode }) {
  const look = useLook();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const [menu, setMenu] = useState<HeaderMenuState>(closedMenu);
  const font = { fontFamily: look.fontFamily };

  return (
    <>
      <TouchableOpacity
        testID="header-menu-button"
        accessibilityLabel="Menu"
        onPress={() => setMenu(toggleMenu(menu))}
        style={styles.button}
      >
        <Text style={[styles.buttonText, font, { color: look.accent }]}>☰</Text>
      </TouchableOpacity>
      <Modal transparent visible={menu.open} onRequestClose={() => setMenu(dismissMenu(menu))}>
        <Pressable
          testID="header-menu-backdrop"
          style={styles.backdrop}
          onPress={() => setMenu(dismissMenu(menu))}
        >
          <View
            style={[
              styles.panel,
              { top: insets.top + HEADER_HEIGHT, backgroundColor: look.surface, borderColor: look.border },
            ]}
          >
            {headerMenuItems(screen, mode).map((item) => (
              <TouchableOpacity
                key={item.testID}
                testID={item.testID}
                style={styles.item}
                onPress={() => setMenu(selectMenuItem(menu, item, (route) => router.push(route as never)))}
              >
                <Text style={[styles.itemText, font, { color: look.text }]}>{item.label}</Text>
              </TouchableOpacity>
            ))}
          </View>
        </Pressable>
      </Modal>
    </>
  );
}

const styles = StyleSheet.create({
  button: { paddingHorizontal: 8, paddingVertical: 4 },
  buttonText: { fontSize: 22 },
  backdrop: { flex: 1 },
  panel: {
    position: "absolute",
    right: 12,
    minWidth: 160,
    borderWidth: 1,
    borderRadius: 8,
    paddingVertical: 4,
  },
  item: { paddingHorizontal: 16, paddingVertical: 12 },
  itemText: { fontSize: 16 },
});
