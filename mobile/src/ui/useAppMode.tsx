/**
 * App-wide mode hook plus the single Ken-GPT | Ken Code switch. One module-level
 * controller over the same AsyncStorage backend the conversation store uses,
 * so any screen can read the mode. Flipping goes through the FR52 restore flow (modeFlipRestore).
 */

import React, { useCallback, useEffect, useRef, useState } from "react";
import { Alert, Platform, StyleSheet, Text, TouchableOpacity, View } from "react-native";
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
import type { FlipOutcome } from "@/ui/modeFlipRestore";
import { tapModeSwitch } from "@/ui/modeSwitchTap";
import { lookFor } from "@/ui/look";
import { BrandLogo } from "@/ui/BrandLogoView";
import { modeName } from "@/ui/brandLogo";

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
  onFlipped,
}: {
  onPoll?: (state: StateResponse) => void;
  /** Called with the outcome of every flip attempt; the switch itself never navigates (FR55). */
  onFlipped?: (outcome: FlipOutcome) => void;
}) {
  const mode = useAppMode();
  // Same look as useLook(); taken from this component's own mode so this module need not import useLook (which imports useAppMode).
  const look = lookFor(mode, Platform.OS);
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
      onFlipped?.(result.outcome);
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
  }, [router, onFlipped]);

  const options: { value: AppMode; label: string }[] = [
    { value: "chat", label: modeName("chat") },
    { value: "coding", label: modeName("coding") },
  ];

  return (
    <View style={[styles.row, { borderColor: look.segmentBorder }]}>
      {options.map((option) => {
        const selected = option.value === mode;
        return (
          <TouchableOpacity
            key={option.value}
            style={[
              styles.segment,
              selected && { backgroundColor: look.segmentSelected },
            ]}
            onPress={() => {
              if (!selected) handleTap(option.value);
            }}
            disabled={isFlipping}
            accessibilityRole="button"
            accessibilityState={{ selected }}
          >
            <BrandLogo mode={option.value} size={16} />
            <Text
              style={[
                styles.label,
                { fontFamily: look.fontFamily },
                { color: selected ? look.segmentTextSelected : look.segmentText },
              ]}
            >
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
    borderRadius: 8,
    overflow: "hidden",
  },
  segment: {
    flex: 1,
    paddingVertical: 8,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
  },
  label: { fontSize: 14, fontWeight: "600", marginLeft: 6 },
});
