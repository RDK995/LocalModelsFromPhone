/**
 * Models screen: lists every model installed on the Mac and marks the one
 * that is actually resident right now, including a model another tool on
 * the Mac loaded that the phone never asked for (F2 / edge case at
 * .harness/requirements.md lines 128-129). Load and Unload each start the
 * operation on the server, then poll `GET /v1/state` until it finishes,
 * showing a busy label meanwhile and, on a failed load, the server's failure
 * reason (FR3, FR4, FR5).
 *
 * If the server answers `confirmation_required` (a reply is still being
 * generated, or the resident model wasn't loaded by this app), an
 * `Alert.alert` warns the user and asks them to confirm before retrying with
 * `confirm: true` (FR6). Cancelling leaves the screen exactly as it was: no
 * busy label, no error, nothing sent to the server.
 */

import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  FlatList,
  RefreshControl,
  SafeAreaView,
  StyleSheet,
  Text,
  View,
  Alert,
  TouchableOpacity,
} from "react-native";
import { useFocusEffect, useNavigation, useRouter } from "expo-router";
import type { StateResponse } from "@shared/api";
import { getToken } from "@/api/secureStoreToken";
import { createAPIClient } from "@/api/expoFetchClient";
import { UnauthorizedError } from "@/api/client";
import { UNAUTHORIZED_MESSAGE } from "@/chat/chatController";
import { describeError } from "@/api/errorMessages";
import {
  toModelListView,
  toCodingModelListView,
  type ModelRow,
} from "@/ui/modelList";
import {
  runModelAction,
  loadModelRow,
  type RunModelActionOptions,
} from "@/ui/modelActions";
import { buildConfirmationWarning } from "@/ui/confirmation";
import type { FlipOutcome } from "@/ui/modeFlipRestore";
import { createModelsVisit } from "@/ui/modelsBack";
import { ModeSwitch, useAppMode } from "@/ui/useAppMode";
import { useLook } from "@/ui/useLook";

