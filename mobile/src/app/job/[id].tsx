/**
 * Job screen (FR65, FR66, FR74): one job, kept current while the screen is
 * open. Shows its state, stage, task, last check and elapsed time, and lets the
 * owner answer questions, approve or reject scenarios, or delete a job that has
 * not started or is dead (FR96).
 * Questions come one at a time with a check page before Send (FR92); unsent
 * answers live only in this screen's memory.
 * Nothing is stored on the phone; the Mac is the source of truth.
 */

import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  Alert,
  KeyboardAvoidingView,
  Modal,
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
import type { FeatureView, JobView, SignOffView } from "@shared/api";
import { useLook } from "@/ui/useLook";
import { SectionLabel, StepRow } from "@/ui/CheckStepsText";
import { earlierTryOf } from "@/ui/featurePlan";
import { formatUpdatedAt } from "@/ui/conversationList";
import { getToken } from "@/api/secureStoreToken";
import { createAPIClient } from "@/api/expoFetchClient";
import {
  allowLibraryStep,
  allowPackage,
  autoAddedPackages,
  cantShowWait,
  carryOn,
  answerFromTap,
  answerFromText,
  approve,
  approveSignOff,
  confirmThrowAway,
  createJobPoller,
  jobActions,
  loadSignOff,
  libraryStepCode,
  pendingLibraryStep,
  pendingPackage,
  pendingProposal,
  proposalLineBoxes,
  reviewObjection,
  lockedCheckSentBackNote,
  sentBackNote,
  untestableNote,
  pendingQuestions,
  refuseLibraryStep,
  refusePackage,
  pendingTaskQuestion,
  sendTaskAnswer,
  reject,
  resultMark,
  resume,
  sendBack,
  signOffLabels,
  stop,
  stuckFeatureJobLink,
  stuckView,
  submitAnswers,
  throwAwayPrompt,
  toJobView,
  toSignOffView,
  type TaskAnswerResult,
  type Result,
} from "@/ui/jobsScreen";
import {
  answersToSend,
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
import { confirmDeleteJob, jobDeletedView, loadJob } from "@/ui/jobDelete";
// canDelete here is the Getting-ready-aware rule (hidden while Getting ready); see jobGettingReady.ts.
import { canDeleteOnJobPage as canDelete, gettingReadyView } from "@/ui/jobGettingReady";
import { canShowFiles } from "@/ui/jobChangedFiles";
import { askWithAlert } from "@/ui/confirmAlert";
import { jobCommentary, progressButtonShown } from "@/ui/jobProgress";
import {
  EMPTY_LIVE_WINDOW,
  createLiveWordsPoller,
  liveWindowNote,
  nextLiveWindow,
  type LiveWindowState,
} from "@/ui/jobLiveWindow";
import { closeProgressPopup, openProgressPopup, progressPopupStillOpen } from "@/ui/jobProgressPopup";
import { plannedRequestLine } from "@/ui/featureJobRequest";
import { useGrowingBoxAboveKeyboard, type GrowingBox } from "@/ui/useGrowingBoxAboveKeyboard";

export default function JobScreen() {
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
  const rejectNoteRef = useRef<GrowingBox>(null);
  const sendBackNoteRef = useRef<GrowingBox>(null);
  const [job, setJob] = useState<JobView | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [, setTick] = useState(0);
  const [flow, setFlow] = useState<QuestionFlow>(startQuestionFlow());
  const [note, setNote] = useState("");
  const [backNote, setBackNote] = useState("");
  const [signOff, setSignOff] = useState<SignOffView | null>(null);
  const [expanded, setExpanded] = useState<Record<string, boolean>>({});
  const [branch, setBranch] = useState<string | null>(null);
  const [libCodeOpen, setLibCodeOpen] = useState(false);
  const [progressOpen, setProgressOpen] = useState(false);
  const progressOpenRef = useRef(false);
  progressOpenRef.current = progressOpen;
  const [deletedMessage, setDeletedMessage] = useState<string | null>(null);
  const [live, setLive] = useState<LiveWindowState>(EMPTY_LIVE_WINDOW);
  const [pickedOption, setPickedOption] = useState<number | null>(null);
  const questionAskedAt = job?.task_question?.at;
  useEffect(() => {
    setPickedOption(null);
  }, [questionAskedAt]);

  useFocusEffect(
    useCallback(() => {
      let active = true;
      const client = clientRef.current;
      const poller = createJobPoller({
        load: async () => {
          const token = await getToken();
          if (token) client.setToken(token);
          return loadJob(client, String(id));
        },
        onUpdate: (r) => {
          if (!active) return;
          if (r.ok) {
            if (r.value.kind === "deleted") {
              const v = jobDeletedView(progressOpenRef.current);
              setProgressOpen(v.progressOpen);
              setDeletedMessage(v.message);
              setJob(null);
              setLoadError(null);
              poller.stop();
            } else {
              setJob(r.value.job);
              setLoadError(null);
            }
          } else {
            setLoadError(r.message);
          }
        },
      });
      poller.start();
      // Re-render every second so the elapsed time ticks; it is derived from
      // the latest server job each time, never stored.
      const clock = setInterval(() => setTick((n) => n + 1), 1000);
      return () => {
        active = false;
        poller.stop();
        clearInterval(clock);
      };
    }, [id])
  );

  useEffect(() => {
    setActionError(null);
  }, [id]);

  // A new job, or a new set of waiting questions, starts again at question 1.
  const questionKey = job !== null ? pendingQuestions(job).map((q) => q.index).join(",") : "";
  useEffect(() => {
    setFlow(startQuestionFlow());
  }, [id, questionKey]);

  // A different job starts with the pop-up closed and an empty live window.
  useEffect(() => {
    setProgressOpen(false);
    setLive(EMPTY_LIVE_WINDOW);
  }, [id]);

  const jobState = job?.state ?? null;
  // When the job leaves clarifying/running the pop-up closes and the plain state line returns.
  useEffect(() => {
    if (jobState !== null) setProgressOpen((open) => progressPopupStillOpen(open, jobState));
  }, [jobState]);

  // FR133: when this job belongs to a feature, fetch it to know whether this is an earlier try.
  const [tryFeature, setTryFeature] = useState<FeatureView | null>(null);
  const [tryPolled, setTryPolled] = useState<Map<string, JobView>>(new Map());
  const featureId = job?.feature?.id;
  useEffect(() => {
    setTryFeature(null);
    if (featureId === undefined) return;
    let active = true;
    const client = clientRef.current;
    void (async () => {
      try {
        const token = await getToken();
        if (token) client.setToken(token);
        const f = await client.getFeature(featureId);
        if (active) setTryFeature(f);
        const l = await client.listJobs();
        if (active) setTryPolled(new Map(l.jobs.map((j) => [j.id, j])));
      } catch {
        // A failed fetch shows no banner and no error.
      }
    })();
    return () => {
      active = false;
    };
  }, [featureId, job?.id]);

  // The live-words poller runs only while the pop-up is open.
  useEffect(() => {
    if (!progressOpen) return;
    let active = true;
    const client = clientRef.current;
    const poller = createLiveWordsPoller({
      load: async () => {
        const token = await getToken();
        if (token) client.setToken(token);
        return client.getJobLive(String(id));
      },
      onUpdate: (r) => {
        if (active && r.ok) setLive((prev) => nextLiveWindow(prev, r.value));
      },
    });
    poller.start();
    return () => {
      active = false;
      poller.stop();
    };
  }, [id, progressOpen]);

  useEffect(() => {
    if (jobState !== "ready_for_sign_off") {
      setSignOff(null);
      return;
    }
    let active = true;
    void (async () => {
      const token = await getToken();
      if (token) clientRef.current.setToken(token);
      const r = await loadSignOff(clientRef.current, String(id));
      if (!active) return;
      if (r.ok) setSignOff(r.signOff);
      else setActionError(r.message);
    })();
    return () => {
      active = false;
    };
  }, [jobState, id]);

  const apply = useCallback((result: Result<{ job: JobView }>) => {
    if (result.ok) {
      setJob(result.job);
      setActionError(null);
    } else {
      setActionError(result.message);
    }
  }, []);

  if (deletedMessage !== null) {
    return (
      <SafeAreaView style={[styles.container, { backgroundColor: look.background }]}>
        <Text style={[styles.note, font, { color: look.textSecondary }]} testID="job-deleted">
          {deletedMessage}
        </Text>
      </SafeAreaView>
    );
  }

  if (job === null) {
    return (
      <SafeAreaView style={[styles.container, { backgroundColor: look.background }]}>
        <Text
          style={[styles.note, font, { color: loadError !== null ? look.danger : look.textSecondary }]}
          testID="job-loading"
        >
          {loadError ?? "Loading the job..."}
        </Text>
      </SafeAreaView>
    );
  }

  const view = toJobView(job, new Date());
  const questions = pendingQuestions(job);
  const proposal = pendingProposal(job);
  const plannedLine = plannedRequestLine(job, questions.length > 0 || proposal !== null);
  const objection = reviewObjection(job);
  const sentBack = sentBackNote(job);
  const untestable = untestableNote(job);
  const lockedCheckNote = lockedCheckSentBackNote(job);

  const actions = jobActions(job);
  const pkg = pendingPackage(job);
  const taskQ = pendingTaskQuestion(job);
  const cantShow = cantShowWait(job);
  const autoAdded = autoAddedPackages(job);
  const libStep = pendingLibraryStep(job);
  const libCode = libStep !== null ? libraryStepCode(libStep, libCodeOpen) : null;
  const stuck = stuckView(job);
  const featureLink = stuckFeatureJobLink(job);
  const gettingReady = gettingReadyView(job, tryFeature, new Date());
  const earlierTry = tryFeature !== null ? earlierTryOf(tryFeature, job.id, tryPolled) : null;
  const signOffModel = signOff !== null ? toSignOffView(signOff) : null;

  /** Runs an action; if the Mac says a reply is being written, asks again and retries with confirm. */
  const runConfirmable = async (call: (confirm?: boolean) => Promise<TaskAnswerResult>) => {
    /** A failed send may carry the reloaded job (task question); show it with the message. */
    const showFailure = (r: Exclude<TaskAnswerResult, { ok: true }>) => {
      setActionError(r.message);
      if ("job" in r && r.job !== undefined) setJob(r.job);
    };
    const result = await call();
    if (!result.ok && "needsConfirm" in result) {
      Alert.alert("Are you sure?", result.message, [
        { text: "Cancel", style: "cancel" },
        {
          text: "Go ahead",
          onPress: () => {
            void call(true).then((r) => {
              if (r.ok) apply(r);
              else if ("needsConfirm" in r) setActionError(r.message);
              else showFailure(r);
            });
          },
        },
      ]);
      return;
    }
    if (result.ok) apply(result);
    else showFailure(result);
  };

  const handleThrowAway = () => {
    Alert.alert(throwAwayPrompt(job), undefined, [
      { text: "Cancel", style: "cancel" },
      {
        text: "Throw away",
        style: "destructive",
        onPress: () => {
          void runConfirmable((c) => confirmThrowAway(clientRef.current, job.id, c));
        },
      },
    ]);
  };

  const handleDelete = async () => {
    const o = await confirmDeleteJob(askWithAlert("Delete"), clientRef.current, job.id);
    if (o.kind === "deleted") {
      const v = jobDeletedView(progressOpen);
      setProgressOpen(v.progressOpen);
      setDeletedMessage(v.message);
      setJob(null);
    } else if (o.kind === "failed") {
      setActionError(o.message);
    }
  };

  const handleSendBack = () =>
    runConfirmable((c) => sendBack(clientRef.current, job.id, backNote, c)).then(() => setBackNote(""));

  const handleApproveSignOff = async () => {
    const r = await approveSignOff(clientRef.current, job.id);
    if (r.ok) {
      setJob(r.job);
      setBranch(r.branch);
      setActionError(null);
    } else {
      setActionError(r.message);
    }
  };

  const questionView = questions.length > 0 ? questionFlowView(questions, flow) : null;

  /** Send from the check page: every answer in one request; a failure stays on the check page. */
  const handleSend = async () => {
    const result = await submitAnswers(
      clientRef.current,
      job.id,
      answersToSend(questions, flow),
      questions.map((q) => q.index)
    );
    if (result.ok) {
      apply(result);
      setFlow(startQuestionFlow());
    } else {
      setFlow(sendFailed(flow, result.message));
    }
  };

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
        {earlierTry !== null && (
          <View style={[styles.section, { borderTopColor: look.divider }]} testID="job-earlier-try">
            <Text style={[styles.line, font, { color: look.text }]} testID="job-earlier-try-line">
              {earlierTry.line}
            </Text>
            <Text style={[styles.line, font, { color: look.textSecondary }]} testID="job-earlier-try-latest-state">
              {`Latest try: ${earlierTry.latestState}`}
            </Text>
            <TouchableOpacity
              style={[styles.button, { backgroundColor: look.secondaryButton }]}
              onPress={() => router.push(`/job/${earlierTry.latestId}`)}
              accessibilityRole="link"
              testID="job-earlier-try-link"
            >
              <Text style={[styles.buttonText, font, { color: look.secondaryButtonText }]}>Open the latest try</Text>
            </TouchableOpacity>
          </View>
        )}
        <Text style={[styles.title, font, { color: look.text }]}>{job.project}</Text>
        <Text style={[styles.line, font, { color: look.textSecondary }]}>{job.request}</Text>
        {plannedLine !== null ? (
          <Text style={[styles.line, font, { color: look.textSecondary }]} testID="job-planned-request">
            {plannedLine}
          </Text>
        ) : null}
        {progressButtonShown(job.state) ? (
          <TouchableOpacity
            onPress={() => setProgressOpen(openProgressPopup(job.state))}
            accessibilityRole="button"
            accessibilityLabel="Show progress"
            testID="job-state-button"
          >
            <Text style={[styles.line, font, { color: look.accent }]} testID="job-state">
              {view.stateLabel}
            </Text>
          </TouchableOpacity>
        ) : (
          <Text style={[styles.line, font, { color: look.accent }]} testID="job-state">
            {view.stateLabel}
          </Text>
        )}
        {view.stageLabel !== null && (
          <Text style={[styles.line, font, { color: look.text }]}>{view.stageLabel}</Text>
        )}
        {view.taskLine !== null && (
          <Text style={[styles.line, font, { color: look.text }]}>{view.taskLine}</Text>
        )}
        {view.lastCheck !== null && (
          <Text
            style={[
              styles.line,
              font,
              { color: view.lastCheck.passed ? look.success : look.danger },
            ]}
          >
            {view.lastCheck.line}
          </Text>
        )}
        <Text style={[styles.line, font, { color: look.textSecondary }]} testID="job-elapsed">
          {view.elapsed}
        </Text>
        {loadError !== null && (
          <Text style={[styles.line, font, { color: look.danger }]}>{loadError}</Text>
        )}

        {questionView !== null && questionView.kind === "question" && (
          <View style={[styles.section, { borderTopColor: look.divider }]} testID="job-question">
            <Text style={[styles.line, font, { color: look.textSecondary }]} testID="job-question-position">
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
                  setFlow(recordAnswer(questions, flow, answerFromTap(questionView.question.index, o.index)))
                }
                testID={`job-option-${questionView.question.index}-${o.index}`}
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
              testID={`job-answer-input-${questionView.question.index}`}
            />
            <TouchableOpacity
              style={[
                styles.button,
                { backgroundColor: look.buttonPrimary },
                !questionView.nextEnabled && styles.dimmed,
              ]}
              onPress={() =>
                setFlow(
                  nextFromTyped(questions, flow, answerFromText(questionView.question.index, questionView.typed))
                )
              }
              disabled={!questionView.nextEnabled}
              testID="job-answer-next"
            >
              <Text style={[styles.buttonText, font, { color: look.onAccent }]}>Next</Text>
            </TouchableOpacity>
            {questionView.canBack && (
              <TouchableOpacity
                style={[styles.button, { backgroundColor: look.secondaryButton }]}
                onPress={() => setFlow(backQuestion(flow))}
                testID="job-question-back"
              >
                <Text style={[styles.buttonText, font, { color: look.secondaryButtonText }]}>Back</Text>
              </TouchableOpacity>
            )}
          </View>
        )}
        {questionView !== null && questionView.kind === "check" && (
          <View style={[styles.section, { borderTopColor: look.divider }]} testID="job-answers-check">
            <Text style={[styles.heading, font, { color: look.text }]}>Check your answers</Text>
            {questionView.rows.map((row) => (
              <TouchableOpacity
                key={row.step}
                style={[styles.choice, { borderColor: look.segmentBorder }]}
                onPress={() => setFlow(editAnswer(flow, row.step))}
                testID={`job-answers-change-${row.step}`}
              >
                <Text style={[font, { color: look.textSecondary }]}>{row.position}</Text>
                <Text style={[styles.line, font, { color: look.text }]}>{row.questionText}</Text>
                <Text style={[styles.line, font, { color: look.accent }]}>{row.answerLabel}</Text>
                <Text style={[styles.line, font, { color: look.textSecondary }]}>Tap to change</Text>
              </TouchableOpacity>
            ))}
            {questionView.sendError !== null && (
              <Text style={[styles.line, font, { color: look.danger }]} testID="job-answers-error">
                {questionView.sendError}
              </Text>
            )}
            <TouchableOpacity
              style={[styles.button, { backgroundColor: look.secondaryButton }]}
              onPress={() => setFlow(backQuestion(flow))}
              testID="job-question-back"
            >
              <Text style={[styles.buttonText, font, { color: look.secondaryButtonText }]}>Back</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.button, { backgroundColor: look.buttonPrimary }]}
              onPress={handleSend}
              testID="job-send-answers"
            >
              <Text style={[styles.buttonText, font, { color: look.onAccent }]}>Send</Text>
            </TouchableOpacity>
          </View>
        )}

        {lockedCheckNote !== null && (
          <View style={[styles.section, { borderTopColor: look.divider }]} testID="job-locked-check-note">
            <Text style={[styles.heading, font, { color: look.danger }]}>{lockedCheckNote.heading}</Text>
            {lockedCheckNote.lines.map((line, i) => (
              <Text key={i} style={[styles.line, font, { color: look.text }]}>
                {line}
              </Text>
            ))}
          </View>
        )}
        {proposal !== null && (
          <View style={[styles.section, { borderTopColor: look.divider }]}>
            <Text style={[styles.heading, font, { color: look.text }]}>Check these scenarios</Text>
            {untestable !== null && (
              <View testID="job-untestable-note">
                <Text style={[styles.heading, font, { color: look.danger }]}>{untestable.heading}</Text>
                {untestable.lines.map((line, i) => (
                  <Text key={i} style={[styles.line, font, { color: look.text }]}>
                    {line}
                  </Text>
                ))}
              </View>
            )}
            {proposal.lines.map((line, i) => {
              const box = proposalLineBoxes(proposal.lines)[i]!;
              const boxStyle = {
                backgroundColor: look.surface,
                paddingHorizontal: 12,
                ...(box.first
                  ? { borderTopLeftRadius: 10, borderTopRightRadius: 10, paddingTop: 12, marginTop: 8 }
                  : { paddingTop: 4 }),
                ...(box.last ? { borderBottomLeftRadius: 10, borderBottomRightRadius: 10, paddingBottom: 12 } : {}),
              };
              return box.kind === "scenario" ? (
                <View key={i} style={boxStyle}>
                  <Text style={[styles.line, font, { color: look.text, fontWeight: "700", marginTop: 0 }]}>
                    {line.text}
                  </Text>
                </View>
              ) : (
                <StepRow
                  key={i}
                  line={line.text}
                  isNew={line.isNew}
                  look={look}
                  style={boxStyle}
                  textStyle={[styles.line, font, { marginTop: 0 }]}
                />
              );
            })}
            {objection !== null && (
              <View>
                <Text style={[styles.heading, font, { color: look.danger }]}>{objection.heading}</Text>
                {objection.lines.map((line, i) => (
                  <Text key={i} style={[styles.line, font, { color: look.text }]}>
                    {line}
                  </Text>
                ))}
              </View>
            )}
            {sentBack !== null && (
              <View testID="job-sent-back-note">
                <Text style={[styles.heading, font, { color: look.danger }]}>{sentBack.heading}</Text>
                {sentBack.lines.map((line, i) => (
                  <Text key={i} style={[styles.line, font, { color: look.text }]}>
                    {line}
                  </Text>
                ))}
              </View>
            )}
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
              value={note}
              onChangeText={setNote}
              placeholder="What should change?"
              placeholderTextColor={look.placeholder}
              multiline
              ref={rejectNoteRef}
              onContentSizeChange={() => keepBoxAboveKeyboard(rejectNoteRef.current)}
              testID="job-reject-note"
            />
            <TouchableOpacity
              style={[styles.button, { backgroundColor: look.buttonPrimary }]}
              onPress={async () => apply(await approve(clientRef.current, job.id))}
              testID="job-approve"
            >
              <Text style={[styles.buttonText, font, { color: look.onAccent }]}>Approve</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.button, { backgroundColor: look.buttonPrimary }]}
              onPress={async () => {
                const result = await reject(clientRef.current, job.id, note);
                if (result.ok) setNote("");
                apply(result);
              }}
              testID="job-reject"
            >
              <Text style={[styles.buttonText, font, { color: look.onAccent }]}>Reject</Text>
            </TouchableOpacity>
          </View>
        )}

        {autoAdded !== null && (
          <View style={[styles.section, { borderTopColor: look.divider }]}>
            <Text style={[styles.line, font, { color: look.textSecondary }]} testID="job-auto-packages">
              {autoAdded}
            </Text>
          </View>
        )}

        {pkg !== null && (
          <View style={[styles.section, { borderTopColor: look.divider }]} testID="job-package">
            <Text style={[styles.heading, font, { color: look.text }]}>Package request</Text>
            <Text style={[styles.line, font, { color: look.text }]}>
              {pkg.package} {pkg.version} ({pkg.registry})
            </Text>
            <Text style={[styles.line, font, { color: look.textSecondary }]}>{pkg.reason}</Text>
            <TouchableOpacity
              style={[styles.button, { backgroundColor: look.buttonPrimary }]}
              onPress={() => runConfirmable((c) => allowPackage(clientRef.current, job.id, c))}
              testID="job-package-allow"
            >
              <Text style={[styles.buttonText, font, { color: look.onAccent }]}>Allow</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.button, { backgroundColor: look.buttonPrimary }]}
              onPress={() => runConfirmable((c) => refusePackage(clientRef.current, job.id, c))}
              testID="job-package-refuse"
            >
              <Text style={[styles.buttonText, font, { color: look.onAccent }]}>Refuse</Text>
            </TouchableOpacity>
          </View>
        )}

        {taskQ !== null && (
          <View style={[styles.section, { borderTopColor: look.divider }]} testID="job-task-question">
            <Text style={[styles.heading, font, { color: look.text }]} testID="job-task-question-heading">
              Question about task {taskQ.taskNumber}
            </Text>
            <Text style={[styles.line, font, { color: look.text }]} testID="job-task-question-text">
              {taskQ.question}
            </Text>
            <Text style={[styles.line, font, { color: look.textSecondary }]} testID="job-task-question-asked">
              Asked {formatUpdatedAt(taskQ.askedAt)}
            </Text>
            {taskQ.options.map((option, i) => (
              <TouchableOpacity
                key={i}
                style={[
                  styles.choice,
                  { borderColor: pickedOption === i ? look.accent : look.segmentBorder },
                  pickedOption === i && { backgroundColor: look.inputBackground },
                ]}
                onPress={() => setPickedOption(i)}
                accessibilityState={{ selected: pickedOption === i }}
                testID={`job-task-question-option-${i}`}
              >
                <Text style={[styles.line, font, { color: pickedOption === i ? look.accent : look.text }]}>{option}</Text>
              </TouchableOpacity>
            ))}
            <TouchableOpacity
              style={[styles.button, { backgroundColor: look.buttonPrimary }, pickedOption === null && styles.dimmed]}
              onPress={() => {
                if (pickedOption === null) return;
                void runConfirmable(async (c) => {
                  const r = await sendTaskAnswer(clientRef.current, job.id, pickedOption, c);
                  if (r.ok || !("needsConfirm" in r)) setPickedOption(null);
                  return r;
                });
              }}
              disabled={pickedOption === null}
              testID="job-task-question-send"
            >
              <Text style={[styles.buttonText, font, { color: look.onAccent }]}>Send</Text>
            </TouchableOpacity>
          </View>
        )}

        {libStep !== null && (
          <View style={[styles.section, { borderTopColor: look.divider }]} testID="job-library-step">
            <Text style={[styles.heading, font, { color: look.text }]}>Library step replacement</Text>
            <Text style={[styles.line, font, { color: look.text }]} testID="job-library-step-sentence">
              {libStep.step}
            </Text>
            <Text style={[styles.line, font, { color: look.textSecondary }]}>{libStep.where}</Text>
            <Text style={[styles.line, font, { color: look.textSecondary }]} testID="job-library-step-reason">
              {libStep.reason}
            </Text>
            <TouchableOpacity onPress={() => setLibCodeOpen((o) => !o)} testID="job-library-step-code-toggle">
              <Text style={[styles.line, font, { color: look.accent }]}>
                {libCodeOpen ? "Hide old and new code" : "Show old and new code"}
              </Text>
            </TouchableOpacity>
            {libCode !== null && (
              <View>
                <Text style={[styles.line, font, { color: look.textSecondary }]}>Old code</Text>
                <Text style={[styles.mono, font, { color: look.text }]} testID="job-library-step-old-code">
                  {libCode.oldCode}
                </Text>
                <Text style={[styles.line, font, { color: look.textSecondary }]}>New code</Text>
                <Text style={[styles.mono, font, { color: look.text }]} testID="job-library-step-new-code">
                  {libCode.newCode}
                </Text>
              </View>
            )}
            <TouchableOpacity
              style={[styles.button, { backgroundColor: look.buttonPrimary }]}
              onPress={() => runConfirmable((c) => allowLibraryStep(clientRef.current, job.id, c))}
              testID="job-library-step-allow"
            >
              <Text style={[styles.buttonText, font, { color: look.onAccent }]}>Allow</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.button, { backgroundColor: look.buttonPrimary }]}
              onPress={() => runConfirmable((c) => refuseLibraryStep(clientRef.current, job.id, c))}
              testID="job-library-step-refuse"
            >
              <Text style={[styles.buttonText, font, { color: look.onAccent }]}>Refuse</Text>
            </TouchableOpacity>
          </View>
        )}

        {cantShow !== null && (
          <View style={[styles.section, { borderTopColor: look.divider }]} testID="job-cant-show">
            <Text style={[styles.line, font, { color: look.text }]} testID="job-cant-show-text">
              {cantShow.text}
            </Text>
            <Text style={[styles.line, font, { color: look.textSecondary }]} testID="job-cant-show-since">
              Waiting since {formatUpdatedAt(cantShow.waitingSince)}
            </Text>
            <Text style={[styles.line, font, { color: look.textSecondary }]} testID="job-cant-show-waiting-for">
              Waiting for: {cantShow.waitingFor}
            </Text>
            {cantShow.canCarryOn && (
              <TouchableOpacity
                style={[styles.button, { backgroundColor: look.buttonPrimary }]}
                onPress={() => runConfirmable((c) => carryOn(clientRef.current, job.id, c))}
                testID="job-cant-show-carry-on"
              >
                <Text style={[styles.buttonText, font, { color: look.onAccent }]}>Carry on</Text>
              </TouchableOpacity>
            )}
            {cantShow.canStop && (
              <TouchableOpacity
                style={[styles.button, { backgroundColor: look.buttonPrimary }]}
                onPress={async () => apply(await stop(clientRef.current, job.id))}
                testID="job-cant-show-stop"
              >
                <Text style={[styles.buttonText, font, { color: look.onAccent }]}>Stop</Text>
              </TouchableOpacity>
            )}
          </View>
        )}

        {stuck !== null && (
          <View style={[styles.section, { borderTopColor: look.divider }]} testID="job-stuck">
            <Text style={[styles.heading, font, { color: look.danger }]}>
              Stuck{stuck.failingCheck !== "" ? `: ${stuck.failingCheck} is failing` : ""}
            </Text>
            {stuck.output !== "" && (
              <Text style={[styles.mono, font, { color: look.text }]} testID="job-stuck-output">
                {stuck.output}
              </Text>
            )}
            {stuck.tried.length > 0 && (
              <Text style={[styles.line, font, { color: look.textSecondary }]}>What was tried:</Text>
            )}
            {stuck.tried.map((step, i) => (
              <Text key={i} style={[styles.line, font, { color: look.text }]}>
                {`\u2022 ${step}`}
              </Text>
            ))}
          </View>
        )}

        {signOffModel !== null && job.state === "ready_for_sign_off" && (
          <View style={[styles.section, { borderTopColor: look.divider }]} testID="job-signoff">
            <Text style={[styles.heading, font, { color: look.text }]}>Ready for sign-off</Text>
            {signOffModel.scenarios.length > 0 && (
              <>
                <SectionLabel text={signOffLabels(signOffModel).scenarios} look={look} />
                <View style={{ backgroundColor: look.surface, borderRadius: 10, padding: 12, gap: 8 }}>
                  {signOffModel.scenarios.map((s, i) => (
                    <View key={`s${i}`} style={{ flexDirection: "row" }}>
                      <Text
                        style={[font, { width: 20, color: s.passed ? look.success : look.danger }]}
                      >
                        {resultMark(s.passed)}
                      </Text>
                      <Text
                        style={[styles.line, font, { flex: 1, color: s.passed ? look.success : look.danger }]}
                      >
                        {s.line}
                      </Text>
                    </View>
                  ))}
                </View>
              </>
            )}
            {signOffModel.checks.length > 0 && (
              <>
                <SectionLabel text={signOffLabels(signOffModel).checks} look={look} />
                <View style={{ backgroundColor: look.surface, borderRadius: 10, padding: 12, gap: 8 }}>
                  {signOffModel.checks.map((c, i) => (
                    <View key={`c${i}`} style={{ flexDirection: "row" }}>
                      <Text
                        style={[font, { width: 20, color: c.exitStatus === 0 ? look.success : look.danger }]}
                      >
                        {resultMark(c.exitStatus === 0)}
                      </Text>
                      <Text
                        style={[
                          styles.line,
                          font,
                          { flex: 1, color: c.exitStatus === 0 ? look.success : look.danger },
                        ]}
                      >
                        {c.line}
                      </Text>
                    </View>
                  ))}
                </View>
              </>
            )}
            <View testID="signoff-files">
              {signOffModel.files.map((f) => (
                <View key={f.path}>
                  <TouchableOpacity
                    onPress={() => setExpanded((e) => ({ ...e, [f.path]: !e[f.path] }))}
                    testID={`signoff-file-${f.path}`}
                  >
                    <Text style={[styles.line, font, { color: look.accent }]}>
                      {f.path}  {f.line}
                    </Text>
                  </TouchableOpacity>
                  {expanded[f.path] === true &&
                    f.diffLines.map((d, i) => (
                      <Text
                        key={i}
                        style={[
                          styles.mono,
                          font,
                          {
                            color:
                              d.kind === "add"
                                ? look.success
                                : d.kind === "remove"
                                  ? look.danger
                                  : d.kind === "header"
                                    ? look.accent
                                    : look.text,
                          },
                        ]}
                      >
                        {d.text}
                      </Text>
                    ))}
                </View>
              ))}
            </View>
            <TouchableOpacity
              style={[styles.button, { backgroundColor: look.buttonPrimary }]}
              onPress={handleApproveSignOff}
              testID="signoff-approve"
            >
              <Text style={[styles.buttonText, font, { color: look.onAccent }]}>Approve</Text>
            </TouchableOpacity>
          </View>
        )}

        {branch !== null && (
          <Text style={[styles.line, font, { color: look.success }]} testID="job-branch">
            {`Branch: ${branch}`}
          </Text>
        )}

        {featureLink !== null && (
          <View style={[styles.section, { borderTopColor: look.divider }]}>
            <Text style={[styles.line, font, { color: look.text }]} testID="job-feature-line">
              {featureLink.line}
            </Text>
            <TouchableOpacity
              style={[styles.button, { backgroundColor: look.secondaryButton }]}
              onPress={() => router.push(`/feature/${featureLink.featureId}`)}
              accessibilityRole="link"
              testID="job-feature-link"
            >
              <Text style={[styles.buttonText, font, { color: look.secondaryButtonText }]}>Open feature</Text>
            </TouchableOpacity>
          </View>
        )}

        {gettingReady !== null && (
          <View style={[styles.section, { borderTopColor: look.divider }]}>
            <Text style={[styles.line, font, { color: look.text }]} testID="job-getting-ready-line">
              {gettingReady.line}
            </Text>
            <Text style={[styles.line, font, { color: look.text }]} testID="job-getting-ready-elapsed">
              {`Elapsed: ${gettingReady.elapsed}`}
            </Text>
            <TouchableOpacity
              style={[styles.button, { backgroundColor: look.secondaryButton }]}
              onPress={() => router.push(`/feature/${gettingReady.featureId}`)}
              accessibilityRole="link"
              testID="job-getting-ready-feature-link"
            >
              <Text style={[styles.buttonText, font, { color: look.secondaryButtonText }]}>Open feature</Text>
            </TouchableOpacity>
          </View>
        )}

        {actions.sendBack && (
          <View style={[styles.section, { borderTopColor: look.divider }]}>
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
              value={backNote}
              onChangeText={setBackNote}
              placeholder="What should change?"
              placeholderTextColor={look.placeholder}
              multiline
              ref={sendBackNoteRef}
              onContentSizeChange={() => keepBoxAboveKeyboard(sendBackNoteRef.current)}
              testID="job-sendback-note"
            />
            <TouchableOpacity
              style={[styles.button, { backgroundColor: look.buttonPrimary }]}
              onPress={handleSendBack}
              testID="job-sendback"
            >
              <Text style={[styles.buttonText, font, { color: look.onAccent }]}>Send back</Text>
            </TouchableOpacity>
          </View>
        )}
        {canShowFiles(job) && (
          <TouchableOpacity
            style={[styles.button, { backgroundColor: look.secondaryButton }]}
            onPress={() => router.push(`/job-files/${job.id}`)}
            accessibilityRole="button"
            testID="job-files-changed"
          >
            <Text style={[styles.buttonText, font, { color: look.secondaryButtonText }]}>Files changed</Text>
          </TouchableOpacity>
        )}
        {actions.stop && (
          <TouchableOpacity
            style={[styles.button, { backgroundColor: look.buttonPrimary }]}
            onPress={async () => apply(await stop(clientRef.current, job.id))}
            testID="job-stop"
          >
            <Text style={[styles.buttonText, font, { color: look.onAccent }]}>Stop</Text>
          </TouchableOpacity>
        )}
        {actions.resume && (
          <TouchableOpacity
            style={[styles.button, { backgroundColor: look.buttonPrimary }]}
            onPress={() => runConfirmable((c) => resume(clientRef.current, job.id, c))}
            testID="job-resume"
          >
            <Text style={[styles.buttonText, font, { color: look.onAccent }]}>Resume</Text>
          </TouchableOpacity>
        )}
        {actions.throwAway && (
          <TouchableOpacity
            style={[styles.button, { backgroundColor: look.danger }]}
            onPress={handleThrowAway}
            testID="job-throw-away"
          >
            <Text style={[styles.buttonText, font, { color: look.onAccent }]}>Throw away</Text>
          </TouchableOpacity>
        )}

        {actionError !== null && (
          <Text style={[styles.line, font, { color: look.danger }]} testID="job-action-error">
            {actionError}
          </Text>
        )}

        {canDelete(job) && (
          <TouchableOpacity
            style={[styles.button, { backgroundColor: look.danger }]}
            onPress={handleDelete}
            accessibilityRole="button"
            testID="job-delete"
          >
            <Text style={[styles.buttonText, font, { color: look.onAccent }]}>Delete job</Text>
          </TouchableOpacity>
        )}
      </ScrollView>
      </KeyboardAvoidingView>
      <Modal
        visible={progressOpen}
        animationType="slide"
        onRequestClose={() => setProgressOpen(closeProgressPopup())}
        testID="job-progress-popup"
      >
        <SafeAreaView style={[styles.container, { backgroundColor: look.background }]}>
          <View style={styles.content}>
            <TouchableOpacity
              style={[styles.button, { backgroundColor: look.secondaryButton }]}
              onPress={() => setProgressOpen(closeProgressPopup())}
              accessibilityRole="button"
              testID="job-progress-close"
            >
              <Text style={[styles.buttonText, font, { color: look.secondaryButtonText }]}>Close</Text>
            </TouchableOpacity>
          </View>
          <ScrollView style={styles.popupPart} contentContainerStyle={styles.content} testID="job-progress-commentary">
            {jobCommentary(job).map((c, i) => (
              <Text key={i} style={[styles.line, font, { color: look.text }]}>
                {c.text}
              </Text>
            ))}
          </ScrollView>
          <ScrollView
            style={[styles.popupPart, { borderTopColor: look.divider, borderTopWidth: StyleSheet.hairlineWidth }]}
            contentContainerStyle={styles.content}
            testID="job-progress-live"
          >
            {liveWindowNote(live, job) !== null && (
              <Text style={[styles.line, font, { color: look.textSecondary }]}>{liveWindowNote(live, job)}</Text>
            )}
            <Text style={[styles.mono, font, { color: look.text }]}>{live.words}</Text>
          </ScrollView>
        </SafeAreaView>
      </Modal>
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
  mono: { fontSize: 12, marginTop: 2 },
  buttonText: { fontSize: 16, fontWeight: "600" },
  dimmed: { opacity: 0.4 },
  popupPart: { flex: 1 },
});
