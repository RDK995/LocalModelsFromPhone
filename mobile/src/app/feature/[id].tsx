/**
 * Feature screen (FR100, FR102, FR108): one feature, kept current while the
 * screen is open (polling, as the job screen does, FR74). Shows its state, says
 * when it waits for the Mac or is paused, and shows the one waiting question
 * with its options, a typed answer and "That's enough, write the plan".
 * Nothing is stored on the phone; the Mac is the source of truth.
 */

import React, { useCallback, useRef, useState } from "react";
import {
  Alert,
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
import { useFocusEffect, useLocalSearchParams, useRouter } from "expo-router";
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
import { featureJobChecks, planJobChecks } from "@/ui/featureJobChecks";
import { featureJobRows, planView, sendFeatureStop, sendPlanApprove, sendPlanReject } from "@/ui/featurePlan";
import {
  STOP_CONFIRM_MESSAGE,
  STOP_CONFIRM_TITLE,
  canStopFeature,
  checksView,
  doneView,
  pauseChoicesView,
  sendReplan,
  sendSkip,
  sendTryAgain,
} from "@/ui/featureFinish";
import type { Result } from "@/ui/jobsScreen";

export default function FeatureScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const look = useLook();
  const router = useRouter();
  const headerHeight = useHeaderHeight();
  const font = { fontFamily: look.fontFamily };
  const clientRef = useRef(createAPIClient());
  const [feature, setFeature] = useState<FeatureView | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [typed, setTyped] = useState("");
  const [note, setNote] = useState("");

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
      setNote("");
    } else {
      setActionError(result.message);
    }
  };

  const notice = featureNotice(feature);
  const question = waitingQuestion(feature);
  const plan = planView(feature);
  const jobChecks = planJobChecks(feature);
  const runJobChecks = featureJobChecks(feature);
  const jobRows = featureJobRows(feature);
  const checks = checksView(feature);
  const pauseChoices = pauseChoicesView(feature);
  const done = doneView(feature);
  const confirmStop = () =>
    Alert.alert(STOP_CONFIRM_TITLE, STOP_CONFIRM_MESSAGE, [
      { text: "Cancel", style: "cancel" },
      {
        text: "Stop the feature",
        style: "destructive",
        onPress: async () => apply(await sendFeatureStop(clientRef.current, feature.id)),
      },
    ]);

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

          {plan !== null && (
            <View style={[styles.section, { borderTopColor: look.divider }]} testID="feature-plan">
              {plan.kind === "plan" ? (
                <>
                  <Text style={[styles.heading, font, { color: look.text }]}>The plan</Text>
                  {plan.jobs.map((j) => (
                    <View key={j.number} style={styles.planJob}>
                      <Text style={[styles.planTitle, font, { color: look.text }]}>
                        {`${j.number}. ${j.title}`}
                      </Text>
                      <Text style={[styles.line, font, { color: look.textSecondary }]}>{j.request}</Text>
                      {j.buildsOn !== null && (
                        <Text style={[styles.line, font, { color: look.textSecondary }]}>{j.buildsOn}</Text>
                      )}
                      {(jobChecks?.get(j.number) ?? []).length > 0 && (
                        <Text style={[styles.line, font, { color: look.text }]}>Checks:</Text>
                      )}
                      {(jobChecks?.get(j.number) ?? []).map((t, i) => (
                        <Text
                          key={i}
                          style={[styles.line, font, { color: look.textSecondary }]}
                          testID={`feature-plan-job-${j.number}-check-${i}`}
                        >
                          {t}
                        </Text>
                      ))}
                    </View>
                  ))}
                  {jobChecks === null && (
                    <Text style={[styles.heading, styles.checksHeading, font, { color: look.text }]}>
                      Feature checks
                    </Text>
                  )}
                  {jobChecks === null && (
                    <Text style={[styles.line, font, { color: look.textSecondary }]}>{plan.checksText}</Text>
                  )}
                  <TouchableOpacity
                    style={[styles.button, { backgroundColor: look.buttonPrimary }]}
                    onPress={async () => apply(await sendPlanApprove(clientRef.current, feature.id))}
                    testID="feature-plan-approve"
                  >
                    <Text style={[styles.buttonText, font, { color: look.onAccent }]}>Approve</Text>
                  </TouchableOpacity>
                </>
              ) : (
                <>
                  <Text style={[styles.heading, font, { color: look.text }]}>{`Too big: ${plan.reason}`}</Text>
                  <Text style={[styles.line, font, { color: look.text }]}>Suggested split:</Text>
                  {plan.split.map((t, i) => (
                    <Text key={i} style={[styles.line, font, { color: look.textSecondary }]}>{`- ${t}`}</Text>
                  ))}
                </>
              )}
              <TextInput
                style={[
                  styles.input,
                  font,
                  { color: look.text, backgroundColor: look.inputBackground, borderColor: look.inputBorder },
                ]}
                value={note}
                onChangeText={setNote}
                placeholder="What should change?"
                placeholderTextColor={look.placeholder}
                multiline
                testID="feature-plan-note"
              />
              <TouchableOpacity
                style={[
                  styles.button,
                  { backgroundColor: look.secondaryButton },
                  note.trim() === "" && styles.dimmed,
                ]}
                onPress={async () => apply(await sendPlanReject(clientRef.current, feature.id, note))}
                disabled={note.trim() === ""}
                testID="feature-plan-reject"
              >
                <Text style={[styles.buttonText, font, { color: look.secondaryButtonText }]}>
                  Send back with this note
                </Text>
              </TouchableOpacity>
            </View>
          )}

          {checks !== null && feature.state !== "done" && (
            <View style={[styles.section, { borderTopColor: look.divider }]} testID="feature-checks">
              <Text style={[styles.heading, font, { color: look.text }]}>Feature checks</Text>
              <Text style={[styles.line, font, { color: look.text }]} testID="feature-checks-progress">
                {checks.summary}
              </Text>
              {checks.rows.map((r, i) => (
                <Text key={i} style={[styles.line, font, { color: look.textSecondary }]} testID={`feature-check-${i}`}>
                  {r.text}
                </Text>
              ))}
            </View>
          )}

          {pauseChoices.length > 0 && (
            <View style={[styles.section, { borderTopColor: look.divider }]} testID="feature-pause-choices">
              {pauseChoices.map((c) => (
                <TouchableOpacity
                  key={c.choice}
                  style={[
                    styles.button,
                    { backgroundColor: c.suggested ? look.buttonPrimary : look.secondaryButton },
                  ]}
                  onPress={async () =>
                    apply(
                      c.choice === "try_again"
                        ? await sendTryAgain(clientRef.current, feature.id)
                        : c.choice === "skip"
                          ? await sendSkip(clientRef.current, feature.id)
                          : await sendReplan(clientRef.current, feature.id)
                    )
                  }
                  testID={c.choice === "try_again" ? "feature-try-again" : c.choice === "skip" ? "feature-skip" : "feature-replan"}
                >
                  <Text
                    style={[
                      styles.buttonText,
                      font,
                      { color: c.suggested ? look.onAccent : look.secondaryButtonText },
                    ]}
                  >
                    {c.label}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>
          )}

          {done !== null && (
            <View style={[styles.section, { borderTopColor: look.divider }]} testID="feature-done">
              <Text style={[styles.heading, font, { color: look.text }]}>Feature done</Text>
              <Text style={[styles.line, font, { color: look.text }]} testID="feature-final-checks">
                {done.checksText}
              </Text>
              {checks !== null &&
                checks.rows.map((r, i) => (
                  <Text key={i} style={[styles.line, font, { color: look.textSecondary }]} testID={`feature-check-${i}`}>
                    {r.text}
                  </Text>
                ))}
              <Text style={[styles.line, font, { color: look.textSecondary }]} testID="feature-branch">
                {done.branchText}
              </Text>
              <Text style={[styles.line, font, { color: look.textSecondary }]} testID="feature-nothing-merged">
                {done.nothingMergedText}
              </Text>
            </View>
          )}

          {canStopFeature(feature) && (
            <TouchableOpacity
              style={[styles.button, { backgroundColor: look.secondaryButton }]}
              onPress={confirmStop}
              testID="feature-stop"
            >
              <Text style={[styles.buttonText, font, { color: look.secondaryButtonText }]}>Stop the feature</Text>
            </TouchableOpacity>
          )}

          {jobRows.length > 0 && (
            <View style={[styles.section, { borderTopColor: look.divider }]} testID="feature-jobs">
              <Text style={[styles.heading, font, { color: look.text }]}>Jobs</Text>
              {feature.progress !== undefined && feature.progress !== "" && (
                <Text style={[styles.line, font, { color: look.textSecondary }]} testID="feature-progress">
                  {feature.progress}
                </Text>
              )}
              {jobRows.map((r) => (
                <View key={r.id}>
                  <TouchableOpacity
                    style={[styles.choice, { borderColor: look.segmentBorder, backgroundColor: look.background }]}
                    onPress={() => router.push(`/job/${r.id}`)}
                    testID={`feature-job-${r.number}`}
                  >
                    <Text style={[font, { color: look.segmentText }]}>{r.label}</Text>
                  </TouchableOpacity>
                  {(runJobChecks?.get(r.number) ?? []).length > 0 && (
                    <Text style={[styles.line, font, { color: look.text }]}>Checks:</Text>
                  )}
                  {(runJobChecks?.get(r.number) ?? []).map((t, i) => (
                    <Text
                      key={i}
                      style={[styles.line, font, { color: look.textSecondary }]}
                      testID={`feature-job-${r.number}-check-${i}`}
                    >
                      {t}
                    </Text>
                  ))}
                </View>
              ))}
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
  planJob: { marginBottom: 10 },
  planTitle: { fontSize: 15, fontWeight: "600" },
  checksHeading: { marginTop: 12 },
  dimmed: { opacity: 0.4 },
});
