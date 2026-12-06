/**
 * The two looks of the app: Ken-GPT (chat mode, `chatLook`) and Ken Code
 * (coding mode, `codingLook`), both in the Direction D palette (FR59, board
 * `.harness/design/ken-brand-direction-d.dc.html`). Only the two chosen reds
 * (danger / error background) are off the board.
 *
 * Pure: no react-native import, so bun tests reach it. The platform is a
 * parameter (`Platform.OS`). Fonts (FR56): chat uses the system font; coding
 * uses the phone's built-in monospace only (iOS "Menlo", Android
 * "monospace"); nothing is bundled.
 *
 * Roles that share a value in one look are separate roles because the other
 * look (or a contrast need) gives them different colours.
 */

import type { AppMode } from "./appMode";

export interface Look {
  /** undefined = the system font (chat). */
  fontFamily: string | undefined;
  spinner: string;
  background: string;
  backgroundSubtle: string;
  surface: string;
  inputBackground: string;
  text: string;
  textBody: string;
  textSecondary: string;
  textFaint: string;
  textMuted: string;
  textHeading: string;
  placeholder: string;
  divider: string;
  inputBorder: string;
  border: string;
  accent: string;
  buttonPrimary: string;
  onAccent: string;
  danger: string;
  dangerFill: string;
  success: string;
  deepResearchButton: string;
  secondaryButton: string;
  secondaryButtonText: string;
  userBubble: string;
  /** Text drawn on `userBubble` (the user's own message). */
  userBubbleText: string;
  assistantBubble: string;
  codeBackground: string;
  codeText: string;
  warningBackground: string;
  warningBorder: string;
  warningText: string;
  errorBackground: string;
  segmentBorder: string;
  segmentSelected: string;
  segmentText: string;
  segmentTextSelected: string;
  headerTint: string;
  /** Colour of the And step word (FR129). */
  stepAnd: string;
}

type ColourRole = Exclude<keyof Look, "fontFamily">;

function builtInMono(os: string): string {
  return os === "ios" ? "Menlo" : "monospace";
}

export const chatLook: Look = {
  fontFamily: undefined,
  spinner: "#0F766E",
  background: "#FFFFFF",
  backgroundSubtle: "#F1F7F6",
  surface: "#FFFFFF",
  inputBackground: "#F1F7F6",
  text: "#10201E",
  textBody: "#10201E",
  textSecondary: "#4F6461",
  textFaint: "#5D716E",
  textMuted: "#5D716E",
  textHeading: "#4F6461",
  placeholder: "#5D716E",
  divider: "#DDE9E7",
  inputBorder: "#DDE9E7",
  border: "#DDE9E7",
  accent: "#0F766E",
  buttonPrimary: "#0F766E",
  onAccent: "#FFFFFF",
  danger: "#B42318",
  dangerFill: "#B42318",
  success: "#0F766E",
  deepResearchButton: "#0B5A54",
  secondaryButton: "#E9EEED",
  secondaryButtonText: "#10201E",
  userBubble: "#0F766E",
  userBubbleText: "#FFFFFF",
  assistantBubble: "#E6F2F0",
  codeBackground: "#F1F7F6",
  codeText: "#10201E",
  warningBackground: "#F1F7F6",
  warningBorder: "#F5C26B",
  warningText: "#0B5A54",
  errorBackground: "#FDECEC",
  segmentBorder: "#0F766E",
  segmentSelected: "#0F766E",
  segmentText: "#0F766E",
  segmentTextSelected: "#FFFFFF",
  headerTint: "#0F766E",
  stepAnd: "#6D28D9",
};

/** Ken Code: Abyss ground, Aqua highlights, Amber notices (FR59). */
export function codingLook(os: string): Look {
  const mono = builtInMono(os);
  return {
    fontFamily: mono,
    spinner: "#5EEAD4",
    background: "#0A1214",
    backgroundSubtle: "#0A1214",
    surface: "#12201F",
    inputBackground: "#12201F",
    text: "#E2F1EE",
    textBody: "#E2F1EE",
    textSecondary: "#7A9592",
    textFaint: "#7A9592",
    textMuted: "#7A9592",
    textHeading: "#7A9592",
    placeholder: "#7A9592",
    divider: "#1A2B2A",
    inputBorder: "#1F3533",
    border: "#1F3533",
    accent: "#5EEAD4",
    buttonPrimary: "#5EEAD4",
    onAccent: "#0A1214",
    danger: "#FF8A80",
    dangerFill: "#FF8A80",
    success: "#5EEAD4",
    deepResearchButton: "#5EEAD4",
    secondaryButton: "#1F3533",
    secondaryButtonText: "#E2F1EE",
    userBubble: "#12201F",
    userBubbleText: "#E2F1EE",
    assistantBubble: "#12201F",
    codeBackground: "#12201F",
    codeText: "#E2F1EE",
    warningBackground: "#12201F",
    warningBorder: "#F5C26B",
    warningText: "#F5C26B",
    errorBackground: "#2A1517",
    segmentBorder: "#1F3533",
    segmentSelected: "#5EEAD4",
    segmentText: "#5EEAD4",
    segmentTextSelected: "#0A1214",
    headerTint: "#5EEAD4",
    stepAnd: "#C4B5FD",
  };
}

