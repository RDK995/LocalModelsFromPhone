/**
 * Feature screen (FR100, FR102, FR108): one feature, kept current while the
 * screen is open (polling, as the job screen does, FR74). Shows its state, says
 * when it waits for the Mac or is paused, and shows the waiting round of questions
 * one at a time (FR115, as the job screen does, FR92), a check page and one Send,
 * with "That's enough, write the plan" on every step.
 * Nothing is stored on the phone; the Mac is the source of truth.
 */

import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  Alert,
  KeyboardAvoidingView,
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
import type { FeatureView, JobView } from "@shared/api";
import { useLook } from "@/ui/useLook";
import { CheckText, JOB_DETAIL_OPACITY, SectionLabel } from "@/ui/CheckStepsText";
import { FeatureProgressPopup } from "@/ui/FeatureProgressPopupView";
import { openFeaturePopup } from "@/ui/featureProgressPopup";
import { createJobPoller } from "@/ui/jobsScreen";
import { getToken } from "@/api/secureStoreToken";
import { createAPIClient } from "@/api/expoFetchClient";
import {
  createFeaturePoller,
  featureNotice,
  featureStateLabel,
  roundAnswersToSend,
  sendFeatureEnough,
  sendFeatureRound,
  waitingRound,
} from "@/ui/featureScreen";
import {
  backQuestion,
  editAnswer,
  nextFromTyped,
  questionFlowView,
  recordAnswer,
  sendFailed,
  startQuestionFlow,
  typeAnswer,
  type QuestionFlow,
} from "@/ui/jobQuestionFlow";
import { featureJobChecks, noCheckJobs, planJobChecks } from "@/ui/featureJobChecks";
import { featureJobRows, planView, sendFeatureStop, sendPlanApprove, sendPlanReject } from "@/ui/featurePlan";
import {
  STOP_CONFIRM_MESSAGE,
  STOP_CONFIRM_TITLE,
  canStopFeature,
  checksView,
  doneView,
  pauseChoicesView,
  pauseStepText,
  sendCarryOn,
  sendReplan,
  sendSkip,
  TRY_AGAIN_NOTE_LABEL,
  sendTryAgain,
  tryAgainNote,
} from "@/ui/featureFinish";
import { answerFromTap, answerFromText, type Result } from "@/ui/jobsScreen";
import { useGrowingBoxAboveKeyboard, type GrowingBox } from "@/ui/useGrowingBoxAboveKeyboard";

