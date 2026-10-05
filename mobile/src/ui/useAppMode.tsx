/**
 * App-wide mode hook plus the single Chat | Coding switch. One module-level
 * controller over the same AsyncStorage backend the conversation store uses,
 * so any screen can read the mode. Flipping makes no server call.
 */

import React, { useEffect, useState } from "react";
import { StyleSheet, Text, TouchableOpacity, View } from "react-native";
import { asyncStoragePort } from "@/store/asyncStorage";
import { createAppModeStore } from "@/store/appMode";
import { createAppModeController, type AppMode } from "@/ui/appMode";

export const appModeController = createAppModeController(
  createAppModeStore(asyncStoragePort)
);

let initPromise: Promise<AppMode> | null = null;

export function useAppMode(): AppMode {
  const [mode, setMode] = useState<AppMode>(appModeController.getMode());

  useEffect(() => {
    const off = appModeController.subscribe(setMode);
    if (!initPromise) initPromise = appModeController.init();
    initPromise.then(setMode);
    return off;
  }, []);

  return mode;
}

export function ModeSwitch() {
  const mode = useAppMode();
  const options: { value: AppMode; label: string }[] = [
    { value: "chat", label: "Chat" },
    { value: "coding", label: "Coding" },
  ];

  return (
    <View style={styles.row}>
      {options.map((option) => {
        const selected = option.value === mode;
        return (
          <TouchableOpacity
            key={option.value}
            style={[styles.segment, selected && styles.segmentSelected]}
            onPress={() => {
              if (!selected) appModeController.flip();
            }}
            accessibilityRole="button"
            accessibilityState={{ selected }}
          >
            <Text style={[styles.label, selected && styles.labelSelected]}>
              {option.label}
            </Text>
          </TouchableOpacity>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: "row",
    marginHorizontal: 20,
    marginTop: 12,
    borderWidth: 1,
    borderColor: "#007AFF",
    borderRadius: 8,
    overflow: "hidden",
  },
  segment: { flex: 1, paddingVertical: 8, alignItems: "center" },
  segmentSelected: { backgroundColor: "#007AFF" },
  label: { fontSize: 14, fontWeight: "600", color: "#007AFF" },
  labelSelected: { color: "#fff" },
});
