/**
 * Shared API types between server and mobile app
 */

export interface Model {
  name: string;
  size_bytes: number;
  tools: boolean;
  /** FR50: on the server's configured coding-model list; absent means false (e.g. an older server). */
  coding?: boolean;
  /** FR50: the suggested coding model; absent means false (e.g. an older server). */
  coding_suggested?: boolean;
}

export interface ResidentModel {
  name: string;
  loaded_by_server: boolean;
}

export type OperationKind = "idle" | "loading" | "unloading";

export interface Operation {
  kind: OperationKind;
  model?: string;
  error?: string;
  /**
   * Set alongside `error` for a failed LOAD (never set for an unload
   * failure, or by a server that predates this field): the plain-language
   * mapping (FR16, mobile/src/api/errorMessages.ts) uses this instead of
   * parsing `error`'s free text.
   */
  error_code?: "ollama_down" | "unknown_model" | "load_failed";
}

export interface Generation {
  id: string;
  model: string;
}

export interface StateResponse {
  models: Model[];
  resident: ResidentModel | null;
  operation: Operation;
  generation: Generation | null;
  /** FR34: the configured deep-research model name reported by the server. */
  deep_research_model: string;
}

export interface LoadRequest {
  name: string;
  confirm?: boolean;
}

export interface UnloadRequest {
  confirm?: boolean;
}

export interface ChatRequest {
  model: string;
  messages: Array<{
    role: "user" | "assistant";
    content: string;
  }>;
  web?: boolean;
  deep_research?: boolean;
}

export interface OperationResponse {
  operation: Operation;
}

export type SSEEventType = "thinking" | "content" | "done" | "error" | "step" | "sources";

export interface SSEEvent {
  id: string;
  event: SSEEventType;
  data: string;
}

export interface ThinkingEvent {
  text: string;
}

export interface ContentEvent {
  text: string;
}

export interface DoneEvent {
  status: "complete" | "cancelled";
  model: string;
  eval_count: number;
  tokens_per_second: number;
  /** FR61: context window figure for this reply (absent on deep research, and when not known). */
  context?: { used: number; size: number };
  /** FR36: present on a deep research run's done event (status of the research, elapsed vs budget). */
  research?: {
    status: "complete" | "partial" | "failed";
    elapsed_ms: number;
    budget_ms: number;
  };
}

export interface StepEventData {
  step_id: string;
  kind: "search" | "read" | "continue" | "answer_now" | "plan" | "write" | "model";
  status: "started" | "done" | "failed" | "unavailable";
  query?: string;
  url?: string;
  detail?: string;
  /** FR36: on deep research steps, time since the run started and the run's budget. */
  elapsed_ms?: number;
  budget_ms?: number;
}

export interface SourcesEvent {
  items: Array<{ title: string; url: string; n?: number }>;
}

export interface ErrorEvent {
  code: string;
  message: string;
}

export interface ConfirmationRequiredError {
  reasons: Array<"reply_in_progress" | "not_loaded_by_server">;
}

export interface ErrorResponse {
  error: string;
  message?: string;
}

/** FR63: why a listed project cannot be used. */
export type ProjectRefusalReason = "unsupported_language" | "folder_missing" | "not_git_repository";

/** FR63: one entry of GET /v1/projects. */
export type Project =
  | { name: string; folder: string; language: string; state: "ready" }
  | {
      name: string;
      folder: string;
      language: string;
      state: "refused";
      reason: ProjectRefusalReason;
      message: string;
    };

export type ProjectState = Project["state"];

export interface ProjectsResponse {
  projects: Project[];
}

/** FR64: body of POST /v1/projects. */
export interface CreateProjectRequest {
  name: string;
  language: string;
}

/** FR64: 201 answer of POST /v1/projects. */
export interface CreateProjectResponse {
  project: Extract<Project, { state: "ready" }>;
}
