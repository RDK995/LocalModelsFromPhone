/**
 * Plain-language error mapping (FR16): the single place that turns a typed
 * client error or a server-reported `operation.error_code` into one of the
 * six fixed, user-facing sentences. Both screens that show a failure to the
 * user (Models -- src/app/models.tsx, src/ui/modelList.ts -- and Chat --
 * src/app/chat.tsx) go through this module instead of showing a raw error
 * message, so every failure mode reads the same way everywhere it appears.
 */

import { ServerError, UnauthorizedError, UnreachableError } from "./client";
import type { Operation } from "@shared/api";
import { DEEP_RESEARCH_NEEDS_WEB_MESSAGE } from "@/ui/deepResearch";

export const UNREACHABLE_MESSAGE =
  "Can't reach the Mac. Check that it's on and that this phone is connected to Tailscale.";

export const OLLAMA_DOWN_MESSAGE =
  "The Mac is reachable, but Ollama isn't running on it.";

/**
 * Also re-exported (unchanged) from mobile/src/chat/chatController.ts, which
 * defined this constant first (M3/M4 work) -- that export keeps working, and
 * this is now the single source of its text.
 */
export const UNAUTHORIZED_MESSAGE = "Password wrong or changed";

export const REPLY_IN_PROGRESS_MESSAGE =
  "A reply is already being written. Wait for it to finish, or stop it first.";

/** Project create refusals (FR64). */
export const PROJECT_NAME_TAKEN_MESSAGE =
  "There's already a project with that name. Pick another name.";

export const PROJECT_FOLDER_EXISTS_MESSAGE =
  "A folder with that name is already on the Mac. Pick another name.";

export const PROJECT_INVALID_NAME_MESSAGE =
  "Use only letters, numbers and dashes in the name (up to 64).";

export const PROJECT_UNSUPPORTED_LANGUAGE_MESSAGE =
  "Pick TypeScript or Python.";

export const PROJECTS_NOT_CONFIGURED_MESSAGE =
  "The Mac has no projects list set up yet.";

/** Project list failure (FR63). */
export const PROJECTS_CONFIG_INVALID_MESSAGE =
  "The Mac's projects list can't be read.";

export const PROJECT_CREATE_FAILED_MESSAGE =
  "The Mac couldn't create the project. Try again.";

/** Job refusals (FR65, FR66). */
export const JOB_NOT_FOUND_MESSAGE = "That job isn't on the Mac any more.";
export const JOB_UNKNOWN_PROJECT_MESSAGE = "That project isn't on the Mac's list.";
export const JOB_PROJECT_REFUSED_MESSAGE = "That project can't be used for a job right now.";
export const JOB_WRONG_STATE_MESSAGE = "The Mac didn't accept that for this job as it is now.";
/** FR127: fallback for a `send_back_limit` refusal when the server sent no words of its own. */
export const JOB_SEND_BACK_LIMIT_MESSAGE = "This job can't be sent back any more.";
export const JOB_INVALID_ANSWERS_MESSAGE = "Those answers didn't fit the questions. Check them and try again.";
export const JOB_INVALID_NOTE_MESSAGE = "The note can't be used. Check it and try again.";
export const JOB_INVALID_REQUEST_MESSAGE = "Write what you want done, then try again.";
export const JOB_MODEL_CONFIG_MESSAGE = "The Mac isn't set up to run jobs yet.";
export const JOB_CONFIRMATION_REQUIRED_MESSAGE = "A reply is being written. Confirm to go ahead anyway.";

/** FR73: fallback for a `job_running` refusal when the server sent no words of its own. */
export const JOB_RUNNING_MESSAGE = "A coding job is running \u2014 wait for it or stop it";

/** `model` unknown (e.g. the operation carried no name) falls back to "the model". */
export function loadFailedMessage(model?: string): string {
  return `Couldn't load ${model ?? "the model"}. Ollama failed to start it.`;
}

/** `model` unknown falls back to "That model". */
export function notInstalledMessage(model?: string): string {
  return `${model ?? "That model"} is no longer installed on the Mac. Pull down to refresh the list.`;
}

