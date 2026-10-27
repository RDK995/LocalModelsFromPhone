/**
 * Feature screen (FR100, FR102, FR108): one feature, kept current while the
 * screen is open (polling, as the job screen does, FR74). Shows its state, says
 * when it waits for the Mac or is paused, and shows the one waiting question
 * with its options, a typed answer and "That's enough, write the plan".
 * Nothing is stored on the phone; the Mac is the source of truth.
 */

import React, { useCallback, useRef, useState } from "react";
import {
  KeyboardAvoidingView,
  Platform,
  SafeAreaView,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { useFocusEffect, useLocalSearchParams } from "expo-router";
import { useHeaderHeight } from "expo-router/react-navigation";
import type { FeatureView } from "@shared/api";
import { useLook } from "@/ui/useLook";
import { getToken } from "@/api/secureStoreToken";
import { createAPIClient } from "@/api/expoFetchClient";
import {
  createFeaturePoller,
  featureNotice,
  featureStateLabel,
  sendFeatureAnswer,
  sendFeatureEnough,
  waitingQuestion,
} from "@/ui/featureScreen";
import type { Result } from "@/ui/jobsScreen";

export default function FeatureScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const look = useLook();
  const headerHeight = useHeaderHeight();
  const font = { fontFamily: look.fontFamily };
  const clientRef = useRef(createAPIClient());
  const [feature, setFeature] = useState<FeatureView | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [typed, setTyped] = useState("");

  useFocusEffect(
    useCallback(() => {
      let active = true;
      const client = clientRef.current;
      const poller = createFeaturePoller(
        {
          getFeature: async (featureId: string) => {
            const token = await getToken();
            if (token) client.setToken(token);
            return client.getFeature(featureId);
          },
        },
        String(id),
        (r) => {
          if (!active) return;
          if (r.ok) {
            setFeature(r.value);
            setLoadError(null);
          } else {
            setLoadError(r.message);
          }
        }
      );
      poller.start();
      return () => {
        active = false;
        poller.stop();
      };
    }, [id])
  );

  if (feature === null) {
    return (
      <SafeAreaView style={[styles.container, { backgroundColor: look.background }]}>
        <Text
          style={[styles.note, font, { color: loadError !== null ? look.danger : look.textSecondary }]}
          testID="feature-loading"
        >
          {loadError ?? "Loading the feature..."}
        </Text>
      </SafeAreaView>
    );
  }

  const apply = (result: Result<{ feature: FeatureView }>) => {
    if (result.ok) {
      setFeature(result.feature);
      setActionError(null);
      setTyped("");
    } else {
      setActionError(result.message);
    }
  };

  const notice = featureNotice(feature);
  const question = waitingQuestion(feature);

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: look.background }]}>
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === "ios" ? "padding" : undefined}
        keyboardVerticalOffset={headerHeight}
      >
        <ScrollView
          contentContainerStyle={styles.content}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="on-drag"
        >
          <Text style={[styles.title, font, { color: look.text }]}>
            {feature.title !== "" ? feature.title : feature.description}
          </Text>
          <Text style={[styles.line, font, { color: look.accent }]} testID="feature-state">
            {featureStateLabel(feature)}
          </Text>
          {notice !== null && (
            <Text style={[styles.line, font, { color: look.textSecondary }]} testID="feature-notice">
              {notice}
            </Text>
          )}
          {loadError !== null && (
            <Text style={[styles.line, font, { color: look.danger }]}>{loadError}</Text>
          )}

          {question !== null && (
            <View style={[styles.section, { borderTopColor: look.divider }]} testID="feature-question">
              <Text style={[styles.heading, font, { color: look.text }]}>{question.question}</Text>
              {question.options.map((o, i) => (
                <TouchableOpacity
                  key={i}
                  style={[styles.choice, { borderColor: look.segmentBorder, backgroundColor: look.background }]}
                  onPress={async () => apply(await sendFeatureAnswer(clientRef.current, feature.id, o.label))}
                  testID={`feature-option-${i}`}
                >
                  <Text style={[font, { color: look.segmentText }]}>
                    {o.suggested ? `${o.label} (suggested)` : o.label}
                  </Text>
                </TouchableOpacity>
              ))}
              <TextInput
                style={[
                  styles.input,
                  font,
                  {
                    color: look.text,
                    backgroundColor: look.inputBackground,
                    borderColor: look.inputBorder,
                  },
                ]}
                value={typed}
                onChangeText={setTyped}
                placeholder="Or type your own answer"
                placeholderTextColor={look.placeholder}
                testID="feature-answer-input"
              />
              <TouchableOpacity
                style={[
                  styles.button,
                  { backgroundColor: look.buttonPrimary },
                  typed.trim() === "" && styles.dimmed,
                ]}
                onPress={async () => apply(await sendFeatureAnswer(clientRef.current, feature.id, typed))}
                disabled={typed.trim() === ""}
                testID="feature-answer-send"
              >
                <Text style={[styles.buttonText, font, { color: look.onAccent }]}>Send answer</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.button, { backgroundColor: look.secondaryButton }]}
                onPress={async () => apply(await sendFeatureEnough(clientRef.current, feature.id))}
                testID="feature-enough"
              >
                <Text style={[styles.buttonText, font, { color: look.secondaryButtonText }]}>
                  That's enough, write the plan
                </Text>
              </TouchableOpacity>
            </View>
          )}

          {actionError !== null && (
            <Text style={[styles.line, font, { color: look.danger }]} testID="feature-error">
              {actionError}
            </Text>
          )}
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  flex: { flex: 1 },
  content: { padding: 16 },
  note: { padding: 20, fontSize: 16 },
  title: { fontSize: 20, fontWeight: "600" },
  line: { fontSize: 14, marginTop: 6 },
  heading: { fontSize: 16, fontWeight: "600", marginBottom: 8 },
  section: { marginTop: 16, paddingTop: 12, borderTopWidth: StyleSheet.hairlineWidth },
  choice: { borderWidth: 1, borderRadius: 8, padding: 12, marginBottom: 8 },
  input: { borderWidth: 1, borderRadius: 8, padding: 12, fontSize: 16, marginTop: 4 },
  button: { marginTop: 12, borderRadius: 8, padding: 14, alignItems: "center" },
  buttonText: { fontSize: 16, fontWeight: "600" },
  dimmed: { opacity: 0.4 },
});
