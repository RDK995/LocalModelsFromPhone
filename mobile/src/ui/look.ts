/**
 * The two looks of the app (FR56): today's chat look, and the coding-mode
 * "modern terminal" look (variation 3, `.v-modern`, of
 * `.harness/design/coding-mode-terminal-mockups.html`).
 *
 * Pure: no react-native import, so bun tests reach it. The platform is a
 * parameter (`Platform.OS`). Fonts: the phone's built-in monospace only
 * (iOS "Menlo", Android "monospace"); nothing is bundled.
 *
 * Screens (later tasks) replace each colour literal with a role below; the
 * chat look reproduces the literal that was at that place. Roles that share a
 * chat value but are separate roles do so because coding gives them different
 * colours.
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
}

type ColourRole = Exclude<keyof Look, "fontFamily">;

function builtInMono(os: string): string {
  return os === "ios" ? "Menlo" : "monospace";
}

export const chatLook: Look = {
  fontFamily: undefined,
  spinner: "#007AFF",
  background: "#fff",
  backgroundSubtle: "#f5f5f5",
  surface: "#fff",
  inputBackground: "#f5f5f5",
  text: "#000",
  textBody: "#333",
  textSecondary: "#666",
  textFaint: "#888",
  textMuted: "#999",
  textHeading: "#555",
  placeholder: "#999",
  divider: "#eee",
  inputBorder: "#ddd",
  border: "#ccc",
  accent: "#007AFF",
  buttonPrimary: "#007AFF",
  onAccent: "#fff",
  danger: "#ff3b30",
  dangerFill: "#ff3b30",
  success: "#34c759",
  deepResearchButton: "#5856D6",
  secondaryButton: "#e0e0e0",
  secondaryButtonText: "#333",
  userBubble: "#007AFF",
  assistantBubble: "#f0f0f0",
  codeBackground: "#eee",
  codeText: "#000",
  warningBackground: "#fff9e6",
  warningBorder: "#ffa500",
  warningText: "#ff6b00",
  errorBackground: "#ffe6e6",
  segmentBorder: "#007AFF",
  segmentSelected: "#007AFF",
  segmentText: "#007AFF",
  segmentTextSelected: "#fff",
  headerTint: "#007AFF",
};

/**
 * Variation 3 values: bg #0d1117, green #7ee787, bright #e6edf3, dim #7d8590,
 * line #21262d, border #30363d, blue #79c0ff, red #ff7b72, yellow #e3b341,
 * selected segment #238636 / #fff. #161b22 (raised surface for bubbles,
 * inputs, cards, code) has no mockup value: it is near-black from the same
 * GitHub-dark family.
 */
export function codingLook(os: string): Look {
  const mono = builtInMono(os);
  return {
    fontFamily: mono,
    spinner: "#7ee787",
    background: "#0d1117",
    backgroundSubtle: "#0d1117",
    surface: "#161b22",
    inputBackground: "#161b22",
    text: "#e6edf3",
    textBody: "#e6edf3",
    textSecondary: "#7d8590",
    textFaint: "#7d8590",
    textMuted: "#7d8590",
    textHeading: "#7d8590",
    placeholder: "#7d8590",
    divider: "#21262d",
    inputBorder: "#30363d",
    border: "#30363d",
    accent: "#79c0ff",
    buttonPrimary: "#238636",
    onAccent: "#ffffff",
    danger: "#ff7b72",
    dangerFill: "#ff7b72",
    success: "#7ee787",
    deepResearchButton: "#79c0ff",
    secondaryButton: "#30363d",
    secondaryButtonText: "#e6edf3",
    userBubble: "#161b22",
    assistantBubble: "#0d1117",
    codeBackground: "#161b22",
    codeText: "#e6edf3",
    warningBackground: "#161b22",
    warningBorder: "#e3b341",
    warningText: "#e3b341",
    errorBackground: "#161b22",
    segmentBorder: "#30363d",
    segmentSelected: "#238636",
    segmentText: "#7ee787",
    segmentTextSelected: "#ffffff",
    headerTint: "#79c0ff",
  };
}

export function lookFor(mode: AppMode, os: string): Look {
  return mode === "coding" ? codingLook(os) : chatLook;
}

export interface ChatLookSource {
  role: ColourRole;
  /** Baseline file:line where the literal was used (before screens adopt roles). */
  at: string;
  /** The literal at that place; must equal chatLook[role]. */
  value: string;
}

/**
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
