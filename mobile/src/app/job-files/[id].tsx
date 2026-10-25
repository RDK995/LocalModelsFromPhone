/**
 * Files changed screen (FR97): the files a ready-for-sign-off or approved job
 * changed, with lines added and removed; tapping one shows the whole file
 * read-only with added lines green and removed lines red at their place.
 * Nothing is stored on the phone; the Mac is the source of truth.
 */

import React, { useEffect, useRef, useState } from "react";
import { SafeAreaView, ScrollView, StyleSheet, Text, TouchableOpacity, View } from "react-native";
import { Stack, useLocalSearchParams } from "expo-router";
import { useLook } from "@/ui/useLook";
import { getToken } from "@/api/secureStoreToken";
import { createAPIClient } from "@/api/expoFetchClient";
import {
  loadJobFile,
  loadJobFiles,
  toFileRows,
  toFileViewLines,
  type FileRow,
  type FileViewLine,
} from "@/ui/jobChangedFiles";

export default function JobFilesScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const look = useLook();
  const font = { fontFamily: look.fontFamily };
  const clientRef = useRef(createAPIClient());
  const [rows, setRows] = useState<FileRow[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [lines, setLines] = useState<FileViewLine[] | null>(null);
  const [refusal, setRefusal] = useState<string | null>(null);
  const [openPath, setOpenPath] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    void (async () => {
      const token = await getToken();
      if (token) clientRef.current.setToken(token);
      const r = await loadJobFiles(clientRef.current, String(id));
      if (!active) return;
      if (r.ok) {
        setRows(toFileRows(r.files));
        setError(null);
      } else {
        setError(r.message);
      }
    })();
    return () => {
      active = false;
    };
  }, [id]);

  const openFile = async (path: string) => {
    setOpenPath(path);
    setLines(null);
    setRefusal(null);
    const token = await getToken();
    if (token) clientRef.current.setToken(token);
    const r = await loadJobFile(clientRef.current, String(id), path);
    if (r.ok) setLines(toFileViewLines(r.file));
    else setRefusal(r.message);
  };

  const colorFor = (role: FileViewLine["colorRole"]) =>
    role === "success" ? look.success : role === "danger" ? look.danger : look.text;

  if (openPath !== null) {
    return (
      <SafeAreaView style={[styles.container, { backgroundColor: look.background }]}>
        <Stack.Screen options={{ title: "Files changed", headerShown: true }} />
        <View style={styles.content}>
          <TouchableOpacity
            style={[styles.button, { backgroundColor: look.secondaryButton }]}
            onPress={() => setOpenPath(null)}
            accessibilityRole="button"
            testID="job-file-back"
          >
            <Text style={[styles.buttonText, font, { color: look.secondaryButtonText }]}>Back to files</Text>
          </TouchableOpacity>
          <Text style={[styles.line, font, { color: look.text }]}>{openPath}</Text>
        </View>
        {refusal !== null && (
          <Text style={[styles.note, font, { color: look.danger }]} testID="job-file-refusal">
            {refusal}
          </Text>
        )}
        {lines !== null && (
          <ScrollView contentContainerStyle={styles.content} testID="job-file-view">
            {lines.map((l, i) => (
              <Text key={i} style={[styles.mono, font, { color: colorFor(l.colorRole) }]}>
                {l.text}
              </Text>
            ))}
          </ScrollView>
        )}
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: look.background }]}>
      <Stack.Screen options={{ title: "Files changed", headerShown: true }} />
      {error !== null && (
        <Text style={[styles.note, font, { color: look.danger }]} testID="job-files-error">
          {error}
        </Text>
      )}
      {error === null && rows === null && (
        <Text style={[styles.note, font, { color: look.textSecondary }]}>Loading the changed files...</Text>
      )}
      {rows !== null && (
        <ScrollView contentContainerStyle={styles.content}>
          {rows.map((row) => (
            <TouchableOpacity
              key={row.path}
              style={[styles.choice, { borderColor: look.segmentBorder }]}
              onPress={() => void openFile(row.path)}
              testID={`job-file-row-${row.path}`}
            >
              <Text style={[styles.line, font, { color: look.text }]}>{row.path}</Text>
              <Text style={[styles.line, font, { color: look.textSecondary }]}>
                {row.statusWord !== "" ? `${row.line} ${row.statusWord}` : row.line}
              </Text>
            </TouchableOpacity>
          ))}
        </ScrollView>
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  content: { padding: 16 },
  note: { padding: 20, fontSize: 16 },
  line: { fontSize: 14, marginTop: 6 },
  choice: { borderWidth: 1, borderRadius: 8, padding: 12, marginBottom: 8 },
  button: { marginTop: 12, borderRadius: 8, padding: 14, alignItems: "center" },
  buttonText: { fontSize: 16, fontWeight: "600" },
  mono: { fontSize: 12, marginTop: 2 },
});
