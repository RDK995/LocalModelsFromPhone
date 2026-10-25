/**
 * Root layout for the app using Expo Router
 */

import { Stack } from "expo-router";
import { useLook } from "@/ui/useLook";
import { useAppMode } from "@/ui/useAppMode";
import { BrandHeaderTitle } from "@/ui/BrandHeaderTitle";
import { modeName, screenTitle } from "@/ui/brandLogo";

export default function RootLayout() {
  const look = useLook();
  const mode = useAppMode();
  // Both modes take the header, title and screen background from the look
  // (FR59); chat's look is Ken-GPT, coding's is Ken Code.
  const lookOptions = {
    headerStyle: { backgroundColor: look.background },
    headerTitleStyle: { color: look.text, fontFamily: look.fontFamily },
    contentStyle: { backgroundColor: look.background },
  };
  return (
    <Stack
      screenOptions={{
        headerShown: true,
        headerTintColor: look.headerTint,
        ...lookOptions,
      }}
    >
      {/*
        Each screen is a direct child of <Stack>, never wrapped in a
        Fragment: expo-router's Stack maps its children with
        React.Children.toArray, which does not flatten Fragments, and its
        "Unknown child element" warning interpolates the Fragment's Symbol
        type into a string, throwing "Cannot convert Symbol to string" on
        every launch with a stored token (M1-C11).

        All three screens are declared unconditionally (M1-C12): RootLayout
        used to read the stored token once at launch and gate these on
        whether one was found, but which screen the user lands on is already
        decided by app/index.tsx's Redirect and by each screen's own
        `router.replace` call. Gating screen *declarations* on a token read
        that happens once at launch meant that after setup.tsx saved a token
        and called `router.replace("/chat")`, "chat"/"settings" were still
        undeclared (that one-time read was still stale from launch) and
        their options -- chat's `headerShown: false` below, both titles --
        never applied: Chat and Settings got a second, default Stack header
        on top of their own (.harness/reviews/M1-cycle2.md finding B, fix
        cycle 4). The same screen must always be declared with the same
        options regardless of how the app got there.
      */}
      <Stack.Screen
        name="chat"
        options={{
          title: modeName(mode),
          // Chat renders its own in-screen header (title + Settings
          // link); showing the Stack header too doubled the header and
          // meant KeyboardAvoidingView's offset had to account for a
          // header it didn't own. Hiding it here keeps a single header
          // and lets chat.tsx use a keyboardVerticalOffset of 0 (see
          // M1-C9 / .harness/reviews/M1-cycle2.md finding B).
          headerShown: false,
        }}
      />
      <Stack.Screen
        name="settings"
        options={{
          title: "Settings",
          headerShown: true,
        }}
      />
      <Stack.Screen
        name="setup"
        options={{
          title: "Setup",
          headerShown: true,
        }}
      />
      <Stack.Screen
        name="models"
        options={{
          title: screenTitle("models", mode),
          headerTitle: () => <BrandHeaderTitle screen="models" mode={mode} />,
          headerShown: true,
        }}
      />
      <Stack.Screen
        name="projects"
        options={{
          title: "Projects",
          headerShown: true,
        }}
      />
      <Stack.Screen
        name="jobs"
        options={{
          title: "Jobs",
          headerShown: true,
        }}
      />
      <Stack.Screen
        name="job/[id]"
        options={{
          title: "Job",
          headerShown: true,
        }}
      />
      <Stack.Screen
        name="job-files/[id]"
        options={{
          title: "Files changed",
          headerShown: true,
        }}
      />
      <Stack.Screen
        name="conversations"
        options={{
          title: modeName(mode),
          // Conversations renders its own in-screen header (title + New
          // chat + Models/Settings links), the same pattern chat.tsx uses
          // (see M1-C9 above): hiding the Stack header keeps a single
          // header.
          headerShown: false,
        }}
      />
    </Stack>
  );
}
