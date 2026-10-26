/**
 * Jobs screen (FR65, FR66, FR74): Ken Code lists the Mac's jobs, kept current
 * while the screen is open, starts a new job from a ready project, and taps
 * "Run queue" in run-on-my-word mode. Nothing is stored on the phone: every
 * value is read from the Mac. Ken-GPT never links here. FR86 (M51zv): the
 * New job form rises above the on-screen keyboard. FR90 (M51zzza): a row of
 * project choices above the list filters the jobs on the phone (starts on All,
 * never stored). FR96 (M51zzzj): "Delete all dead jobs" asks once, deletes every
 * dead job under the current filter, and drops them from the list at once.
 */

import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  FlatList,
  KeyboardAvoidingView,
  Platform,
  SafeAreaView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { useFocusEffect, useLocalSearchParams, useRouter } from "expo-router";
import { useHeaderHeight } from "expo-router/react-navigation";
import type { JobView, Project, QueueMode } from "@shared/api";
import { useAppMode } from "@/ui/useAppMode";
import { useLook } from "@/ui/useLook";
import { getToken } from "@/api/secureStoreToken";
import { createAPIClient } from "@/api/expoFetchClient";
import { showProjectsEntry } from "@/ui/projectsScreen";
import {
  createJobPoller,
  loadProjectsWithToken,
  readyProjectChoices,
  runQueue,
  showRunQueue,
  submitNewJob,
  toJobRows,
} from "@/ui/jobsScreen";
import {
  ALL_PROJECTS,
  filterJobsByProject,
  newJobProjectAfterFilter,
  noJobsForProjectMessage,
  projectFilterChoices,
  type ProjectFilter,
} from "@/ui/jobsProjectFilter";
import { confirmDeleteDead, withoutJobs } from "@/ui/jobDelete";
import { askWithAlert } from "@/ui/confirmAlert";
import { filterFromJobsParam, newJobProjectFromRoute } from "@/ui/projectJobsRoute";

