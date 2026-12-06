/**
 * The look (colours and font) of the current mode (FR56). Re-renders when the
 * mode flips because `useAppMode` does.
 */

import { Platform } from "react-native";
import { useAppMode } from "@/ui/useAppMode";
import { lookFor, type Look } from "@/ui/look";

export function useLook(): Look {
  return lookFor(useAppMode(), Platform.OS);
}
