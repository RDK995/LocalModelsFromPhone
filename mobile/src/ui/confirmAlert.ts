/**
 * Turns the native confirmation dialog into an "ask" function (FR96): resolves
 * true when the owner taps the confirm button, false on Cancel or dismissal.
 */

import { Alert } from "react-native";
import type { Ask } from "@/ui/jobDelete";

export function askWithAlert(confirmText: string): Ask {
  return (prompt) =>
    new Promise<boolean>((resolve) => {
      Alert.alert(
        prompt,
        undefined,
        [
          { text: "Cancel", style: "cancel", onPress: () => resolve(false) },
          { text: confirmText, style: "destructive", onPress: () => resolve(true) },
        ],
        { cancelable: true, onDismiss: () => resolve(false) },
      );
    });
}
