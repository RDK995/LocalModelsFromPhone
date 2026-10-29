/**
 * M63t (FR117): the feature progress pop-up, shared by the feature screen and the
 * Features tab cards. While it is open it polls the feature's commentary and live
 * words every 2 s; closing it, or leaving the screen, stops the polling.
 * Top part: commentary, newest first. Lower part: the live window.
 */

import React, { useEffect, useRef, useState } from "react";
import { Modal, SafeAreaView, ScrollView, StyleSheet, Text, TouchableOpacity, View } from "react-native";
import type { APIClient } from "@/api/client";
import { useLook } from "@/ui/useLook";
import { getToken } from "@/api/secureStoreToken";
import { createAPIClient } from "@/api/expoFetchClient";
import {
  EMPTY_FEATURE_LIVE_WINDOW,
  closeFeaturePopup,
  createFeaturePopupPoller,
  featureCommentaryLines,
  featureLiveWindowLines,
  nextFeatureLiveWindow,
  type FeatureLiveWindowState,
} from "@/ui/featureProgressPopup";

export interface FeatureProgressPopupProps {
  /** null = closed. */
  featureId: string | null;
  onClose: (open: false) => void;
  client?: APIClient;
}

export function FeatureProgressPopup({ featureId, onClose, client }: FeatureProgressPopupProps) {
  const look = useLook();
  const font = { fontFamily: look.fontFamily };
  const ownClient = useRef<APIClient | null>(null);
  const [live, setLive] = useState<FeatureLiveWindowState>(EMPTY_FEATURE_LIVE_WINDOW);
  const [commentary, setCommentary] = useState<string[]>([]);

  // A different feature starts with an empty window; polling runs only while open.
  useEffect(() => {
    setLive(EMPTY_FEATURE_LIVE_WINDOW);
    setCommentary([]);
    if (featureId === null) return;
    let active = true;
    if (client === undefined && ownClient.current === null) ownClient.current = createAPIClient();
    const api = (client ?? ownClient.current) as APIClient;
    const poller = createFeaturePopupPoller({
      load: async () => {
        const token = await getToken();
        if (token) api.setToken(token);
        try {
          const c = await api.getFeatureCommentary(featureId);
          if (active) setCommentary(featureCommentaryLines(c));
        } catch {
          // keep the last commentary; the live answer decides the poll result
        }
        return api.getFeatureLive(featureId);
      },
      onUpdate: (r) => {
        if (active && r.ok) setLive((prev) => nextFeatureLiveWindow(prev, r.value));
      },
    });
    poller.start();
    return () => {
      active = false;
      poller.stop();
    };
  }, [featureId, client]);

  return (
    <Modal
      visible={featureId !== null}
      animationType="slide"
      onRequestClose={() => onClose(closeFeaturePopup())}
      testID="feature-progress-popup"
    >
      <SafeAreaView style={[styles.container, { backgroundColor: look.background }]}>
        <View style={styles.content}>
          <TouchableOpacity
            style={[styles.button, { backgroundColor: look.secondaryButton }]}
            onPress={() => onClose(closeFeaturePopup())}
            accessibilityRole="button"
            testID="feature-progress-close"
          >
            <Text style={[styles.buttonText, font, { color: look.secondaryButtonText }]}>Close</Text>
          </TouchableOpacity>
        </View>
        <ScrollView style={styles.popupPart} contentContainerStyle={styles.content} testID="feature-progress-commentary">
          {commentary.map((line, i) => (
            <Text key={i} style={[styles.line, font, { color: look.text }]}>
              {line}
            </Text>
          ))}
        </ScrollView>
        <ScrollView
          style={[styles.popupPart, { borderTopColor: look.divider, borderTopWidth: StyleSheet.hairlineWidth }]}
          contentContainerStyle={styles.content}
          testID="feature-progress-live"
        >
          {featureLiveWindowLines(live).map((line, i) => (
            <Text key={i} style={[styles.mono, font, { color: look.text }]}>
              {line}
            </Text>
          ))}
        </ScrollView>
      </SafeAreaView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  content: { padding: 16 },
  line: { fontSize: 14, marginTop: 6 },
  button: { marginTop: 12, borderRadius: 8, padding: 14, alignItems: "center" },
  mono: { fontSize: 12, marginTop: 2 },
  buttonText: { fontSize: 16, fontWeight: "600" },
  popupPart: { flex: 1 },
});
