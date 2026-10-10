/**
 * Conversations screen (FR7/FR8, M3-T2): lists every stored conversation
 * (M3-T1) newest first, lets the user start a new one, open one, or delete
 * one. This is the landing screen once a token is present (see
 * app-routing/initialRoute.ts and setup.tsx).
 */

import React, { useCallback, useRef, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  FlatList,
  RefreshControl,
  SafeAreaView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { useFocusEffect, useRouter } from "expo-router";
import { useAppMode } from "@/ui/useAppMode";
import { useLook } from "@/ui/useLook";
import { BrandHeaderTitle } from "@/ui/BrandHeaderTitle";
import { createConversationStore } from "@/store/conversationStore";
import { asyncStoragePort } from "@/store/asyncStorage";
import { getToken } from "@/api/secureStoreToken";
import { createAPIClient } from "@/api/expoFetchClient";
import { showProjectsEntry } from "@/ui/projectsScreen";
import {
  loadListBanner,
  toMarkedRows,
  type MarkedRow,
} from "@/ui/codingListMarks";

export default function ConversationsScreen() {
  const [rows, setRows] = useState<MarkedRow[]>([]);
  const [banner, setBanner] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const router = useRouter();
  // Each mode lists and creates only its own conversations (FR51).
  const mode = useAppMode();
  const storeRef = useRef(createConversationStore(asyncStoragePort));
  const clientRef = useRef(createAPIClient());
  const look = useLook();
  const font = { fontFamily: look.fontFamily };

  const load = useCallback(async (isPullToRefresh: boolean) => {
    if (isPullToRefresh) {
      setIsRefreshing(true);
    }
    try {
      const conversations = await storeRef.current.list(mode);
      setRows(toMarkedRows(conversations));
      if (mode === "coding") {
        // Server state is only for the banner; a failure falls back to the bare banner.
        let nextBanner: string | null;
        try {
          const token = await getToken();
          if (token) clientRef.current.setToken(token);
          nextBanner = await loadListBanner(
            token ? clientRef.current : { getState: () => Promise.reject(new Error("no token")) },
            mode
          );
        } catch {
          nextBanner = "KEN CODE";
        }
        setBanner(nextBanner);
      } else {
        setBanner(null);
      }
    } finally {
      setIsLoading(false);
      setIsRefreshing(false);
    }
  }, [mode]);

  // Refresh every time this screen gains focus, so a conversation
  // created/deleted elsewhere (or on a previous visit) is reflected without
  // a manual pull-to-refresh -- same pattern as models.tsx.
  useFocusEffect(
    useCallback(() => {
      load(false);
    }, [load])
  );

  const handleRefresh = useCallback(() => {
    load(true);
  }, [load]);

  const handleNewChat = useCallback(async () => {
    const conversation = await storeRef.current.create(undefined, { mode });
    router.push({ pathname: "/chat", params: { id: conversation.id } });
  }, [router, mode]);

  const handleOpen = useCallback(
    (id: string) => {
      router.push({ pathname: "/chat", params: { id } });
    },
    [router]
  );

  const handleDelete = useCallback(
    (row: MarkedRow) => {
      Alert.alert(
        "Delete conversation",
        `Delete "${row.title}"? This cannot be undone.`,
        [
          { text: "Cancel", style: "cancel" },
          {
            text: "Delete",
            style: "destructive",
            onPress: async () => {
              await storeRef.current.delete(row.id);
              load(false);
            },
          },
        ]
      );
    },
    [load]
  );

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: look.background }]}>
      <View style={[styles.header, { borderBottomColor: look.divider }]}>
        <BrandHeaderTitle screen="conversations" mode={mode} />
        <View style={styles.headerLinks}>
          {showProjectsEntry(mode) && (
            <TouchableOpacity
              onPress={() => router.push("/projects")}
              testID="projects-entry"
            >
              <Text style={[styles.headerLink, font, { color: look.accent }]}>Projects</Text>
            </TouchableOpacity>
          )}
          {showProjectsEntry(mode) && (
            <TouchableOpacity
              onPress={() => router.push("/jobs")}
              testID="jobs-entry"
            >
              <Text style={[styles.headerLink, font, { color: look.accent }]}>Jobs</Text>
            </TouchableOpacity>
          )}
          <TouchableOpacity onPress={() => router.push("/models")}>
            <Text style={[styles.headerLink, font, { color: look.accent }]}>Models</Text>
          </TouchableOpacity>
          <TouchableOpacity onPress={() => router.push("/settings")}>
            <Text style={[styles.headerLink, font, { color: look.accent }]}>Settings</Text>
          </TouchableOpacity>
        </View>
      </View>

      {banner !== null && (
        <View
          style={[styles.banner, { borderColor: look.border }]}
          testID="coding-banner"
        >
          <Text style={[styles.bannerText, font, { color: look.success }]}>{banner}</Text>
        </View>
      )}

      <TouchableOpacity
        style={[styles.newChatButton, { backgroundColor: look.buttonPrimary }]}
        onPress={handleNewChat}
      >
        <Text style={[styles.newChatButtonText, font, { color: look.onAccent }]}>New chat</Text>
      </TouchableOpacity>

      {isLoading ? (
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color={look.spinner} />
        </View>
      ) : (
        <FlatList
          data={rows}
          keyExtractor={(item) => item.id}
          contentContainerStyle={
            rows.length === 0 ? styles.emptyListContent : undefined
          }
          refreshControl={
            <RefreshControl refreshing={isRefreshing} onRefresh={handleRefresh} />
          }
          ListEmptyComponent={
            <View style={styles.emptyContainer}>
              <Text style={[styles.emptyText, font, { color: look.textSecondary }]}>
                No conversations yet. Tap "New chat" to start one.
              </Text>
            </View>
          }
          renderItem={({ item }) => (
            <TouchableOpacity
              style={[styles.row, { borderBottomColor: look.divider }]}
              onPress={() => handleOpen(item.id)}
              onLongPress={() => handleDelete(item)}
            >
              <Text style={[styles.rowTitle, font, { color: look.text }]}>{item.title}</Text>
              {item.tag !== null && (
                <Text style={[styles.tag, font, { color: look.danger, borderColor: look.danger }]}>
                  {item.tag}
                </Text>
              )}
              <Text style={[styles.rowUpdated, font, { color: look.textMuted }]}>{item.updatedLabel}</Text>
            </TouchableOpacity>
          )}
        />
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  header: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingHorizontal: 20,
    paddingVertical: 12,
    borderBottomWidth: 1,
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: "bold",
  },
  headerLinks: {
    flexDirection: "row",
    gap: 16,
  },
  headerLink: {
    fontSize: 16,
    fontWeight: "500",
  },
  banner: {
    borderWidth: 1,
    borderRadius: 4,
    marginHorizontal: 20,
    marginTop: 12,
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  bannerText: {
    fontSize: 13,
    fontWeight: "600",
  },
  tag: {
    fontSize: 11,
    borderWidth: 1,
    borderRadius: 3,
    paddingHorizontal: 5,
    marginLeft: 8,
  },
  newChatButton: {
    borderRadius: 8,
    marginHorizontal: 20,
    marginTop: 12,
    marginBottom: 4,
    paddingVertical: 10,
    alignItems: "center",
  },
  newChatButtonText: {
    fontWeight: "600",
    fontSize: 14,
  },
  loadingContainer: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  emptyListContent: {
    flexGrow: 1,
  },
  emptyContainer: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 40,
  },
  emptyText: {
    fontSize: 14,
    textAlign: "center",
  },
  row: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingHorizontal: 20,
    paddingVertical: 14,
    borderBottomWidth: 1,
  },
  rowTitle: {
    fontSize: 15,
    flexShrink: 1,
  },
  rowUpdated: {
    fontSize: 12,
  },
});
