import React from "react";
import { Text, View, type StyleProp, type TextStyle, type ViewStyle } from "react-native";
import type { Look } from "./look";
import { checkLines, checkStepRow, stepKeywordColour, stepLineParts, type LineParts } from "./stepKeywords";

function parts(p: LineParts, look: Look, key: number): React.ReactNode[] {
  const out: React.ReactNode[] = [];
  if (p.keyword !== null) {
    out.push(
      <Text key={`k${key}`} style={{ color: stepKeywordColour(p.keyword, look) }}>
        {p.keyword}
      </Text>,
    );
  }
  out.push(p.rest);
  return out;
}

export const STEP_WORD_COLUMN_WIDTH = 52;
export const STEP_TEXT_OPACITY = 0.85;
/** A job's description and "Builds on" line read dimmer than the checks' step text. */
export const JOB_DETAIL_OPACITY = 0.7;

/** One check as its own rounded box: the name in bold, then a row per step with the step word in a fixed column. */
export function CheckText({
  text,
  style,
  look,
  testID,
}: {
  text: string;
  style?: StyleProp<TextStyle>;
  look: Look;
  testID?: string;
}) {
  const [name, ...steps] = checkLines(text);
  return (
    <View
      testID={testID}
      style={{ backgroundColor: look.surface, borderRadius: 10, padding: 10, marginTop: 6 }}
    >
      <Text style={[style, { fontWeight: "700", color: look.text }]}>{name.rest}</Text>
      {steps.map((p, i) => {
        const row = checkStepRow((p.keyword ?? "") + p.rest, look);
        return (
          <View key={i} style={{ flexDirection: "row", marginTop: 4 }}>
            <Text style={[style, { width: STEP_WORD_COLUMN_WIDTH, color: row.colour ?? look.textBody }]}>
              {row.word ?? ""}
            </Text>
            <Text style={[style, { flex: 1, color: look.textBody, opacity: STEP_TEXT_OPACITY }]}>{row.text}</Text>
          </View>
        );
      })}
    </View>
  );
}

/** A small capital label (e.g. "CHECKS · 3"); the caller writes the wording. */
export function SectionLabel({
  text,
  look,
  style,
  testID,
}: {
  text: string;
  look: Look;
  style?: StyleProp<TextStyle>;
  testID?: string;
}) {
  return (
    <Text
      testID={testID}
      style={[style, { fontSize: 11, letterSpacing: 1, fontWeight: "600", color: look.textSecondary }]}
    >
      {text}
    </Text>
  );
}

/** One step line with its step word coloured; optional children (e.g. a suffix) follow unchanged. */
export function StepLineText({
  line,
  style,
  look,
  children,
}: {
  line: string;
  style: StyleProp<TextStyle>;
  look: Look;
  children?: React.ReactNode;
}) {
  return (
    <Text style={style}>
      {parts(stepLineParts(line), look, 0)}
      {children}
    </Text>
  );
}

/** A small "new" pill shown beside a step the job adds. */
export function NewBadge({ look, style }: { look: Look; style?: StyleProp<TextStyle> }) {
  return (
    <Text
      style={[
        style,
        {
          fontSize: 11,
          fontWeight: "700",
          color: look.accent,
          backgroundColor: `${look.accent}26`,
          paddingHorizontal: 8,
          borderRadius: 10,
          overflow: "hidden",
          marginLeft: 8,
          alignSelf: "flex-start",
        },
      ]}
    >
      new
    </Text>
  );
}

/** One step as a row: the step word in its fixed coloured column, the text beside it, and a "new" badge when isNew. */
export function StepRow({
  line,
  look,
  style,
  textStyle,
  isNew,
}: {
  line: string;
  look: Look;
  style?: StyleProp<ViewStyle>;
  textStyle?: StyleProp<TextStyle>;
  isNew?: boolean;
}) {
  const row = checkStepRow(line, look);
  return (
    <View style={[{ flexDirection: "row" }, style]}>
      <Text style={[textStyle, { width: STEP_WORD_COLUMN_WIDTH, color: row.colour ?? look.textBody }]}>
        {row.word ?? ""}
      </Text>
      <Text style={[textStyle, { flex: 1, color: look.textBody, opacity: STEP_TEXT_OPACITY }]}>{row.text}</Text>
      {isNew ? <NewBadge look={look} /> : null}
    </View>
  );
}
