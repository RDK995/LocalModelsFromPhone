/**
 * Plain-language reason a listed project cannot be used (FR63). Each refusal
 * reason the server gives on GET /v1/projects maps to one fixed sentence.
 */

import type { ProjectRefusalReason } from "@shared/api";

export function projectRefusalMessage(reason: ProjectRefusalReason): string {
  switch (reason) {
    case "unsupported_language":
      return "Not ready: its language isn't TypeScript or Python";
    case "folder_missing":
      return "Not ready: its folder isn't on the Mac";
    case "not_git_repository":
      return "Not ready: its folder isn't a git repository";
  }
}
