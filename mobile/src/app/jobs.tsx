/**
 * Jobs screen (FR65, FR66, FR74): Ken Code lists the Mac's jobs, kept current
 * while the screen is open, starts a new job from a ready project, and taps
 * "Run queue" in run-on-my-word mode. Nothing is stored on the phone: every
 * value is read from the Mac. Ken-GPT never links here. FR86 (M51zv): the
 * New job form rises above the on-screen keyboard. FR90 (M51zzza): a row of
 * project choices above the list filters the jobs on the phone (starts on All,
 * never stored). FR96 (M51zzzj): "Delete all dead jobs" asks once, deletes every
 * dead job under the current filter, and drops them from the list at once.
 * FR99 (M51zzzn): New job has no project row; it uses the Jobs filter's project, and on
 * All or a not-ready project the form gives way to a short message.
 * FR109 (M63b): Features | Jobs tabs under the filter row; opens on Features, never
 * stored; Jobs lists single jobs only; each tab has its own new-item form.
 * FR109 (M63c): the Features tab shows one card per feature, every card closed
 * each time the screen opens; tap a card to show its jobs.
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
import type { FeatureView, JobView, Project, QueueMode } from "@shared/api";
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
  newJobTarget,
  projectFilterChoices,
  type ProjectFilter,
} from "@/ui/jobsProjectFilter";
import { confirmDeleteDead, withoutJobs } from "@/ui/jobDelete";
import { askWithAlert } from "@/ui/confirmAlert";
import { filterFromJobsParam } from "@/ui/projectJobsRoute";
import {
  filterFeaturesByProject,
  submitNewFeature,
  toFeatureRows,
} from "@/ui/featuresList";
import {
  INITIAL_JOBS_TAB,
  JOBS_TABS,
  newFeatureFormTarget,
  noFeaturesMessage,
  noSingleJobsMessage,
  singleJobsOnly,
  tabBarStyle,
  tabItemStyle,
  tabLabelStyle,
  type JobsTab,
} from "@/ui/jobsTabs";
import {
  INITIAL_OPEN_CARDS,
  JOB_ROW_CHEVRON,
  REQUEST_MAX_LINES,
  barPartStyle,
  cardArrow,
  cardHint,
  cardJobRowStyle,
  cardStyle,
  hintTextStyle,
  jobsBoxStyle,
  openFeatureButtonStyle,
  openFeatureButtonTextStyle,
  requestTextStyle,
  toFeatureCards,
  toggleOpenCard,
} from "@/ui/featureCards";

export default function JobsScreen() {
  const mode = useAppMode();
  const headerHeight = useHeaderHeight();
  const look = useLook();
  const router = useRouter();
  const { project: projectParam } = useLocalSearchParams<{ project?: string | string[] }>();
  const font = { fontFamily: look.fontFamily };
  const clientRef = useRef(createAPIClient());
  const [jobs, setJobs] = useState<JobView[]>([]);
  const [queueMode, setQueueMode] = useState<QueueMode | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [projects, setProjects] = useState<Project[]>([]);
  const [filter, setFilter] = useState<ProjectFilter>(ALL_PROJECTS);
  const [tab, setTab] = useState<JobsTab>(INITIAL_JOBS_TAB);
  const [request, setRequest] = useState("");
  const [createError, setCreateError] = useState<string | null>(null);
  const [isCreating, setIsCreating] = useState(false);
  const [queueMessage, setQueueMessage] = useState<string | null>(null);
  const [deleteDeadMessage, setDeleteDeadMessage] = useState<string | null>(null);
  const [openCards, setOpenCards] = useState<ReadonlySet<string>>(() => new Set(INITIAL_OPEN_CARDS));
  const [openPlanned, setOpenPlanned] = useState<ReadonlySet<string>>(() => new Set());
  const [features, setFeatures] = useState<FeatureView[]>([]);
  const [featureDescription, setFeatureDescription] = useState("");
  const [featureError, setFeatureError] = useState<string | null>(null);
  const [isCreatingFeature, setIsCreatingFeature] = useState(false);

  useFocusEffect(
    useCallback(() => {
      setTab(INITIAL_JOBS_TAB);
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
      // A failed feature load keeps the features shown; the job list's own error line reports an unreachable Mac.
      const featurePoller = createJobPoller({
        load: async () => {
          const token = await getToken();
          if (token) client.setToken(token);
          return client.listFeatures();
        },
        onUpdate: (r) => {
          if (active && r.ok) setFeatures(r.value.features);
        },
      });
      featurePoller.start();
      // A failed load leaves projects as they are; the job list's own error line reports an unreachable Mac.
      loadProjectsWithToken(client, getToken).then((r) => {
        if (active && r.ok) setProjects(r.projects);
      });
      return () => {
        active = false;
        poller.stop();
        featurePoller.stop();
      };
    }, [mode])
  );

  // FR89: a project tap opens Jobs filtered to that project; the menu passes nothing (All).
  useEffect(() => {
    setFilter(filterFromJobsParam(projectParam));
    setTab(INITIAL_JOBS_TAB);
  }, [projectParam]);

  const target = newJobTarget(filter, projects, readyProjectChoices(projects));

  const handleCreate = useCallback(async () => {
    setIsCreating(true);
    setCreateError(null);
    const result = await submitNewJob(clientRef.current, target.kind === "form" ? target.project : null, request);
    setIsCreating(false);
    if (result.ok) {
      setRequest("");
      router.push(`/job/${result.job.id}`);
    } else {
      setCreateError(result.message);
    }
  }, [target, request, router]);

  const featureTarget = newFeatureFormTarget(filter, projects, readyProjectChoices(projects));

  const handleCreateFeature = useCallback(async () => {
    setIsCreatingFeature(true);
    setFeatureError(null);
    const result = await submitNewFeature(clientRef.current, featureTarget.kind === "form" ? featureTarget.project : null, featureDescription);
    setIsCreatingFeature(false);
    if (result.ok) {
      setFeatureDescription("");
      router.push(`/feature/${result.feature.id}`);
    } else {
      setFeatureError(result.message);
    }
  }, [featureTarget, featureDescription, router]);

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

  const rows = toJobRows(singleJobsOnly(filterJobsByProject(jobs, filter, projects)));
  const featureRows = toFeatureRows(filterFeaturesByProject(features, filter, projects));
  const featureCards = toFeatureCards(features, jobs, filter, projects);
  const emptyMessage = noSingleJobsMessage(filter, rows.length);
  const featuresEmptyMessage = noFeaturesMessage(filter, featureRows.length);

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
          data={tab === "jobs" ? rows : []}
          keyExtractor={(row) => row.id}
          ListEmptyComponent={
            tab === "jobs" && emptyMessage !== null ? (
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
                      onPress={() => setFilter(choice.project)}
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
              <View style={tabBarStyle(look)} testID="jobs-tab-bar">
                {JOBS_TABS.map((t) => {
                  const selected = t.tab === tab;
                  return (
                    <TouchableOpacity
                      key={t.testID}
                      style={tabItemStyle(look, selected)}
                      onPress={() => setTab(t.tab)}
                      accessibilityRole="tab"
                      accessibilityState={{ selected }}
                      testID={t.testID}
                    >
                      <Text style={[font, tabLabelStyle(look, selected)]}>{t.label}</Text>
                    </TouchableOpacity>
                  );
                })}
              </View>
              {tab === "features" && featureCards.map((card) => {
                const open = openCards.has(card.id);
                return (
                  <View key={card.id} style={cardStyle(look)} testID={`feature-card-${card.id}`}>
                    <TouchableOpacity
                      onPress={() => setOpenCards((o) => toggleOpenCard(o, card.id))}
                      accessibilityRole="button"
                      accessibilityState={{ expanded: open }}
                      testID={`feature-card-toggle-${card.id}`}
                    >
                      <View style={styles.cardTitleRow}>
                        <Text style={[styles.rowName, styles.cardTitle, font, { color: look.text }]} testID={`feature-card-title-${card.id}`}>
                          {card.title}
                        </Text>
                        {card.projectLabel !== null && (
                          <Text style={[styles.rowMeta, font, { color: look.textSecondary }]} testID={`feature-card-project-${card.id}`}>
                            {card.projectLabel}
                          </Text>
                        )}
                        <Text style={[styles.cardArrow, font, { color: look.textSecondary }]} testID={`feature-card-arrow-${card.id}`}>
                          {cardArrow(open)}
                        </Text>
                      </View>
                      <Text
                        numberOfLines={REQUEST_MAX_LINES}
                        ellipsizeMode="tail"
                        style={[font, requestTextStyle(look)]}
                        testID={`feature-card-request-${card.id}`}
                      >
                        {card.request}
                      </Text>
                      <View style={styles.bar} testID={`feature-card-bar-${card.id}`}>
                        {card.bar.map((part, n) => (
                          <View
                            key={n}
                            style={[styles.barPart, barPartStyle(part, look)]}
                            testID={`feature-card-part-${card.id}-${n}`}
                          />
                        ))}
                      </View>
                      <View style={{ flexDirection: "row", justifyContent: "space-between" }} testID={`feature-card-status-row-${card.id}`}>
                        <View style={styles.cardStatusLeft}>
                          <Text style={[styles.rowMeta, font, { color: look.accent }]} testID={`feature-card-state-${card.id}`}>
                            {card.stateWords}
                          </Text>
                          {card.waitingWords !== null && (
                            <Text style={[styles.rowMeta, font, { color: look.danger }]} testID={`feature-card-waiting-${card.id}`}>
                              {card.waitingWords}
                            </Text>
                          )}
                        </View>
                        {card.checksWords !== null && (
                          <Text style={[styles.rowMeta, font, { color: look.textSecondary }]} testID={`feature-card-checks-${card.id}`}>
                            {card.checksWords}
                          </Text>
                        )}
                      </View>
                      <Text style={[styles.cardHint, font, hintTextStyle(look)]} testID={`feature-card-hint-${card.id}`}>
                        {cardHint(card.jobs.length, open)}
                      </Text>
                    </TouchableOpacity>
                    {openCards.has(card.id) && (
                      <>
                        <View style={jobsBoxStyle(look)} testID={`feature-card-jobs-${card.id}`}>
                          {card.jobs.map((j) => {
                            const plannedKey = `${card.id}-${j.number}`;
                            return (
                              <View key={j.number}>
                                <TouchableOpacity
                                  style={cardJobRowStyle(look)}
                                  onPress={() =>
                                    j.target.kind === "job"
                                      ? router.push(`/job/${j.target.jobId}`)
                                      : setOpenPlanned((o) => toggleOpenCard(o, plannedKey))
                                  }
                                  testID={`feature-card-job-${card.id}-${j.number}`}
                                >
                                  <Text style={[styles.rowMeta, font, { color: look.textSecondary }]}>{`${j.number}.`}</Text>
                                  <Text style={[styles.rowMeta, styles.cardJobName, font, { color: look.text }]}>{j.title}</Text>
                                  <Text style={[styles.rowMeta, font, { color: look.accent }]}>{j.stateWords}</Text>
                                  <Text style={[styles.rowMeta, styles.cardJobChevron, font, { color: look.textSecondary }]}>{JOB_ROW_CHEVRON}</Text>
                                </TouchableOpacity>
                                {j.target.kind === "planned" && openPlanned.has(plannedKey) && (
                                  <View testID={`feature-card-planned-${card.id}-${j.number}`}>
                                    <Text style={[styles.rowMeta, font, { color: look.textSecondary }]}>{j.target.request}</Text>
                                    <Text style={[styles.rowMeta, font, { color: look.textSecondary }]}>{j.target.buildsOn}</Text>
                                  </View>
                                )}
                              </View>
                            );
                          })}
                        </View>
                        <TouchableOpacity
                          style={openFeatureButtonStyle(look)}
                          onPress={() => router.push(`/feature/${card.id}`)}
                          accessibilityRole="button"
                          testID={`feature-card-open-${card.id}`}
                        >
                          <Text style={[font, openFeatureButtonTextStyle(look)]}>Open feature ›</Text>
                        </TouchableOpacity>
                      </>
                    )}
                  </View>
                );
              })}
              {tab === "features" && featuresEmptyMessage !== null && (
                <Text style={[styles.note, font, { color: look.textSecondary }]} testID="features-empty">
                  {featuresEmptyMessage}
                </Text>
              )}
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
              {tab === "jobs" && (
                <>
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
                </>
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

        {tab === "features" && (
          <View style={[styles.form, { borderTopColor: look.divider }]}>
            <Text style={[styles.heading, font, { color: look.text }]}>New feature</Text>
            {featureTarget.kind === "form" ? (
              <>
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
                  value={featureDescription}
                  onChangeText={setFeatureDescription}
                  placeholder="What feature do you want?"
                  placeholderTextColor={look.placeholder}
                  multiline
                  testID="feature-description-input"
                />
                {featureError !== null && (
                  <Text style={[styles.error, font, { color: look.danger }]} testID="feature-create-error">
                    {featureError}
                  </Text>
                )}
                <TouchableOpacity
                  style={[styles.button, { backgroundColor: look.buttonPrimary }]}
                  onPress={handleCreateFeature}
                  disabled={isCreatingFeature}
                  testID="feature-create"
                >
                  <Text style={[styles.buttonText, font, { color: look.onAccent }]}>Ask for feature</Text>
                </TouchableOpacity>
              </>
            ) : (
              featureTarget.message !== null && (
                <Text style={[styles.note, font, { color: look.textSecondary }]} testID="feature-new-message">
                  {featureTarget.message}
                </Text>
              )
            )}
          </View>
        )}
        {tab === "jobs" && (
          <View style={[styles.form, { borderTopColor: look.divider }]}>
            <Text style={[styles.heading, font, { color: look.text }]}>New job</Text>
            {target.kind === "form" ? (
              <>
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
              </>
            ) : (
              target.message !== null && (
                <Text style={[styles.note, font, { color: look.textSecondary }]} testID="job-new-message">
                  {target.message}
                </Text>
              )
            )}
          </View>
        )}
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
  choice: { borderWidth: 1, borderRadius: 8, paddingVertical: 8, paddingHorizontal: 14, marginRight: 8, marginBottom: 8 },
  button: { margin: 12, borderRadius: 8, padding: 14, alignItems: "center" },
  buttonText: { fontSize: 16, fontWeight: "600" },
  bar: { flexDirection: "row", marginTop: 6 },
  barPart: { flex: 1, height: 8, borderRadius: 4, marginRight: 4 },
  cardTitleRow: { flexDirection: "row", alignItems: "center" },
  cardTitle: { flex: 1 },
  cardArrow: { fontSize: 16, marginLeft: 8 },
  cardStatusLeft: { flexShrink: 1 },
  cardHint: { marginTop: 6 },
  cardJobName: { flex: 1, marginLeft: 8 },
  cardJobChevron: { marginLeft: 8, fontSize: 18 },
  link: { padding: 16, alignSelf: "center" },
  linkText: { fontSize: 14, textDecorationLine: "underline" },
});