export default function ModelsScreen() {
  const mode = useAppMode();
  const look = useLook();
  const [lastState, setLastState] = useState<StateResponse | null>(null);
  const [rows, setRows] = useState<ModelRow[]>([]);
  const [emptyMessage, setEmptyMessage] = useState<string | null>(null);
  const [residentLabel, setResidentLabel] = useState("");
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [busyLabel, setBusyLabel] = useState<string | null>(null);
  const [failureMessage, setFailureMessage] = useState<string | null>(null);
  const [canUnload, setCanUnload] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [isActionPending, setIsActionPending] = useState(false);
  const router = useRouter();
  const clientRef = useRef(createAPIClient());
  const navigation = useNavigation();
  const visitRef = useRef(createModelsVisit());

  // FR55: after a completed flip, Back (header or swipe) lands on the entered
  // mode's conversation list, never on a conversation of the other mode that
  // is open beneath. dismissTo pops straight past it without focusing it.
  useEffect(
    () =>
      navigation.addListener("beforeRemove", (event) => {
        const type = event.data.action.type;
        if (type !== "GO_BACK" && type !== "POP") return;
        const target = visitRef.current.takeBackTarget();
        if (target === null) return;
        event.preventDefault();
        router.dismissTo(target);
      }),
    [navigation, router]
  );

  const handleFlipped = useCallback((outcome: FlipOutcome) => {
    visitRef.current.noteFlip(outcome);
  }, []);

  const applyState = useCallback((state: StateResponse) => {
    setLastState(state);
  }, []);

  // The list is derived from the last server state and the mode, so flipping
  // the mode re-filters without any server call.
  useEffect(() => {
    if (!lastState) return;
    const view =
      mode === "coding"
        ? toCodingModelListView(lastState)
        : { ...toModelListView(lastState), emptyMessage: null };
    setEmptyMessage(view.emptyMessage);
    setRows(view.rows);
    setResidentLabel(view.residentLabel);
    setBusyLabel(view.busyLabel);
    setFailureMessage(view.failureMessage);
    setCanUnload(view.canUnload);
  }, [lastState, mode]);

  // Sent to Settings with the token form open, the same 401 pattern as
  // chat.tsx (FR13).
  const routeToUnauthorized = useCallback(() => {
    Alert.alert(
      UNAUTHORIZED_MESSAGE,
      "The password on this phone no longer matches the Mac. Paste the current one from the Mac (pbcopy < ~/.phone-models/token)."
    );
    router.push({
      pathname: "/settings",
      params: { updateToken: "1" },
    });
  }, [router]);

  const load = useCallback(
    async (isPullToRefresh: boolean) => {
      if (isPullToRefresh) {
        setIsRefreshing(true);
      }
      setErrorMessage(null);

      try {
        const token = await getToken();
        if (!token) {
          router.replace("/setup");
          return;
        }
        clientRef.current.setToken(token);

        const state = await clientRef.current.getState();
        applyState(state);
      } catch (error) {
        if (error instanceof UnauthorizedError) {
          routeToUnauthorized();
          return;
        }

        setLastState(null);
        setRows([]);
        setEmptyMessage(null);
        setResidentLabel("");
        setBusyLabel(null);
        setFailureMessage(null);
        setCanUnload(false);
        setErrorMessage(describeError(error));
      } finally {
        setIsLoading(false);
        setIsRefreshing(false);
      }
    },
    [router, applyState, routeToUnauthorized]
  );

  // The busy label, resident label, rows and failure/error messages must not
  // change while the confirmation dialog is up or after a Cancel (FR6), so
  // they are only touched once polling actually starts -- either because no
  // confirmation was needed, or because the user confirmed.
  const runAction = useCallback(
    async (
      run: (
        options: Omit<RunModelActionOptions, "start">
      ) => Promise<unknown>,
      confirmButtonLabel: string,
      residentModelName: string | null,
      loadingModelName?: string
    ) => {
      setIsActionPending(true);

      try {
        const token = await getToken();
        if (!token) {
          router.replace("/setup");
          return;
        }
        clientRef.current.setToken(token);

        await run({
          getState: () => clientRef.current.getState(),
          onPoll: (state) => {
            setErrorMessage(null);
            applyState(state);
          },
          confirm: (reasons) =>
            new Promise<boolean>((resolve) => {
              const warning = buildConfirmationWarning(
                reasons,
                residentModelName
              );
              Alert.alert(warning.title, warning.message, [
                { text: "Cancel", style: "cancel", onPress: () => resolve(false) },
                { text: confirmButtonLabel, onPress: () => resolve(true) },
              ]);
            }),
        });
      } catch (error) {
        if (error instanceof UnauthorizedError) {
          routeToUnauthorized();
          return;
        }

        setBusyLabel(null);
        setErrorMessage(describeError(error, loadingModelName));
      } finally {
        setIsActionPending(false);
      }
    },
    [router, applyState, routeToUnauthorized]
  );

  const handleLoad = useCallback(
    (name: string) => {
      const residentRow = rows.find((row) => row.isResident);
      runAction(
        (options) =>
          loadModelRow(name, {
            ...options,
            loadModel: (modelName, confirm) =>
              clientRef.current.loadModel({ name: modelName, confirm }),
          }),
        "Load anyway",
        residentRow ? residentRow.name : null,
        name
      );
    },
    [runAction, rows]
  );

  const handleUnload = useCallback(() => {
    const residentRow = rows.find((row) => row.isResident);
    runAction(
      (options) =>
        runModelAction({
          ...options,
          start: (confirm) => clientRef.current.unloadModel({ confirm }),
        }),
      "Unload anyway",
      residentRow ? residentRow.name : null
    );
  }, [runAction, rows]);

  // Refresh every time this screen gains focus, so a model loaded or
  // unloaded elsewhere (another tool on the Mac, or the phone itself on a
  // previous visit) is reflected without a manual pull-to-refresh.
  useFocusEffect(
    useCallback(() => {
      load(false);
    }, [load])
  );

  const handleRefresh = useCallback(() => {
    load(true);
  }, [load]);

  if (isLoading) {
    return (
      <SafeAreaView style={[styles.container, { backgroundColor: look.background }]}>
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color={look.spinner} />
        </View>
      </SafeAreaView>
    );
  }

  const font = { fontFamily: look.fontFamily };

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: look.background }]}>
      <ModeSwitch onPoll={applyState} onFlipped={handleFlipped} />
      {residentLabel !== "" && (
        <Text style={[styles.residentLabel, font, { color: look.text }]}>{residentLabel}</Text>
      )}
      {busyLabel !== null && (
        <View style={styles.busyRow}>
          <ActivityIndicator size="small" color={look.spinner} />
          <Text style={[styles.busyLabel, font, { color: look.textSecondary }]}>{busyLabel}</Text>
        </View>
      )}
      {failureMessage !== null && (
        <Text style={[styles.errorText, font, { color: look.danger }]}>{failureMessage}</Text>
      )}
      {errorMessage !== null && (
        <Text style={[styles.errorText, font, { color: look.danger }]}>{errorMessage}</Text>
      )}
      {canUnload && (
        <TouchableOpacity
          style={[
            styles.unloadButton,
            { backgroundColor: look.dangerFill },
            isActionPending && styles.buttonDisabled,
          ]}
          onPress={handleUnload}
          disabled={isActionPending}
        >
          <Text style={[styles.buttonText, font, { color: look.onAccent }]}>Unload</Text>
        </TouchableOpacity>
      )}
      <FlatList
        data={rows}
        keyExtractor={(item) => item.name}
        contentContainerStyle={
          rows.length === 0 ? styles.emptyListContent : undefined
        }
        refreshControl={
          <RefreshControl refreshing={isRefreshing} onRefresh={handleRefresh} />
        }
        ListEmptyComponent={
          emptyMessage !== null ? (
            <Text style={[styles.emptyText, font, { color: look.textSecondary }]}>{emptyMessage}</Text>
          ) : null
        }
        renderItem={({ item }) => (
          <View style={[styles.row, { borderBottomColor: look.divider }]}>
            <Text style={[styles.rowName, font, { color: look.text }]}>{item.name}</Text>
            <View style={styles.rowMeta}>
              <Text style={[styles.rowSize, font, { color: look.textSecondary }]}>{item.sizeLabel}</Text>
              {item.isSuggested && (
                <Text style={[styles.suggestedMarker, font, { color: look.accent }]}>suggested</Text>
              )}
              {item.isResident && (
                <Text
                  style={[
                    styles.residentMarker,
                    font,
                    { color: look.success, borderColor: look.success },
                  ]}
                >
                  Loaded
                </Text>
              )}
              {item.canLoad && (
                <TouchableOpacity
                  style={[
                    styles.loadButton,
                    { backgroundColor: look.buttonPrimary },
                    isActionPending && styles.buttonDisabled,
                  ]}
                  onPress={() => handleLoad(item.name)}
                  disabled={isActionPending}
                >
                  <Text style={[styles.loadButtonText, font, { color: look.onAccent }]}>Load</Text>
                </TouchableOpacity>
              )}
            </View>
          </View>
        )}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  loadingContainer: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  residentLabel: {
    fontSize: 16,
    fontWeight: "600",
    paddingHorizontal: 20,
    paddingTop: 16,
    paddingBottom: 8,
  },
  errorText: {
    fontSize: 14,
    paddingHorizontal: 20,
    paddingBottom: 8,
  },
  busyRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    paddingHorizontal: 20,
    paddingBottom: 8,
  },
  busyLabel: {
    fontSize: 14,
  },
  unloadButton: {
    borderRadius: 8,
    marginHorizontal: 20,
    marginBottom: 8,
    paddingVertical: 10,
    alignItems: "center",
  },
  loadButton: {
    borderRadius: 6,
    paddingHorizontal: 12,
    paddingVertical: 4,
  },
  loadButtonText: {
    fontWeight: "600",
    fontSize: 13,
  },
  buttonText: {
    fontWeight: "600",
    fontSize: 14,
  },
  buttonDisabled: {
    opacity: 0.5,
  },
  emptyListContent: {
    flexGrow: 1,
  },
  row: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingHorizontal: 20,
    paddingVertical: 14,
    borderBottomWidth: 1,
  },
  rowName: {
    fontSize: 15,
    flexShrink: 1,
  },
  rowMeta: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  rowSize: {
    fontSize: 14,
  },
  emptyText: {
    fontSize: 14,
    paddingHorizontal: 20,
    paddingTop: 16,
  },
  suggestedMarker: {
    fontSize: 12,
    fontWeight: "700",
  },
  residentMarker: {
    fontSize: 12,
    fontWeight: "700",
    borderWidth: 1,
    borderRadius: 4,
    paddingHorizontal: 6,
    paddingVertical: 2,
  },
});
