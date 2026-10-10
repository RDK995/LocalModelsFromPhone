/**
 * Job screen (FR65, FR66, FR74): one job, kept current while the screen is
 * open. Shows its state, stage, task, last check and elapsed time, and lets the
 * owner answer questions, approve or reject scenarios, or cancel a queued job.
 * Nothing is stored on the phone; the Mac is the source of truth.
 */

import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  SafeAreaView,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { useFocusEffect, useLocalSearchParams } from "expo-router";
import type { JobAnswerInput, JobView } from "@shared/api";
import { useLook } from "@/ui/useLook";
import { getToken } from "@/api/secureStoreToken";
import { createAPIClient } from "@/api/expoFetchClient";
import {
  answerFromTap,
  answerFromText,
  approve,
  canCancel,
  cancel,
  createJobPoller,
  pendingProposal,
  pendingQuestions,
  reject,
  submitAnswers,
  toJobView,
  type Result,
} from "@/ui/jobsScreen";

export default function JobScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const look = useLook();
  const font = { fontFamily: look.fontFamily };
  const clientRef = useRef(createAPIClient());
  const [job, setJob] = useState<JobView | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [, setTick] = useState(0);
  const [taps, setTaps] = useState<Record<number, JobAnswerInput>>({});
  const [typed, setTyped] = useState<Record<number, string>>({});
  const [note, setNote] = useState("");

  useFocusEffect(
    useCallback(() => {
      let active = true;
      const client = clientRef.current;
      const poller = createJobPoller({
        load: async () => {
          const token = await getToken();
          if (token) client.setToken(token);
          return client.getJob(String(id));
        },
        onUpdate: (r) => {
          if (!active) return;
          if (r.ok) {
            setJob(r.value);
            setLoadError(null);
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

  const apply = useCallback((result: Result<{ job: JobView }>) => {
    if (result.ok) {
      setJob(result.job);
      setActionError(null);
    } else {
      setActionError(result.message);
    }
  }, []);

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

  const handleSend = async () => {
    const answers: JobAnswerInput[] = [];
    for (const q of questions) {
      const text = answerFromText(q.index, typed[q.index] ?? "");
      const given = text ?? taps[q.index];
      if (given) answers.push(given);
    }
    apply(
      await submitAnswers(
        clientRef.current,
        job.id,
        answers,
        questions.map((q) => q.index)
      )
    );
  };

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: look.background }]}>
      <ScrollView contentContainerStyle={styles.content}>
        <Text style={[styles.title, font, { color: look.text }]}>{job.project}</Text>
        <Text style={[styles.line, font, { color: look.textSecondary }]}>{job.request}</Text>
        <Text style={[styles.line, font, { color: look.accent }]} testID="job-state">
          {view.stateLabel}
        </Text>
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

        {questions.map((q) => (
          <View key={q.index} style={[styles.section, { borderTopColor: look.divider }]}>
            <Text style={[styles.heading, font, { color: look.text }]}>{q.text}</Text>
            {q.options.map((o) => {
              const selected = taps[q.index]?.option === o.index && !typed[q.index];
              return (
                <TouchableOpacity
                  key={o.index}
                  style={[
                    styles.choice,
                    {
                      borderColor: look.segmentBorder,
                      backgroundColor: selected ? look.segmentSelected : look.background,
                    },
                  ]}
                  onPress={() => {
                    setTyped((t) => ({ ...t, [q.index]: "" }));
                    setTaps((t) => ({ ...t, [q.index]: answerFromTap(q.index, o.index) }));
                  }}
                  testID={`job-option-${q.index}-${o.index}`}
                >
                  <Text
                    style={[font, { color: selected ? look.segmentTextSelected : look.segmentText }]}
                  >
                    {o.suggested ? `${o.label} (suggested)` : o.label}
                  </Text>
                </TouchableOpacity>
              );
            })}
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
              value={typed[q.index] ?? ""}
              onChangeText={(text) => setTyped((t) => ({ ...t, [q.index]: text }))}
              placeholder="Or type your own answer"
              placeholderTextColor={look.placeholder}
              testID={`job-answer-input-${q.index}`}
            />
          </View>
        ))}
        {questions.length > 0 && (
          <TouchableOpacity
            style={[styles.button, { backgroundColor: look.buttonPrimary }]}
            onPress={handleSend}
            testID="job-send-answers"
          >
            <Text style={[styles.buttonText, font, { color: look.onAccent }]}>Send</Text>
          </TouchableOpacity>
        )}

        {proposal !== null && (
          <View style={[styles.section, { borderTopColor: look.divider }]}>
            <Text style={[styles.heading, font, { color: look.text }]}>Check these scenarios</Text>
            {proposal.lines.map((line, i) => (
              <Text key={i} style={[styles.line, font, { color: look.text }]}>
                {line.text}
                {line.isNew ? `  ${line.label}` : ""}
              </Text>
            ))}
            <TouchableOpacity
              style={[styles.button, { backgroundColor: look.buttonPrimary }]}
              onPress={async () => apply(await approve(clientRef.current, job.id))}
              testID="job-approve"
            >
              <Text style={[styles.buttonText, font, { color: look.onAccent }]}>Approve</Text>
            </TouchableOpacity>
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
              testID="job-reject-note"
            />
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

        {actionError !== null && (
          <Text style={[styles.line, font, { color: look.danger }]} testID="job-action-error">
            {actionError}
          </Text>
        )}

        {canCancel(job) && (
          <TouchableOpacity
            style={[styles.button, { backgroundColor: look.buttonPrimary }]}
            onPress={async () => apply(await cancel(clientRef.current, job.id))}
            testID="job-cancel"
          >
            <Text style={[styles.buttonText, font, { color: look.onAccent }]}>Cancel job</Text>
          </TouchableOpacity>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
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
});