/**
 * Map any error a client call can throw or deliver to the plain-language
 * sentence the user should see. `model` is the model a load/chat targeted,
 * used by the two messages that name it; omit it when there is none (e.g. an
 * unload, or a chat send with no model resolved yet).
 *
 * Anything not covered by a specific typed error or server error code falls
 * back to the error's own message, unchanged from the app's behaviour before
 * this mapping existed.
 */
export function describeError(error: unknown, model?: string): string {
  if (error instanceof UnauthorizedError) {
    return UNAUTHORIZED_MESSAGE;
  }
  if (error instanceof UnreachableError) {
    return UNREACHABLE_MESSAGE;
  }
  if (error instanceof ServerError) {
    switch (error.code) {
      case "ollama_down":
        return OLLAMA_DOWN_MESSAGE;
      case "unknown_model":
        return notInstalledMessage(model);
      case "generation_in_flight":
        return REPLY_IN_PROGRESS_MESSAGE;
      case "load_failed":
        return loadFailedMessage(model);
      case "deep_research_needs_web":
        return DEEP_RESEARCH_NEEDS_WEB_MESSAGE;
      case "deep_research_model_not_loaded":
        // A ServerError with no body message carries its code as the message.
        return error.message && error.message !== error.code
          ? error.message
          : "Load the deep research model to use deep research";
      case "name_taken":
        return PROJECT_NAME_TAKEN_MESSAGE;
      case "folder_exists":
        return PROJECT_FOLDER_EXISTS_MESSAGE;
      case "invalid_name":
        return PROJECT_INVALID_NAME_MESSAGE;
      case "unsupported_language":
        return PROJECT_UNSUPPORTED_LANGUAGE_MESSAGE;
      case "projects_not_configured":
        return PROJECTS_NOT_CONFIGURED_MESSAGE;
      case "projects_config_invalid":
        return PROJECTS_CONFIG_INVALID_MESSAGE;
      case "create_failed":
        return PROJECT_CREATE_FAILED_MESSAGE;
      case "job_not_found":
        return JOB_NOT_FOUND_MESSAGE;
      case "unknown_project":
        return JOB_UNKNOWN_PROJECT_MESSAGE;
      case "project_refused":
        // A ServerError with no body message carries its code as the message.
        return error.message && error.message !== error.code ? error.message : JOB_PROJECT_REFUSED_MESSAGE;
      case "wrong_state":
        // The Mac's own reason when it sent one; a bare code carries no reason.
        return error.message && error.message !== error.code ? error.message : JOB_WRONG_STATE_MESSAGE;
      case "send_back_limit":
        return error.message && error.message !== error.code ? error.message : JOB_SEND_BACK_LIMIT_MESSAGE;
      case "invalid_answers":
        return JOB_INVALID_ANSWERS_MESSAGE;
      case "invalid_note":
        return JOB_INVALID_NOTE_MESSAGE;
      case "invalid_request":
        return JOB_INVALID_REQUEST_MESSAGE;
      case "job_model_config":
        return JOB_MODEL_CONFIG_MESSAGE;
      case "job_running":
        return error.message && error.message !== error.code ? error.message : JOB_RUNNING_MESSAGE;
      case "confirmation_required":
        return JOB_CONFIRMATION_REQUIRED_MESSAGE;
      default:
        return error.message;
    }
  }
  if (error instanceof Error) {
    return error.message;
  }
  return String(error);
}

/**
 * Map a finished operation's failure (`GET /v1/state`'s `operation.error`) to
 * the plain-language sentence the Models screen shows, by `error_code` when
 * the server sent one (M5b servers), falling back to the raw `error` string
 * unchanged for unload failures and older servers that never set a code.
 * Returns null when the operation carries no error at all.
 */
export function describeOperationFailure(operation: Operation): string | null {
  if (!operation.error) {
    return null;
  }
  switch (operation.error_code) {
    case "ollama_down":
      return OLLAMA_DOWN_MESSAGE;
    case "unknown_model":
      return notInstalledMessage(operation.model);
    case "load_failed":
      return loadFailedMessage(operation.model);
    default:
      return operation.error;
  }
}
