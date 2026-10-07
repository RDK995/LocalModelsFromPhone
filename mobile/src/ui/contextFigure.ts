/**
 * The context window figure shown on the chat screen (FR61, M30): how much of
 * the model's window the last reply used, as "<used> / <size>". Pure, so it
 * is testable without the screen.
 */
import type { Look } from "./look";

export interface ContextFigure {
  used: number;
  size: number;
}

/** Digits with "," thousands separators, whatever the device locale. */
function withSeparators(n: number): string {
  const digits = String(Math.round(n));
  return digits.replace(/\B(?=(\d{3})+(?!\d))/g, ",");
}

export function contextFigureText(context: ContextFigure): string {
  return `${withSeparators(context.used)} / ${withSeparators(context.size)}`;
}

/** Warning colour at 80 % of the window or more (including at and above it). */
export function contextFigureColor(
  context: ContextFigure,
  look: Pick<Look, "warningText" | "textSecondary">
): string {
  return context.used * 5 >= context.size * 4 ? look.warningText : look.textSecondary;
}

/** The figure text for a conversation, or undefined when it has none yet. */
export function contextFigureForConversation(
  conversation: { context?: ContextFigure } | null | undefined
): string | undefined {
  return conversation?.context ? contextFigureText(conversation.context) : undefined;
}
