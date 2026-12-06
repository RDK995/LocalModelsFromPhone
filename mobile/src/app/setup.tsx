/**
 * Setup screen for entering the bearer token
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
  KeyboardAvoidingView,
  ScrollView,
  TouchableWithoutFeedback,
  Keyboard,
} from "react-native";
import { useRouter } from "expo-router";
import { useHeaderHeight } from "expo-router/react-navigation";
import { saveToken } from "@/api/secureStoreToken";
import { useLook } from "@/ui/useLook";

export default function SetupScreen() {
  const [token, setToken] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const router = useRouter();
  const headerHeight = useHeaderHeight();
  const look = useLook();
  const font = { fontFamily: look.fontFamily };

  const handleTokenSubmit = async () => {
    if (!token.trim()) {
      Alert.alert("Error", "Please enter a token");
      return;
    }

    setIsLoading(true);
    try {
      await saveToken(token.trim());
      // Navigate to the conversations list (FR7/FR8, M3-T2): setup no
      // longer lands directly in a chat.
      router.replace("/conversations");
    } catch (error) {
      Alert.alert(
        "Error",
        error instanceof Error ? error.message : "Failed to save token"
      );
    } finally {
      setIsLoading(false);
    }
  };

  // FR124: the text box here sits inside the ScrollView, so the ScrollView
  // (automaticallyAdjustKeyboardInsets) scrolls the focused box and its text
  // above the keyboard. Padding here as well would lift by the keyboard twice,
  // and padding alone only shrank the screen, leaving a low box hidden.
  return (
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
          <View style={[styles.container, { backgroundColor: look.backgroundSubtle }]}>
            <Text style={[styles.title, font, { color: look.text }]}>Enter Bearer Token</Text>
            <Text style={[styles.subtitle, font, { color: look.textSecondary }]}>
              Paste the token from your server
            </Text>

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
              placeholder="Bearer token"
              value={token}
              onChangeText={setToken}
              editable={!isLoading}
              secureTextEntry={true}
              placeholderTextColor={look.placeholder}
              returnKeyType="done"
              onSubmitEditing={handleTokenSubmit}
              autoCapitalize="none"
              autoCorrect={false}
            />

            <TouchableOpacity
              style={[styles.button, { backgroundColor: look.buttonPrimary }, isLoading && styles.buttonDisabled]}
              onPress={handleTokenSubmit}
              disabled={isLoading}
            >
              {isLoading ? (
                <ActivityIndicator color={look.onAccent} />
              ) : (
                <Text style={[styles.buttonText, font, { color: look.onAccent }]}>Continue</Text>
              )}
            </TouchableOpacity>
          </View>
        </TouchableWithoutFeedback>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  flex: {
    flex: 1,
  },
  scrollContent: {
    flexGrow: 1,
    justifyContent: "center",
  },
  container: {
    flex: 1,
    padding: 20,
    justifyContent: "center",
  },
  title: {
    fontSize: 24,
    fontWeight: "bold",
    marginBottom: 10,
  },
  subtitle: {
    fontSize: 16,
    marginBottom: 30,
  },
  input: {
    borderRadius: 8,
    padding: 12,
    marginBottom: 20,
    fontSize: 14,
    borderWidth: 1,
    height: 48,
  },
  button: {
    borderRadius: 8,
    padding: 16,
    alignItems: "center",
    justifyContent: "center",
  },
  buttonDisabled: {
    opacity: 0.6,
  },
  buttonText: {
    fontSize: 16,
    fontWeight: "bold",
  },
});
