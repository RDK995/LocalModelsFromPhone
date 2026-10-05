/**
 * App-wide mode hook plus the single Chat | Coding switch. One module-level
 * controller over the same AsyncStorage backend the conversation store uses,
 * so any screen can read the mode. Flipping goes through the FR52 restore flow (modeFlipRestore).
 */

import React, { useCallback, useEffect, useRef, useState } from "react";
import { Alert, StyleSheet, Text, TouchableOpacity, View } from "react-native";
import { useRouter } from "expo-router";
import type { StateResponse } from "@shared/api";
import { createAPIClient } from "@/api/expoFetchClient";
import { getToken } from "@/api/secureStoreToken";
import { UnauthorizedError } from "@/api/client";
import { UNAUTHORIZED_MESSAGE } from "@/chat/chatController";
import { asyncStoragePort } from "@/store/asyncStorage";
import { createAppModeStore, createChatModelRecordStore } from "@/store/appMode";
import {
  createAppModeBinding,
  createAppModeController,
  type AppMode,
} from "@/ui/appMode";
import { buildConfirmationWarning } from "@/ui/confirmation";
import { createModeFlipRestore } from "@/ui/modeFlipRestore";
import { tapModeSwitch } from "@/ui/modeSwitchTap";

export const appModeController = createAppModeController(
  createAppModeStore(asyncStoragePort)
);

const flipClient = createAPIClient();

// Set by the mounted switch so a swap's polling updates the Models screen.
let pollListener: ((state: StateResponse) => void) | undefined;

// FR52: the one place the mode flips, so every flip records or restores the
// chat model.
const modeFlipRestore = createModeFlipRestore({
  controller: appModeController,
  record: createChatModelRecordStore(asyncStoragePort),
  getState: () => flipClient.getState(),
  loadModel: (name, confirm) => flipClient.loadModel({ name, confirm }),
  confirm: (reasons, residentModelName) =>
    new Promise<boolean>((resolve) => {
      const warning = buildConfirmationWarning(reasons, residentModelName);
      Alert.alert(warning.title, warning.message, [
        { text: "Cancel", style: "cancel", onPress: () => resolve(false) },
        { text: "Switch anyway", onPress: () => resolve(true) },
      ]);
    }),
  onPoll: (state) => pollListener?.(state),
});

const appModeBinding = createAppModeBinding(appModeController);

export function useAppMode(): AppMode {
  const [mode, setMode] = useState<AppMode>(appModeBinding.current());

  useEffect(() => appModeBinding.mount(setMode), []);

  return mode;
}

export function ModeSwitch({
  onPoll,
}: {
  onPoll?: (state: StateResponse) => void;
}) {
  const mode = useAppMode();
  const router = useRouter();
  const [isFlipping, setIsFlipping] = useState(false);
  const flippingRef = useRef(false);

  useEffect(() => {
    pollListener = onPoll;
    return () => {
      if (pollListener === onPoll) pollListener = undefined;
    };
  }, [onPoll]);

  const handleTap = useCallback(async (target: AppMode) => {
    if (flippingRef.current) return;
    flippingRef.current = true;
    setIsFlipping(true);
    try {
      const token = await getToken();
      if (!token) {
        router.replace("/setup");
        return;
      }
      flipClient.setToken(token);
      const result = await tapModeSwitch(appModeController, modeFlipRestore, target);
      if (!result.flipped) return;
      if (result.message !== null) Alert.alert(result.message);
      if (result.destination !== null) router.dismissTo(result.destination);
    } catch (error) {
      if (error instanceof UnauthorizedError) {
        Alert.alert(
          UNAUTHORIZED_MESSAGE,
          "The password on this phone no longer matches the Mac. Paste the current one from the Mac (pbcopy < ~/.phone-models/token)."
        );
        router.push({ pathname: "/settings", params: { updateToken: "1" } });
      }
    } finally {
      flippingRef.current = false;
      setIsFlipping(false);
    }
  }, [router]);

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
              if (!selected) handleTap(option.value);
            }}
            disabled={isFlipping}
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