export default function JobsScreen() {
  const mode = useAppMode();
  const headerHeight = useHeaderHeight();
  const look = useLook();
  const router = useRouter();
  const { project: projectParam } = useLocalSearchParams<{ project?: string | string[] }>();
  const paramKey = filterFromJobsParam(projectParam);
  const preselectedFor = useRef<string | null>(null);
  const font = { fontFamily: look.fontFamily };
  const clientRef = useRef(createAPIClient());
  const [jobs, setJobs] = useState<JobView[]>([]);
  const [queueMode, setQueueMode] = useState<QueueMode | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [projects, setProjects] = useState<Project[]>([]);
  const [filter, setFilter] = useState<ProjectFilter>(ALL_PROJECTS);
  const [project, setProject] = useState<string | null>(null);
  const [request, setRequest] = useState("");
  const [createError, setCreateError] = useState<string | null>(null);
  const [isCreating, setIsCreating] = useState(false);
  const [queueMessage, setQueueMessage] = useState<string | null>(null);
  const [deleteDeadMessage, setDeleteDeadMessage] = useState<string | null>(null);

  useFocusEffect(
    useCallback(() => {
      if (!showProjectsEntry(mode)) return undefined;
      let active = true;
      const client = clientRef.current;
      const poller = createJobPoller({
        load: async () => {
          const token = await getToken();
          if (token) client.setToken(token);
          return client.listJobs();
        },
        onUpdate: (r) => {
          if (!active) return;
          if (r.ok) {
            setJobs(r.value.jobs);
            setQueueMode(r.value.queue_mode);
            setLoadError(null);
          } else {
            setLoadError(r.message);
          }
        },
      });
      poller.start();
      // A failed load leaves projects as they are; the job list's own error line reports an unreachable Mac.
      loadProjectsWithToken(client, getToken).then((r) => {
        if (active && r.ok) setProjects(r.projects);
      });
      return () => {
        active = false;
        poller.stop();
      };
    }, [mode])
  );

  // FR89: a project tap opens Jobs filtered to that project; the menu passes nothing (All).
  useEffect(() => {
    setFilter(filterFromJobsParam(projectParam));
  }, [projectParam]);

  // FR89: preselect that project in New job once its list has loaded, once per parameter value.
  useEffect(() => {
    if (paramKey === null || projects.length === 0 || preselectedFor.current === paramKey) return;
    preselectedFor.current = paramKey;
    setProject((current) => newJobProjectFromRoute(current, projectParam, projects));
  }, [paramKey, projectParam, projects]);

  const handleCreate = useCallback(async () => {
    setIsCreating(true);
    setCreateError(null);
    const result = await submitNewJob(clientRef.current, project, request);
    setIsCreating(false);
    if (result.ok) {
      setRequest("");
      router.push(`/job/${result.job.id}`);
    } else {
      setCreateError(result.message);
    }
  }, [project, request, router]);

  const handleRunQueue = useCallback(async () => {
    setQueueMessage(null);
    const result = await runQueue(clientRef.current);
    if (!result.ok) setQueueMessage(result.message);
  }, []);

  const handleDeleteDead = useCallback(async () => {
    setDeleteDeadMessage(null);
    const o = await confirmDeleteDead(askWithAlert("Delete"), clientRef.current, filter);
    if (o.kind === "done") {
      setJobs((j) => withoutJobs(j, o.ids));
      setDeleteDeadMessage(o.message);
    } else if (o.kind === "failed") setDeleteDeadMessage(o.message);
  }, [filter]);

  if (!showProjectsEntry(mode)) {
    return (
      <SafeAreaView style={[styles.container, { backgroundColor: look.background }]}>
        <Text style={[styles.note, font, { color: look.textSecondary }]}>
          Jobs are in Ken Code.
        </Text>
      </SafeAreaView>
    );
  }

  const choices = readyProjectChoices(projects);
  const rows = toJobRows(filterJobsByProject(jobs, filter, projects));
  const emptyMessage = noJobsForProjectMessage(filter, rows.length);

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: look.background }]}>
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === "ios" ? "padding" : undefined}
        keyboardVerticalOffset={headerHeight}
      >
        <FlatList
          style={styles.flex}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="on-drag"
          data={rows}
          keyExtractor={(row) => row.id}
          ListEmptyComponent={
            emptyMessage !== null ? (
              <Text style={[styles.note, font, { color: look.textSecondary }]} testID="jobs-filter-empty">
                {emptyMessage}
              </Text>
            ) : null
          }
          ListHeaderComponent={
            <View>
              <View style={styles.filterRow}>
                {projectFilterChoices(projects).map((choice) => {
                  const selected = choice.project === filter;
                  return (
                    <TouchableOpacity
                      key={choice.testID}
                      style={[
                        styles.choice,
                        {
                          borderColor: look.segmentBorder,
                          backgroundColor: selected ? look.segmentSelected : look.background,
                        },
                      ]}
                      onPress={() => {
                        setFilter(choice.project);
                        setProject((current) => newJobProjectAfterFilter(current, choice.project, projects));
                      }}
                      testID={choice.testID}
                    >
                      <Text
                        style={[font, { color: selected ? look.segmentTextSelected : look.segmentText }]}
                      >
                        {choice.label}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>
              {loadError !== null && (
                <Text style={[styles.error, font, { color: look.danger }]} testID="jobs-error">
                  {loadError}
                </Text>
              )}
              {queueMode !== null && showRunQueue(queueMode) && (
                <TouchableOpacity
                  style={[styles.button, { backgroundColor: look.buttonPrimary }]}
                  onPress={handleRunQueue}
                  testID="run-queue"
                >
                  <Text style={[styles.buttonText, font, { color: look.onAccent }]}>Run queue</Text>
                </TouchableOpacity>
              )}
              {queueMessage !== null && (
                <Text style={[styles.error, font, { color: look.danger }]}>{queueMessage}</Text>
              )}
            </View>
          }
          ListFooterComponent={
            <View>
              <TouchableOpacity
                style={styles.link}
                onPress={handleDeleteDead}
                accessibilityRole="link"
                testID="jobs-delete-dead"
              >
                <Text style={[styles.linkText, font, { color: look.accent }]}>Delete all dead jobs</Text>
              </TouchableOpacity>
              {deleteDeadMessage !== null && (
                <Text style={[styles.error, font, { color: look.textSecondary }]} testID="jobs-delete-dead-message">
                  {deleteDeadMessage}
                </Text>
              )}
            </View>
          }
          renderItem={({ item }) => (
            <TouchableOpacity
              style={[styles.row, { borderBottomColor: look.divider }]}
              onPress={() => router.push(`/job/${item.id}`)}
              testID={`job-row-${item.id}`}
            >
              <Text style={[styles.rowName, font, { color: look.text }]}>{item.project}</Text>
              <Text style={[styles.rowMeta, font, { color: look.textSecondary }]} numberOfLines={2}>
                {item.request}
              </Text>
              <Text style={[styles.rowMeta, font, { color: look.accent }]}>{item.stateLabel}</Text>
            </TouchableOpacity>
          )}
        />

        <View style={[styles.form, { borderTopColor: look.divider }]}>
          <Text style={[styles.heading, font, { color: look.text }]}>New job</Text>
          <View style={styles.choices}>
            {choices.map((name) => {
              const selected = name === project;
              return (
                <TouchableOpacity
                  key={name}
                  style={[
                    styles.choice,
                    {
                      borderColor: look.segmentBorder,
                      backgroundColor: selected ? look.segmentSelected : look.background,
                    },
                  ]}
                  onPress={() => setProject(name)}
                  testID={`job-project-${name}`}
                >
                  <Text
                    style={[font, { color: selected ? look.segmentTextSelected : look.segmentText }]}
                  >
                    {name}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>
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
            value={request}
            onChangeText={setRequest}
            placeholder="What do you want changed?"
            placeholderTextColor={look.placeholder}
            multiline
            testID="job-request-input"
          />
          {createError !== null && (
            <Text style={[styles.error, font, { color: look.danger }]} testID="job-create-error">
              {createError}
            </Text>
          )}
          <TouchableOpacity
            style={[styles.button, { backgroundColor: look.buttonPrimary }]}
            onPress={handleCreate}
            disabled={isCreating}
            testID="job-create"
          >
            <Text style={[styles.buttonText, font, { color: look.onAccent }]}>Create</Text>
          </TouchableOpacity>
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  flex: { flex: 1 },
  note: { padding: 20, fontSize: 16 },
  row: { padding: 16, borderBottomWidth: StyleSheet.hairlineWidth },
  rowName: { fontSize: 16, fontWeight: "600" },
  rowMeta: { fontSize: 14, marginTop: 2 },
  error: { padding: 16, fontSize: 14 },
  heading: { fontSize: 16, fontWeight: "600", marginBottom: 8 },
  form: { padding: 16, borderTopWidth: StyleSheet.hairlineWidth },
  input: { borderWidth: 1, borderRadius: 8, padding: 12, fontSize: 16, minHeight: 72 },
  filterRow: { flexDirection: "row", flexWrap: "wrap", padding: 12, paddingBottom: 4 },
  choices: { flexDirection: "row", flexWrap: "wrap", marginBottom: 12 },
  choice: { borderWidth: 1, borderRadius: 8, paddingVertical: 8, paddingHorizontal: 14, marginRight: 8, marginBottom: 8 },
  button: { margin: 12, borderRadius: 8, padding: 14, alignItems: "center" },
  buttonText: { fontSize: 16, fontWeight: "600" },
  link: { padding: 16, alignSelf: "center" },
  linkText: { fontSize: 14, textDecorationLine: "underline" },
});
