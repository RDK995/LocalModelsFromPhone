/**
 * Settings screen for token management
 */

import React, { useState } from "react";
import {
  View,
  TextInput,
  TouchableOpacity,
  Text,
  StyleSheet,
  ActivityIndicator,
  Alert,
  SafeAreaView,
  KeyboardAvoidingView,
  ScrollView,
  TouchableWithoutFeedback,
  Keyboard,
} from "react-native";
import { useRouter, useLocalSearchParams } from "expo-router";
import { useHeaderHeight } from "expo-router/react-navigation";
import { saveToken, clearToken } from "@/api/secureStoreToken";
import { useLook } from "@/ui/useLook";

export default function SettingsScreen() {
  const { updateToken } = useLocalSearchParams<{ updateToken?: string }>();
  const [token, setToken] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [showForm, setShowForm] = useState(updateToken === "1");
  const router = useRouter();
  const headerHeight = useHeaderHeight();
  const look = useLook();
  const font = { fontFamily: look.fontFamily };

  const handleUpdateToken = async () => {
    if (!token.trim()) {
      Alert.alert("Error", "Please enter a token");
      return;
    }

    setIsLoading(true);
    try {
      await saveToken(token.trim());
      Alert.alert("Success", "Token updated successfully");
      setToken("");
      setShowForm(false);
    } catch (error) {
      Alert.alert(
        "Error",
        error instanceof Error ? error.message : "Failed to update token"
      );
    } finally {
      setIsLoading(false);
    }
  };

  const handleLogout = async () => {
    Alert.alert("Logout", "Are you sure you want to logout?", [
      { text: "Cancel", onPress: () => {} },
      {
        text: "Logout",
        onPress: async () => {
          try {
            await clearToken();
            router.replace("/setup");
          } catch {
            Alert.alert("Error", "Failed to logout");
          }
        },
      },
    ]);
  };

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: look.backgroundSubtle }]}>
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
          contentContainerStyle={styles.scrollContent}
          keyboardShouldPersistTaps="handled"
          automaticallyAdjustKeyboardInsets
          keyboardDismissMode="on-drag"
        >
          <TouchableWithoutFeedback onPress={Keyboard.dismiss}>
            <View style={styles.content}>
              <Text style={[styles.title, font, { color: look.text }]}>Settings</Text>

              <View style={styles.section}>
                <Text style={[styles.sectionTitle, font, { color: look.textBody }]}>Bearer Token</Text>
                {!showForm ? (
                  <TouchableOpacity
                    style={[styles.button, { backgroundColor: look.buttonPrimary }]}
                    onPress={() => setShowForm(true)}
                  >
                    <Text style={[styles.buttonText, font, { color: look.onAccent }]}>Update Token</Text>
                  </TouchableOpacity>
                ) : (
                  <View>
                    <TextInput
                      style={[
                        styles.input,
                        font,
                        {
                          backgroundColor: look.surface,
                          borderColor: look.inputBorder,
                          color: look.text,
                        },
                      ]}
                      placeholder="Enter new token"
                      value={token}
                      onChangeText={setToken}
                      editable={!isLoading}
                      secureTextEntry={true}
                      placeholderTextColor={look.placeholder}
                      returnKeyType="done"
                      onSubmitEditing={handleUpdateToken}
                      autoCapitalize="none"
                      autoCorrect={false}
                    />
                    <View style={styles.formButtons}>
                      <TouchableOpacity
                        style={[
                          styles.formButton,
                          styles.cancelButton,
                          { backgroundColor: look.secondaryButton },
                          isLoading && styles.buttonDisabled,
                        ]}
                        onPress={() => {
                          setToken("");
                          setShowForm(false);
                        }}
                        disabled={isLoading}
                      >
                        <Text style={[styles.cancelButtonText, font, { color: look.secondaryButtonText }]}>Cancel</Text>
                      </TouchableOpacity>
                      <TouchableOpacity
                        style={[
                          styles.formButton,
                          styles.submitButton,
                          { backgroundColor: look.buttonPrimary },
                          isLoading && styles.buttonDisabled,
                        ]}
                        onPress={handleUpdateToken}
                        disabled={isLoading}
                      >
                        {isLoading ? (
                          <ActivityIndicator color={look.onAccent} />
                        ) : (
                          <Text style={[styles.buttonText, font, { color: look.onAccent }]}>Save</Text>
                        )}
                      </TouchableOpacity>
                    </View>
                  </View>
                )}
              </View>

              <View style={styles.section}>
                <TouchableOpacity
                  style={[
                    styles.button,
                    styles.logoutButton,
                    { backgroundColor: look.dangerFill },
                  ]}
                  onPress={handleLogout}
                >
                  <Text style={[styles.logoutButtonText, font, { color: look.onAccent }]}>Logout</Text>
                </TouchableOpacity>
              </View>
            </View>
          </TouchableWithoutFeedback>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  flex: {
    flex: 1,
  },
  scrollContent: {
    flexGrow: 1,
  },
  content: {
    flex: 1,
    padding: 20,
  },
  title: {
    fontSize: 24,
    fontWeight: "bold",
    marginBottom: 30,
  },
  section: {
    marginBottom: 24,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: "600",
    marginBottom: 12,
  },
  input: {
    borderRadius: 8,
    padding: 12,
    marginBottom: 12,
    fontSize: 14,
    borderWidth: 1,
    height: 48,
  },
  button: {
    borderRadius: 8,
    padding: 14,
    alignItems: "center",
  },
  buttonText: {
    fontSize: 16,
    fontWeight: "600",
  },
  formButtons: {
    flexDirection: "row",
    gap: 12,
  },
  formButton: {
    flex: 1,
    borderRadius: 8,
    padding: 12,
    alignItems: "center",
    justifyContent: "center",
  },
  submitButton: {
  },
  cancelButton: {
  },
  cancelButtonText: {
    fontSize: 14,
    fontWeight: "600",
  },
  logoutButton: {
  },
  logoutButtonText: {
    fontSize: 16,
    fontWeight: "600",
  },
  buttonDisabled: {
    opacity: 0.6,
  },
});
