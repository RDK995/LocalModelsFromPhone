import React from "react";
import { Text, type StyleProp, type TextStyle } from "react-native";
import type { Look } from "./look";
import { checkLines, stepKeywordColour, stepLineParts, type LineParts } from "./stepKeywords";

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

/** A check's text (name, then one step per line) with each step word in its own theme colour. */
export function CheckText({
  text,
  style,
  look,
  testID,
}: {
  text: string;
  style: StyleProp<TextStyle>;
  look: Look;
  testID?: string;
}) {
  const children: React.ReactNode[] = [];
  checkLines(text).forEach((p, i) => {
    if (i > 0) children.push("\n");
    children.push(...parts(p, look, i));
  });
  return (
    <Text style={style} testID={testID}>
      {children}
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