export function lookFor(mode: AppMode, os: string): Look {
  return mode === "coding" ? codingLook(os) : chatLook;
}

export interface ChatLookSource {
  role: ColourRole;
  /** Baseline file:line where the literal was used (before screens adopt roles). */
  at: string;
  /** The baseline literal at that place (not the current chatLook value). */
  value: string;
}

/**
 * M27c baseline record (the `value` field is the literal at that place before
 * screens adopted roles; `chatLook` now carries FR59 values, tested by role).
 * Inventory of every colour literal in the five screens, ModeSwitch,
 * the markdown renderer and SourceList at baseline (setup.tsx and SourceLogo.tsx are
 * out of scope: SourceLogo has no colour literals). Counts per file:
 * conversations.tsx 11, models.tsx 17, settings.tsx 15, chat.tsx 32, _layout.tsx 1, useAppMode.tsx 4, the markdown renderer 7, SourceList.tsx 2.
 * the markdown renderer line 27 `MONO` (Menlo on iOS, monospace otherwise): unchanged in both looks (already the built-in monospace, so not a role).
 */
export const CHAT_LOOK_SOURCES: ChatLookSource[] = [
  { role: "spinner", at: "app/conversations.tsx:117", value: "#007AFF" },
  { role: "background", at: "app/conversations.tsx:155", value: "#fff" },
  { role: "divider", at: "app/conversations.tsx:164", value: "#eee" },
  { role: "text", at: "app/conversations.tsx:169", value: "#000" },
  { role: "accent", at: "app/conversations.tsx:176", value: "#007AFF" },
  { role: "buttonPrimary", at: "app/conversations.tsx:181", value: "#007AFF" },
  { role: "onAccent", at: "app/conversations.tsx:190", value: "#fff" },
  { role: "textSecondary", at: "app/conversations.tsx:210", value: "#666" },
  { role: "divider", at: "app/conversations.tsx:220", value: "#eee" },
  { role: "text", at: "app/conversations.tsx:224", value: "#000" },
  { role: "textMuted", at: "app/conversations.tsx:229", value: "#999" },
  { role: "spinner", at: "app/models.tsx:241", value: "#007AFF" },
  { role: "spinner", at: "app/models.tsx:255", value: "#007AFF" },
  { role: "background", at: "app/models.tsx:325", value: "#fff" },
  { role: "text", at: "app/models.tsx:335", value: "#000" },
  { role: "danger", at: "app/models.tsx:342", value: "#ff3b30" },
  { role: "textSecondary", at: "app/models.tsx:355", value: "#666" },
  { role: "dangerFill", at: "app/models.tsx:358", value: "#ff3b30" },
  { role: "buttonPrimary", at: "app/models.tsx:366", value: "#007AFF" },
  { role: "onAccent", at: "app/models.tsx:372", value: "#fff" },
  { role: "onAccent", at: "app/models.tsx:377", value: "#fff" },
  { role: "divider", at: "app/models.tsx:394", value: "#eee" },
  { role: "text", at: "app/models.tsx:398", value: "#000" },
  { role: "textSecondary", at: "app/models.tsx:408", value: "#666" },
  { role: "textSecondary", at: "app/models.tsx:412", value: "#666" },
  { role: "accent", at: "app/models.tsx:419", value: "#007AFF" },
  { role: "success", at: "app/models.tsx:424", value: "#34c759" },
  { role: "success", at: "app/models.tsx:426", value: "#34c759" },
  { role: "placeholder", at: "app/settings.tsx:106", value: "#999" },
  { role: "onAccent", at: "app/settings.tsx:137", value: "#fff" },
  { role: "backgroundSubtle", at: "app/settings.tsx:166", value: "#f5f5f5" },
  { role: "text", at: "app/settings.tsx:182", value: "#000" },
  { role: "textBody", at: "app/settings.tsx:191", value: "#333" },
  { role: "surface", at: "app/settings.tsx:194", value: "#fff" },
  { role: "inputBorder", at: "app/settings.tsx:200", value: "#ddd" },
  { role: "text", at: "app/settings.tsx:201", value: "#000" },
  { role: "buttonPrimary", at: "app/settings.tsx:205", value: "#007AFF" },
  { role: "onAccent", at: "app/settings.tsx:211", value: "#fff" },
  { role: "buttonPrimary", at: "app/settings.tsx:227", value: "#007AFF" },
  { role: "secondaryButton", at: "app/settings.tsx:230", value: "#e0e0e0" },
  { role: "secondaryButtonText", at: "app/settings.tsx:233", value: "#333" },
  { role: "dangerFill", at: "app/settings.tsx:238", value: "#ff3b30" },
  { role: "onAccent", at: "app/settings.tsx:241", value: "#fff" },
  { role: "spinner", at: "app/chat.tsx:383", value: "#007AFF" },
  { role: "placeholder", at: "app/chat.tsx:548", value: "#999" },
  { role: "background", at: "app/chat.tsx:601", value: "#fff" },
  { role: "divider", at: "app/chat.tsx:613", value: "#eee" },
  { role: "text", at: "app/chat.tsx:618", value: "#000" },
  { role: "accent", at: "app/chat.tsx:625", value: "#007AFF" },
  { role: "userBubble", at: "app/chat.tsx:652", value: "#007AFF" },
  { role: "assistantBubble", at: "app/chat.tsx:661", value: "#f0f0f0" },
  { role: "text", at: "app/chat.tsx:665", value: "#000" },
  { role: "textMuted", at: "app/chat.tsx:669", value: "#999" },
  { role: "accent", at: "app/chat.tsx:679", value: "#007AFF" },
  { role: "warningBackground", at: "app/chat.tsx:685", value: "#fff9e6" },
  { role: "warningBorder", at: "app/chat.tsx:688", value: "#ffa500" },
  { role: "warningText", at: "app/chat.tsx:693", value: "#ff6b00" },
  { role: "textBody", at: "app/chat.tsx:697", value: "#333" },
  { role: "divider", at: "app/chat.tsx:705", value: "#eee" },
  { role: "text", at: "app/chat.tsx:715", value: "#000" },
  { role: "textMuted", at: "app/chat.tsx:719", value: "#999" },
  { role: "textFaint", at: "app/chat.tsx:727", value: "#888" },
  { role: "errorBackground", at: "app/chat.tsx:737", value: "#ffe6e6" },
  { role: "divider", at: "app/chat.tsx:739", value: "#eee" },
  { role: "danger", at: "app/chat.tsx:744", value: "#ff3b30" },
  { role: "buttonPrimary", at: "app/chat.tsx:750", value: "#007AFF" },
  { role: "onAccent", at: "app/chat.tsx:756", value: "#fff" },
  { role: "divider", at: "app/chat.tsx:764", value: "#eee" },
  { role: "inputBackground", at: "app/chat.tsx:772", value: "#f5f5f5" },
  { role: "text", at: "app/chat.tsx:774", value: "#000" },
  { role: "buttonPrimary", at: "app/chat.tsx:780", value: "#007AFF" },
  { role: "deepResearchButton", at: "app/chat.tsx:787", value: "#5856D6" },
  { role: "textMuted", at: "app/chat.tsx:791", value: "#999" },
  { role: "dangerFill", at: "app/chat.tsx:796", value: "#ff3b30" },
  { role: "onAccent", at: "app/chat.tsx:802", value: "#fff" },
  { role: "headerTint", at: "app/_layout.tsx:12", value: "#007AFF" },
  { role: "segmentBorder", at: "ui/useAppMode.tsx:145", value: "#007AFF" },
  { role: "segmentSelected", at: "ui/useAppMode.tsx:150", value: "#007AFF" },
  { role: "segmentText", at: "ui/useAppMode.tsx:151", value: "#007AFF" },
  { role: "segmentTextSelected", at: "ui/useAppMode.tsx:152", value: "#fff" },
  { role: "codeBackground", at: "ui/Markdown\u0054ext.tsx:209", value: "#eee" },
  { role: "codeBackground", at: "ui/Markdown\u0054ext.tsx:215", value: "#eee" },
  { role: "codeText", at: "ui/Markdown\u0054ext.tsx:220", value: "#000" },
  { role: "border", at: "ui/Markdown\u0054ext.tsx:221", value: "#ccc" },
  { role: "textSecondary", at: "ui/Markdown\u0054ext.tsx:222", value: "#666" },
  { role: "border", at: "ui/Markdown\u0054ext.tsx:227", value: "#ccc" },
  { role: "border", at: "ui/Markdown\u0054ext.tsx:233", value: "#ccc" },
  { role: "textHeading", at: "ui/SourceList.tsx:72", value: "#555" },
  { role: "accent", at: "ui/SourceList.tsx:74", value: "#007AFF" },
];