export default function FeatureScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const look = useLook();
  const router = useRouter();
  const headerHeight = useHeaderHeight();
  const font = { fontFamily: look.fontFamily };
  const clientRef = useRef(createAPIClient());
  const {
    scrollRef: growingScrollRef,
    onScroll: onGrowingScroll,
    keepBoxAboveKeyboard,
  } = useGrowingBoxAboveKeyboard();
  const planNoteRef = useRef<GrowingBox>(null);
  const tryAgainNoteRef = useRef<GrowingBox>(null);
  const [feature, setFeature] = useState<FeatureView | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [flow, setFlow] = useState<QuestionFlow>(startQuestionFlow());
  const [note, setNote] = useState("");
  const [tryAgainText, setTryAgainText] = useState("");
  const [progressOpen, setProgressOpen] = useState(false);
  // Live job states for the rows (FR133); empty when the jobs fetch fails, so rows use the outcome words.
  const [polledJobs, setPolledJobs] = useState<Map<string, JobView>>(new Map());
  const [openEarlier, setOpenEarlier] = useState<Set<number>>(new Set());

  const round = feature === null ? null : waitingRound(feature);
  const roundKey = feature === null || round === null ? "" : `${feature.id}:${round.round}`;
  // Unsent answers live only in memory; a new round (or feature) starts afresh.
  useEffect(() => {
    setFlow(startQuestionFlow());
  }, [roundKey]);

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

  useFocusEffect(
    useCallback(() => {
      let active = true;
      const client = clientRef.current;
      const poller = createJobPoller({
        load: async () => {
          const token = await getToken();
          if (token) client.setToken(token);
          return client.listJobs();
        },
        onUpdate: (r) => {
          if (active && r.ok) setPolledJobs(new Map(r.value.jobs.map((j) => [j.id, j])));
        },
      });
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
      setNote("");
    } else {
      setActionError(result.message);
    }
  };

  const notice = featureNotice(feature);
  const questionView = round !== null && round.questions.length > 0 ? questionFlowView(round.questions, flow) : null;

  /** Send from the check page: every answer in one request; a failure stays on the check page. */
  const handleSend = async () => {
    if (round === null) return;
    const result = await sendFeatureRound(
      clientRef.current,
      feature.id,
      roundAnswersToSend(round.questions, flow),
      round.questions.length
    );
    if (result.ok) {
      apply(result);
      setFlow(startQuestionFlow());
    } else {
      setFlow(sendFailed(flow, result.message));
    }
  };
  const plan = planView(feature);
  const jobChecks = planJobChecks(feature);
  const runJobChecks = featureJobChecks(feature);
  const noCheck = noCheckJobs(feature);
  const jobRows = featureJobRows(feature, polledJobs);
  const checks = checksView(feature);
  const pauseChoices = pauseChoicesView(feature);
  const pauseStep = pauseStepText(feature);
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
      {/*
        FR124: the text boxes here sit inside the ScrollView, so the ScrollView
        (automaticallyAdjustKeyboardInsets) scrolls the focused box and its text
        above the keyboard. Padding here as well would lift by the keyboard twice,
        and padding alone only shrank the screen, leaving a low box hidden.
      */}
      <KeyboardAvoidingView
        style={styles.flex}
        enabled={false}
        keyboardVerticalOffset={headerHeight}
      >
        <ScrollView
          ref={growingScrollRef}
          onScroll={onGrowingScroll}
          scrollEventThrottle={16}
          contentContainerStyle={styles.content}
          keyboardShouldPersistTaps="handled"
          automaticallyAdjustKeyboardInsets
          keyboardDismissMode="on-drag"
        >
          <Text style={[styles.title, font, { color: look.text }]}>
            {feature.title !== "" ? feature.title : feature.description}
          </Text>
          <TouchableOpacity
            onPress={() => setProgressOpen(openFeaturePopup())}
            accessibilityRole="button"
            accessibilityLabel="Show progress"
            testID="feature-state-button"
          >
            <Text style={[styles.line, font, { color: look.accent }]} testID="feature-state">
              {featureStateLabel(feature)}
            </Text>
          </TouchableOpacity>
          {notice !== null && (
            <Text style={[styles.line, font, { color: look.textSecondary }]} testID="feature-notice">
              {notice}
            </Text>
          )}
          {loadError !== null && (
            <Text style={[styles.line, font, { color: look.danger }]}>{loadError}</Text>
          )}

          {round !== null && questionView !== null && questionView.kind === "question" && (
            <View style={[styles.section, { borderTopColor: look.divider }]} testID="feature-question">
              <Text style={[styles.line, font, { color: look.textSecondary }]} testID="feature-question-position">
                {questionView.position}
              </Text>
              <Text style={[styles.heading, font, { color: look.text }]}>{questionView.question.text}</Text>
              {questionView.options.map((o) => (
                <TouchableOpacity
                  key={o.index}
                  style={[
                    styles.choice,
                    {
                      borderColor: look.segmentBorder,
                      backgroundColor: o.selected ? look.segmentSelected : look.background,
                    },
                  ]}
                  onPress={() =>
                    setFlow(recordAnswer(round.questions, flow, answerFromTap(questionView.question.index, o.index)))
                  }
                  testID={`feature-option-${o.index}`}
                >
                  <Text style={[font, { color: o.selected ? look.segmentTextSelected : look.segmentText }]}>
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
                value={questionView.typed}
                onChangeText={(text) => setFlow((f) => typeAnswer(f, questionView.question.index, text))}
                placeholder="Or type your own answer"
                placeholderTextColor={look.placeholder}
                testID="feature-answer-input"
              />
              <TouchableOpacity
                style={[
                  styles.button,
                  { backgroundColor: look.buttonPrimary },
                  !questionView.nextEnabled && styles.dimmed,
                ]}
                onPress={() =>
                  setFlow(
                    nextFromTyped(
                      round.questions,
                      flow,
                      answerFromText(questionView.question.index, questionView.typed)
                    )
                  )
                }
                disabled={!questionView.nextEnabled}
                testID="feature-answer-next"
              >
                <Text style={[styles.buttonText, font, { color: look.onAccent }]}>Next</Text>
              </TouchableOpacity>
              {questionView.canBack && (
                <TouchableOpacity
                  style={[styles.button, { backgroundColor: look.secondaryButton }]}
                  onPress={() => setFlow(backQuestion(flow))}
                  testID="feature-question-back"
                >
                  <Text style={[styles.buttonText, font, { color: look.secondaryButtonText }]}>Back</Text>
                </TouchableOpacity>
              )}
            </View>
          )}
          {round !== null && questionView !== null && questionView.kind === "check" && (
            <View style={[styles.section, { borderTopColor: look.divider }]} testID="feature-answers-check">
              <Text style={[styles.heading, font, { color: look.text }]}>Check your answers</Text>
              {questionView.rows.map((row) => (
                <TouchableOpacity
                  key={row.step}
                  style={[styles.choice, { borderColor: look.segmentBorder }]}
                  onPress={() => setFlow(editAnswer(flow, row.step))}
                  testID={`feature-answers-change-${row.step}`}
                >
                  <Text style={[font, { color: look.textSecondary }]}>{row.position}</Text>
                  <Text style={[styles.line, font, { color: look.text }]}>{row.questionText}</Text>
                  <Text style={[styles.line, font, { color: look.accent }]}>{row.answerLabel}</Text>
                  <Text style={[styles.line, font, { color: look.textSecondary }]}>Tap to change</Text>
                </TouchableOpacity>
              ))}
              {questionView.sendError !== null && (
                <Text style={[styles.line, font, { color: look.danger }]} testID="feature-answers-error">
                  {questionView.sendError}
                </Text>
              )}
              <TouchableOpacity
                style={[styles.button, { backgroundColor: look.secondaryButton }]}
                onPress={() => setFlow(backQuestion(flow))}
                testID="feature-question-back"
              >
                <Text style={[styles.buttonText, font, { color: look.secondaryButtonText }]}>Back</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.button, { backgroundColor: look.buttonPrimary }]}
                onPress={handleSend}
                testID="feature-answer-send"
              >
                <Text style={[styles.buttonText, font, { color: look.onAccent }]}>Send</Text>
              </TouchableOpacity>
            </View>
          )}
          {round !== null && (
            <TouchableOpacity
              style={[styles.button, { backgroundColor: look.secondaryButton }]}
              onPress={async () => apply(await sendFeatureEnough(clientRef.current, feature.id))}
              testID="feature-enough"
            >
              <Text style={[styles.buttonText, font, { color: look.secondaryButtonText }]}>
                That's enough, write the plan
              </Text>
            </TouchableOpacity>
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
                      <Text style={[styles.line, font, { color: look.textSecondary, opacity: JOB_DETAIL_OPACITY }]}>
                        {j.request}
                      </Text>
                      {j.buildsOn !== null && (
                        <Text style={[styles.line, font, { color: look.textSecondary, opacity: JOB_DETAIL_OPACITY }]}>
                          {j.buildsOn}
                        </Text>
                      )}
                      {noCheck.has(j.number) && (
                        <Text
                          style={[styles.line, font, { color: look.textSecondary }]}
                          testID={`feature-plan-no-check-${j.number}`}
                        >
                          no check
                        </Text>
                      )}
                      {(noCheck.has(j.number) ? [] : (jobChecks?.get(j.number) ?? [])).length > 0 && (
                        <SectionLabel
                          text={`CHECKS · ${(jobChecks?.get(j.number) ?? []).length}`}
                          look={look}
                          style={styles.line}
                          testID={`feature-plan-job-${j.number}-checks-label`}
                        />
                      )}
                      {(noCheck.has(j.number) ? [] : (jobChecks?.get(j.number) ?? [])).map((t, i) => (
                        <CheckText
                          key={i}
                          text={t}
                          look={look}
                          style={[styles.line, font]}
                          testID={`feature-plan-job-${j.number}-check-${i}`}
                        />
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
                ref={planNoteRef}
                onContentSizeChange={() => keepBoxAboveKeyboard(planNoteRef.current)}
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
                <CheckText
                  key={i}
                  text={r.text}
                  look={look}
                  style={[styles.line, font]}
                  testID={`feature-check-${i}`}
                />
              ))}
            </View>
          )}

          {pauseStep !== null && (
            <Text style={[styles.line, font, { color: look.danger }]} testID="feature-pause-step">
              {pauseStep}
            </Text>
          )}

          {pauseChoices.length > 0 && (
            <View style={[styles.section, { borderTopColor: look.divider }]} testID="feature-pause-choices">
              {pauseChoices.some((c) => c.choice === "try_again") && (
                <TextInput
                  style={[
                    styles.input,
                    font,
                    { color: look.text, backgroundColor: look.inputBackground, borderColor: look.inputBorder },
                  ]}
                  value={tryAgainText}
                  onChangeText={setTryAgainText}
                  placeholder={TRY_AGAIN_NOTE_LABEL}
                  placeholderTextColor={look.placeholder}
                  multiline
                  ref={tryAgainNoteRef}
                  onContentSizeChange={() => keepBoxAboveKeyboard(tryAgainNoteRef.current)}
                  testID="feature-try-again-note"
                />
              )}
              {pauseChoices.map((c) => (
                <TouchableOpacity
                  key={c.choice}
                  style={[
                    styles.button,
                    { backgroundColor: c.suggested ? look.buttonPrimary : look.secondaryButton },
                  ]}
                  onPress={async () => {
                    if (c.choice === "try_again") {
                      const note = tryAgainNote(tryAgainText);
                      const result =
                        note === undefined
                          ? await sendTryAgain(clientRef.current, feature.id)
                          : await sendTryAgain(clientRef.current, feature.id, note);
                      if (result.ok) setTryAgainText("");
                      apply(result);
                      return;
                    }
                    apply(
                      c.choice === "carry_on"
                        ? await sendCarryOn(clientRef.current, feature.id)
                        : c.choice === "skip"
                          ? await sendSkip(clientRef.current, feature.id)
                          : await sendReplan(clientRef.current, feature.id)
                    );
                  }}
                  testID={
                    c.choice === "try_again"
                      ? "feature-try-again"
                      : c.choice === "carry_on"
                        ? "feature-pause-carry-on"
                        : c.choice === "skip"
                          ? "feature-skip"
                          : "feature-replan"
                  }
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
                    <Text style={[styles.planTitle, font, { color: look.segmentText }]}>{r.label}</Text>
                  </TouchableOpacity>
                  {r.earlierLine !== undefined && (
                    <TouchableOpacity
                      onPress={() =>
                        setOpenEarlier((prev) => {
                          const next = new Set(prev);
                          if (!next.delete(r.number)) next.add(r.number);
                          return next;
                        })
                      }
                      testID={`feature-job-${r.number}-earlier`}
                    >
                      <Text style={[styles.line, font, { color: look.textSecondary }]}>{r.earlierLine}</Text>
                    </TouchableOpacity>
                  )}
                  {openEarlier.has(r.number) &&
                    (r.earlier ?? []).map((t, i) => (
                      <TouchableOpacity
                        key={t.id}
                        onPress={() => router.push(`/job/${t.id}`)}
                        testID={`feature-job-${r.number}-earlier-${i}`}
                      >
                        <Text style={[styles.line, font, { color: look.textSecondary }]}>
                          {[t.state, t.when, t.why].filter((x) => x !== "").join(" · ")}
                        </Text>
                      </TouchableOpacity>
                    ))}
                  {noCheck.has(r.number) && (
                    <Text
                      style={[styles.line, font, { color: look.textSecondary }]}
                      testID={`feature-job-no-check-${r.number}`}
                    >
                      no check
                    </Text>
                  )}
                  {(noCheck.has(r.number) ? [] : (runJobChecks?.get(r.number) ?? [])).length > 0 && (
                    <SectionLabel
                      text={`CHECKS · ${(runJobChecks?.get(r.number) ?? []).length}`}
                      look={look}
                      style={styles.line}
                      testID={`feature-job-${r.number}-checks-label`}
                    />
                  )}
                  {(noCheck.has(r.number) ? [] : (runJobChecks?.get(r.number) ?? [])).map((t, i) => (
                    <CheckText
                      key={i}
                      text={t}
                      look={look}
                      style={[styles.line, font]}
                      testID={`feature-job-${r.number}-check-${i}`}
                    />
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
      <FeatureProgressPopup
        featureId={progressOpen ? feature.id : null}
        onClose={setProgressOpen}
        client={clientRef.current}
      />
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
  planTitle: { fontSize: 17, fontWeight: "700" },
  checksHeading: { marginTop: 12 },
  dimmed: { opacity: 0.4 },
});
