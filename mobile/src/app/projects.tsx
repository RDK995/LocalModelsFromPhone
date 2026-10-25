/**
 * Projects screen (FR63, FR64): Ken Code lists the Mac's projects with
 * "ready" or the plain reason one is not ready, and creates a new project
 * from a name and a language. Ken-GPT never links here. FR86 (M51zv): the
 * create form rises above the on-screen keyboard.
 */

import React, { useCallback, useRef, useState } from "react";
import {
  ActivityIndicator,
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
import { useFocusEffect, useRouter } from "expo-router";
import { useHeaderHeight } from "expo-router/react-navigation";
import { useAppMode } from "@/ui/useAppMode";
import { useLook } from "@/ui/useLook";
import { getToken } from "@/api/secureStoreToken";
import { createAPIClient } from "@/api/expoFetchClient";
import {
  LANGUAGE_CHOICES,
  loadProjects,
  projectFormMessage,
  showProjectsEntry,
  submitNewProject,
  validateProjectName,
  type ProjectRow,
} from "@/ui/projectsScreen";
import { jobsRouteForProject } from "@/ui/projectJobsRoute";

export default function ProjectsScreen() {
  const mode = useAppMode();
  const router = useRouter();
  const headerHeight = useHeaderHeight();
  const look = useLook();
  const font = { fontFamily: look.fontFamily };
  const clientRef = useRef(createAPIClient());
  const [rows, setRows] = useState<ProjectRow[]>([]);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [name, setName] = useState("");
  const [language, setLanguage] = useState<(typeof LANGUAGE_CHOICES)[number]["value"]>(
    LANGUAGE_CHOICES[0].value
  );
  const [createError, setCreateError] = useState<string | null>(null);
  const [createTappedEmpty, setCreateTappedEmpty] = useState(false);
  const [isCreating, setIsCreating] = useState(false);

  const reload = useCallback(async () => {
    const token = await getToken();
    if (token) clientRef.current.setToken(token);
    const result = await loadProjects(clientRef.current);
    if (result.ok) {
      setRows(result.rows);
      setLoadError(null);
    } else {
      setLoadError(result.message);
    }
    setIsLoading(false);
  }, []);

  useFocusEffect(
    useCallback(() => {
      if (showProjectsEntry(mode)) {
        reload();
      }
    }, [mode, reload])
  );

  const handleCreate = useCallback(async () => {
    if (name === "") {
      setCreateTappedEmpty(true);
      return;
    }
    if (validateProjectName(name) !== null) return; // the live message already shows
    setIsCreating(true);
    setCreateError(null);
    const token = await getToken();
    if (token) clientRef.current.setToken(token);
    const result = await submitNewProject(clientRef.current, name, language);
    setIsCreating(false);
    if (result.ok) {
      setName("");
      setCreateTappedEmpty(false);
      await reload();
    } else {
      setCreateError(result.message);
    }
  }, [name, language, reload]);

  const formMessage = projectFormMessage({ name, createTappedEmpty, serverError: createError });

  if (!showProjectsEntry(mode)) {
    return (
      <SafeAreaView style={[styles.container, { backgroundColor: look.background }]}>
        <Text style={[styles.note, font, { color: look.textSecondary }]}>
          Projects are in Ken Code.
        </Text>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: look.background }]}>
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === "ios" ? "padding" : undefined}
        keyboardVerticalOffset={headerHeight}
      >
        {isLoading ? (
          <View style={styles.flex}>
            <ActivityIndicator color={look.spinner} style={styles.spinner} />
          </View>
        ) : (
          <FlatList
            style={styles.flex}
            keyboardShouldPersistTaps="handled"
            keyboardDismissMode="on-drag"
            data={rows}
            keyExtractor={(row) => row.name}
            ListHeaderComponent={
              loadError !== null ? (
                <Text style={[styles.error, font, { color: look.danger }]} testID="projects-error">
                  {loadError}
                </Text>
              ) : null
            }
            renderItem={({ item }) => (
              <TouchableOpacity
                style={[styles.row, { borderBottomColor: look.divider }]}
                onPress={() => router.push(jobsRouteForProject(item.name))}
                testID={`project-row-${item.name}`}
              >
                <Text style={[styles.rowName, font, { color: look.text }]}>{item.name}</Text>
                <Text style={[styles.rowMeta, font, { color: look.textSecondary }]}>
                  {item.languageLabel}
                </Text>
                <Text
                  style={[
                    styles.rowMeta,
                    font,
                    { color: item.status === "ready" ? look.success : look.textSecondary },
                  ]}
                >
                  {item.status}
                </Text>
              </TouchableOpacity>
            )}
          />
        )}

        <View style={[styles.form, { borderTopColor: look.divider }]}>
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
            value={name}
            onChangeText={setName}
            placeholder="project-name"
            placeholderTextColor={look.placeholder}
            autoCapitalize="none"
            autoCorrect={false}
            testID="project-name-input"
          />
          <View style={styles.choices}>
            {LANGUAGE_CHOICES.map((choice) => {
              const selected = choice.value === language;
              return (
                <TouchableOpacity
                  key={choice.value}
                  style={[
                    styles.choice,
                    {
                      borderColor: look.segmentBorder,
                      backgroundColor: selected ? look.segmentSelected : look.background,
                    },
                  ]}
                  onPress={() => setLanguage(choice.value)}
                >
                  <Text
                    style={[
                      font,
                      { color: selected ? look.segmentTextSelected : look.segmentText },
                    ]}
                  >
                    {choice.label}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>
          {formMessage !== null && (
            <Text style={[styles.error, font, { color: look.danger }]} testID="project-create-error">
              {formMessage}
            </Text>
          )}
          <TouchableOpacity
            style={[styles.createButton, { backgroundColor: look.buttonPrimary }]}
            onPress={handleCreate}
            disabled={isCreating}
            testID="project-create"
          >
            <Text style={[styles.createText, font, { color: look.onAccent }]}>Create</Text>
          </TouchableOpacity>
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  flex: { flex: 1 },
  spinner: { marginTop: 24 },
  note: { padding: 20, fontSize: 16 },
  row: { padding: 16, borderBottomWidth: StyleSheet.hairlineWidth },
  rowName: { fontSize: 16, fontWeight: "600" },
  rowMeta: { fontSize: 14, marginTop: 2 },
  error: { padding: 16, fontSize: 14 },
  form: { padding: 16, borderTopWidth: StyleSheet.hairlineWidth },
  input: { borderWidth: 1, borderRadius: 8, padding: 12, fontSize: 16 },
  choices: { flexDirection: "row", marginTop: 12 },
  choice: { borderWidth: 1, borderRadius: 8, paddingVertical: 8, paddingHorizontal: 14, marginRight: 8 },
  createButton: { marginTop: 12, borderRadius: 8, padding: 14, alignItems: "center" },
  createText: { fontSize: 16, fontWeight: "600" },
});
