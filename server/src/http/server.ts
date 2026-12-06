/**
 * HTTP Server with bearer token authentication
 * Serves on 127.0.0.1:<port> (default 7789)
 */

import { timingSafeEqual } from "node:crypto";
import {
  GenerationManager,
  type GenerationEvent,
  type OllamaChatClient,
} from "../generations/manager";
import type {
  OllamaTagsResponse,
  OllamaPsResponse,
} from "../ollama/client";
import {
  ModelManager,
  OllamaDownError,
  UnknownModelError,
  OperationInProgressError,
  ConfirmationRequiredError,
} from "../models/manager";
import type { IconResult } from "../web/tools";
import { DEFAULT_CODING_MODELS, type CodingModelsConfig } from "../codingModels";
import { buildProjectRoutes, type ProjectsOptions } from "./projectRoutes";
import { buildJobRoutes, type JobsOptions } from "./jobRoutes";
import { buildFeatureRoutes } from "./featureRoutes";
import type {
  ErrorResponse,
  ChatRequest,
} from "@shared/api";

const LISTEN_HOST = "127.0.0.1";
const DEFAULT_PORT = 7789;

/**
 * The subset of OllamaClient that the HTTP layer depends on directly (beyond
 * what GenerationManager needs). Declared as an interface so tests can inject
 * a fake without satisfying OllamaClient's private fields.
 */
export interface OllamaStateClient extends OllamaChatClient {
  tags(): Promise<OllamaTagsResponse>;
  ps(): Promise<OllamaPsResponse>;
  load(name: string, options?: { num_ctx?: number }): Promise<void>;
  unload(name: string): Promise<void>;
  show(name: string): Promise<{ capabilities?: string[] }>;
  /** FR77: the installed Ollama version. When present, every job start is checked against the pinned version. */
  version?(): Promise<string>;
}

/** FR34: the one model deep research runs on unless the server setting overrides it. */
export const DEFAULT_RESEARCH_MODEL = "qwen3.5:35b-a3b";

/** FR45: an open reply stream gets an SSE comment at least this often (ms). */
export const DEFAULT_KEEP_ALIVE_MS = 15000;

export interface CreateServerOptions {
  ollama: OllamaStateClient;
  manager?: GenerationManager;
  models?: ModelManager;
  port?: number;
  /** FR34 deep-research model name; defaults to DEFAULT_RESEARCH_MODEL. */
  researchModel?: string;
  /** FR50 coding-model list reported on /v1/state; defaults to DEFAULT_CODING_MODELS. */
  codingModels?: CodingModelsConfig;
  /** FR45 SSE keep-alive comment interval in ms; defaults to DEFAULT_KEEP_ALIVE_MS. */
  keepAliveMs?: number;
  /** FR63 projects registry for GET /v1/projects; when absent the list is empty. */
  projects?: ProjectsOptions;
  /** FR65 jobs store for /v1/jobs; when absent the job routes are not served. */
  jobs?: JobsOptions;
  /** C12 icon lookup; when absent, /v1/icon answers 502 icon_unavailable. */
  icon?: (host: string, signal: AbortSignal) => Promise<IconResult>;
}

interface AuthContext {
  token?: string;
}

interface RouteHandler {
  (
    req: Request,
    params: Record<string, string>,
    auth: AuthContext
  ): Response | Promise<Response>;
}

export interface Route {
  method: string;
  path: string;
  handler: RouteHandler;
}

/**
 * Parse bearer token from Authorization header
 */
function extractBearerToken(authHeader: string | null | undefined): string | undefined {
  if (!authHeader || !authHeader.startsWith("Bearer ")) {
    return undefined;
  }
  return authHeader.slice(7); // Remove "Bearer " prefix
}

/**
 * Check if token is valid (loaded from config on startup)
 */
let validToken: string = "";

export function setValidToken(token: string): void {
  validToken = token;
}

export function getValidToken(): string {
  return validToken;
}

/**
 * Constant-time token comparison: a length check, then timingSafeEqual on
 * equal-length buffers.
 */
function tokensMatch(candidate: string, expected: string): boolean {
  const a = Buffer.from(candidate, "utf8");
  const b = Buffer.from(expected, "utf8");
  if (a.length !== b.length) {
    return false;
  }
  return timingSafeEqual(a, b);
}

/**
 * Verify bearer token
 */
function verifyAuth(req: Request): AuthContext | null {
  const authHeader = req.headers.get("Authorization");
  const token = extractBearerToken(authHeader);

  if (!token || !validToken || !tokensMatch(token, validToken)) {
    return null;
  }

  return { token };
}

/**
 * Create 401 Unauthorized response
 */
function unauthorized(): Response {
  const errorResponse: ErrorResponse = {
    error: "unauthorized",
    message: "Invalid or missing bearer token",
  };
  return new Response(JSON.stringify(errorResponse), {
    status: 401,
    headers: {
      "Content-Type": "application/json",
    },
  });
}

/**
 * Create 200 JSON response
 */
function jsonResponse(data: unknown, status: number = 200): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      "Content-Type": "application/json",
    },
  });
}

/**
 * Create error response
 */
function errorResponse(code: string, message: string, status: number, extra?: Record<string, unknown>): Response {
  const errorBody: ErrorResponse & Record<string, unknown> = {
    error: code,
    message,
    ...extra,
  };
  return new Response(JSON.stringify(errorBody), {
    status,
    headers: {
      "Content-Type": "application/json",
    },
  });
}

/**
 * Simple path pattern matcher with parameter extraction
 * Patterns like /v1/generations/{id}/events -> { id: "..." }
 */
function matchPath(
  pattern: string,
  pathname: string
): Record<string, string> | null {
  const patternParts = pattern.split("/");
  const pathnameParts = pathname.split("/");

  if (patternParts.length !== pathnameParts.length) {
    return null;
  }

  const params: Record<string, string> = {};

  for (let i = 0; i < patternParts.length; i++) {
    const part = patternParts[i];
    if (part.startsWith("{") && part.endsWith("}")) {
      const paramName = part.slice(1, -1);
      params[paramName] = pathnameParts[i];
    } else if (part !== pathnameParts[i]) {
      return null;
    }
  }

  return params;
}

/**
 * Format a single SSE event: "id: ...\nevent: ...\ndata: ...\n\n"
 */
function formatSSE(id: string, event: string, data: string): string {
  return `id: ${id}\nevent: ${event}\ndata: ${data}\n\n`;
}

function encodeSSE(id: string, event: string, data: string): Uint8Array {
  return new TextEncoder().encode(formatSSE(id, event, data));
}

/**
 * Validate a /v1/chat body and copy out only the contract fields
 * `{model, messages:[{role:"user"|"assistant", content:string}]}`.
 * Returns an error message for an invalid body.
 */
function parseChatRequest(body: unknown): ChatRequest | string {
  if (typeof body !== "object" || body === null || Array.isArray(body)) {
    return "Request body must be a JSON object";
  }
  const { model, messages, web, deep_research } = body as Record<string, unknown>;
  if (typeof model !== "string" || model.length === 0) {
    return "model must be a non-empty string";
  }
  if (!Array.isArray(messages)) {
    return "messages must be an array";
  }
  if (web !== undefined && typeof web !== "boolean") {
    return "web must be a boolean";
  }
  if (deep_research !== undefined && typeof deep_research !== "boolean") {
    return "deep_research must be a boolean";
  }
  const parsed: ChatRequest["messages"] = [];
  for (let i = 0; i < messages.length; i++) {
    const message = messages[i];
    if (typeof message !== "object" || message === null || Array.isArray(message)) {
      return `messages[${i}] must be an object`;
    }
    const { role, content } = message as Record<string, unknown>;
    if (role !== "user" && role !== "assistant") {
      return `messages[${i}].role must be "user" or "assistant"`;
    }
    if (typeof content !== "string") {
      return `messages[${i}].content must be a string`;
    }
    parsed.push({ role, content });
  }
  return {
    model,
    messages: parsed,
    ...(web === undefined ? {} : { web }),
    ...(deep_research === undefined ? {} : { deep_research }),
  };
}

/**
 * Read `confirm` from a load/unload body: absent -> false; otherwise it must
 * be a boolean. Returns an error message for a non-boolean.
 */
function parseConfirm(body: Record<string, unknown>): boolean | string {
  const { confirm } = body;
  if (confirm === undefined) {
    return false;
  }
  if (typeof confirm !== "boolean") {
    return "confirm must be a boolean";
  }
  return confirm;
}

/**
 * Validate a /v1/models/load body: `{name, confirm?}`. `confirm: true`
 * confirms past the busy-confirmation rule (FR6). Returns `{name, confirm}`,
 * or an error message for an invalid body.
 */
function parseLoadRequest(body: unknown): { name: string; confirm: boolean } | string {
  if (typeof body !== "object" || body === null || Array.isArray(body)) {
    return "Request body must be a JSON object";
  }
  const { name } = body as Record<string, unknown>;
  if (typeof name !== "string" || name.length === 0) {
    return "name must be a non-empty string";
  }
  const confirm = parseConfirm(body as Record<string, unknown>);
  if (typeof confirm === "string") {
    return confirm;
  }
  return { name, confirm };
}

/**
 * Validate a /v1/models/unload body: optional (empty = `{}`), otherwise
 * `{confirm?}`. Returns `{confirm}`, or an error message for an invalid body.
 */
function parseUnloadRequest(text: string): { confirm: boolean } | string {
  if (text.trim().length === 0) {
    return { confirm: false };
  }
  let body: unknown;
  try {
    body = JSON.parse(text);
  } catch {
    return "Malformed JSON body";
  }
  if (typeof body !== "object" || body === null || Array.isArray(body)) {
    return "Request body must be a JSON object";
  }
  const confirm = parseConfirm(body as Record<string, unknown>);
  if (typeof confirm === "string") {
    return confirm;
  }
  return { confirm };
}

/** 409 confirmation_required with the reasons that apply (FR6). */
function confirmationRequired(error: ConfirmationRequiredError): Response {
  return errorResponse("confirmation_required", error.message, 409, { reasons: error.reasons });
}

/**
 * Stream a generation's events (from `fromSeq`, then live) as SSE. The
 * response is one subscriber: if the client goes away, only the subscription
 * is dropped; the generation carries on.
 */
function sseResponse(
  manager: GenerationManager,
  genId: string,
  fromSeq: number,
  extraHeaders: Record<string, string> = {},
  keepAliveMs: number = DEFAULT_KEEP_ALIVE_MS
): Response {
  const events: AsyncGenerator<GenerationEvent, void, unknown> = manager.subscribe(genId, fromSeq);
  let timer: ReturnType<typeof setInterval> | undefined;
  let closed = false;
  const stopTimer = () => {
    closed = true;
    if (timer !== undefined) clearInterval(timer);
    timer = undefined;
  };
  const stream = new ReadableStream<Uint8Array>({
    start(controller) {
      // Bun holds the response headers until the first body chunk. An SSE
      // comment (ignored by SSE parsers) sends them now, so the client gets
      // x-generation-id before the first token or the next live event.
      const encoder = new TextEncoder();
      controller.enqueue(encoder.encode(": connected\n\n"));
      // FR45: a comment (no id/event/data, so resume is untouched) keeps the
      // connection visibly alive while a long model call or page read is quiet.
      timer = setInterval(() => {
        if (closed) return;
        try {
          controller.enqueue(encoder.encode(": keep-alive\n\n"));
        } catch {
          stopTimer();
        }
      }, keepAliveMs);
    },
    async pull(controller) {
      const { value, done } = await events.next();
      try {
        if (done) {
          stopTimer();
          controller.close();
          return;
        }
        controller.enqueue(encodeSSE(`${genId}-${value.seq}`, value.type, value.data));
      } catch {
        // The client went away while we waited; nothing to deliver to.
        stopTimer();
      }
    },
    cancel() {
      stopTimer();
      // Drop this subscription only. Not awaited: the subscriber may be
      // waiting for the next event and finishes on its own when it arrives.
      events.return(undefined).catch(() => {});
    },
  });

  return new Response(stream, {
    status: 200,
    headers: {
      "Content-Type": "text/event-stream",
      "Cache-Control": "no-cache",
      ...extraHeaders,
    },
  });
}

/**
 * Does this generation id refer to something the manager knows about (active
 * or with a not-yet-expired event log)?
 */
function knownGeneration(manager: GenerationManager, genId: string): boolean {
  return manager.isGenerationActive(genId) || manager.hasEventLog(genId);
}

/**
 * Parse the resume point from a Last-Event-ID header of the form
 * "<generationId>-<seq>". Returns the seq to resume *from* (i.e. one past the
 * last seq the client already has), or 0 if absent/unparseable.
 */
function parseResumeSeq(lastEventId: string | null): number {
  if (!lastEventId) {
    return 0;
  }
  const match = lastEventId.match(/-(\d+)$/);
  if (!match) {
    return 0;
  }
  return Number(match[1]) + 1;
}

/**
 * True for a plain DNS hostname (lower-case): 1-253 chars, one or more labels,
 * labels [a-z0-9-] of 1-63 chars without leading/trailing hyphen, not an IPv4
 * literal. Scheme, path, port, userinfo and IPv6 literals fail the label rule.
 */
function isValidIconHost(host: string): boolean {
  if (host.length < 1 || host.length > 253) return false;
  const labels = host.split(".");
  if (labels.length < 1) return false;
  if (!labels.every((l) => /^[a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?$/.test(l))) return false;
  if (labels.every((l) => /^[0-9]+$/.test(l))) return false;
  return true;
}

/**
 * Build the route table for the HTTP server.
 * Takes all dependencies that route handlers close over.
 */
export interface BuildRoutesOptions {
  genManager: GenerationManager;
  modelManager: ModelManager;
  ollama: OllamaStateClient;
  icon?: (host: string, signal: AbortSignal) => Promise<IconResult>;
  researchModel?: string;
  codingModels?: CodingModelsConfig;
  keepAliveMs?: number;
  /** FR73: true while some coding job is running; chat and model load/unload are refused then. Defaults to never. */
  jobRunning?: () => boolean;
}

/** FR73: the refusal for chat and model load/unload while a job's state is "running". */
function jobRunningResponse(): Response {
  return errorResponse("job_running", "A coding job is running \u2014 wait for it or stop it", 409);
}

export function buildRoutes({
  genManager,
  modelManager,
  ollama,
  icon,
  researchModel = DEFAULT_RESEARCH_MODEL,
  codingModels = DEFAULT_CODING_MODELS,
  keepAliveMs = DEFAULT_KEEP_ALIVE_MS,
  jobRunning = () => false,
}: BuildRoutesOptions): Route[] {
  const routes: Route[] = [
    {
      method: "GET",
      path: "/v1/icon",
      handler: async (req) => {
        const host = (new URL(req.url).searchParams.get("host") ?? "").toLowerCase();
        if (!isValidIconHost(host)) {
          return errorResponse("bad_host", "host must be a DNS hostname", 400);
        }
        let result: IconResult | undefined;
        try {
          result = icon ? await icon(host, req.signal) : undefined;
        } catch {
          result = undefined;
        }
        if (!result || result.kind === "unavailable") {
          return errorResponse(
            "icon_unavailable",
            "Icon lookup is unavailable",
            result?.kind === "unavailable" && result.timeout ? 504 : 502
          );
        }
        if (result.kind === "none") {
          return errorResponse("no_icon", "No icon for this site", 404);
        }
        return new Response(result.bytes, {
          status: 200,
          headers: {
            "Content-Type": result.contentType,
            "Cache-Control": "private, max-age=86400",
          },
        });
      },
    },
    {
      method: "GET",
      path: "/v1/state",
      handler: async () => {
        try {
          const state = await modelManager.state();
          return jsonResponse({
            ...state,
            models: state.models.map((model) => ({
              ...model,
              coding: codingModels.models.includes(model.name),
              coding_suggested: model.name === codingModels.suggested,
            })),
            deep_research_model: researchModel,
          });
        } catch (error) {
          if (error instanceof OllamaDownError) {
            return errorResponse("ollama_down", error.message, 503);
          }
          throw error;
        }
      },
    },
    {
      method: "POST",
      path: "/v1/models/load",
      handler: async (req) => {
        let raw: unknown;
        try {
          raw = await req.json();
        } catch {
          return errorResponse("bad_request", "Malformed JSON body", 400);
        }
        const parsed = parseLoadRequest(raw);
        if (typeof parsed === "string") {
          return errorResponse("bad_request", parsed, 400);
        }

        if (jobRunning()) return jobRunningResponse();
        try {
          const operation = await modelManager.load(parsed.name, { confirm: parsed.confirm });
          return jsonResponse({ operation }, 202);
        } catch (error) {
          if (error instanceof UnknownModelError) {
            return errorResponse("unknown_model", error.message, 404);
          }
          if (error instanceof OperationInProgressError) {
            return errorResponse("operation_in_progress", error.message, 409);
          }
          if (error instanceof OllamaDownError) {
            return errorResponse("ollama_down", error.message, 503);
          }
          if (error instanceof ConfirmationRequiredError) {
            return confirmationRequired(error);
          }
          throw error;
        }
      },
    },
    {
      method: "POST",
      path: "/v1/models/unload",
      handler: async (req) => {
        // Body is optional: empty means `{}`; `confirm: true` confirms past
        // the busy-confirmation rule (FR6).
        const parsed = parseUnloadRequest(await req.text());
        if (typeof parsed === "string") {
          return errorResponse("bad_request", parsed, 400);
        }

        if (jobRunning()) return jobRunningResponse();
        try {
          const operation = await modelManager.unload({ confirm: parsed.confirm });
          return jsonResponse({ operation }, 202);
        } catch (error) {
          if (error instanceof OperationInProgressError) {
            return errorResponse("operation_in_progress", error.message, 409);
          }
          if (error instanceof OllamaDownError) {
            return errorResponse("ollama_down", error.message, 503);
          }
          if (error instanceof ConfirmationRequiredError) {
            return confirmationRequired(error);
          }
          throw error;
        }
      },
    },
    {
      method: "POST",
      path: "/v1/chat",
      handler: async (req) => {
        let raw: unknown;
        try {
          raw = await req.json();
        } catch {
          return errorResponse("bad_request", "Malformed JSON body", 400);
        }
        const body = parseChatRequest(raw);
        if (typeof body === "string") {
          return errorResponse("bad_request", body, 400);
        }

        if (body.deep_research === true && body.web !== true) {
          return errorResponse(
            "deep_research_needs_web",
            "Deep research needs web search to be on",
            400
          );
        }
        if (jobRunning()) return jobRunningResponse();
        if (modelManager.isBusy()) {
          return errorResponse(
            "operation_in_progress",
            "A model load/unload operation is in progress",
            409
          );
        }

        const alreadyActive = genManager.getActiveGenId();
        if (alreadyActive !== null) {
          return errorResponse(
            "generation_in_flight",
            "A generation is already in progress",
            409,
            { generation_id: alreadyActive }
          );
        }

        let residentNames: string[];
        try {
          residentNames = (await ollama.ps()).models.map((m) => m.name);
        } catch {
          return errorResponse("ollama_down", "Unable to reach Ollama", 503);
        }
        if (!residentNames.includes(body.model)) {
          return errorResponse(
            "model_not_resident",
            `Model "${body.model}" is not loaded; load it first`,
            409
          );
        }

        if (body.deep_research === true && body.model !== researchModel) {
          return errorResponse(
            "deep_research_model_not_loaded",
            `Load ${researchModel} to use deep research`,
            409
          );
        }

        if (body.web === true && !(await modelManager.supportsTools(body.model))) {
          return errorResponse(
            "tools_unsupported",
            `Model "${body.model}" does not support tool calling, so web search is unavailable`,
            409
          );
        }

        // Re-check in the same tick as starting: a load/unload may have been
        // claimed during the ps() await above. The model manager relies on
        // this - once it has claimed, no reply can start behind its back.
        // Likewise a job may have become running during those awaits (FR73).
        if (jobRunning()) return jobRunningResponse();
        if (modelManager.isBusy()) {
          return errorResponse(
            "operation_in_progress",
            "A model load/unload operation is in progress",
            409
          );
        }

        const genId = crypto.randomUUID();
        try {
          genManager.startGeneration(genId, body);
        } catch {
          // Lost the race between the check above and starting.
          const stillActive = genManager.getActiveGenId();
          return errorResponse(
            "generation_in_flight",
            "A generation is already in progress",
            409,
            { generation_id: stillActive }
          );
        }

        return sseResponse(genManager, genId, 0, { "x-generation-id": genId }, keepAliveMs);
      },
    },
    {
      method: "GET",
      path: "/v1/generations/{id}/events",
      handler: async (req, params) => {
        const genId = params.id;
        if (!knownGeneration(genManager, genId)) {
          return errorResponse("unknown_generation", "No such generation", 404);
        }

        const fromSeq = parseResumeSeq(req.headers.get("Last-Event-ID"));
        return sseResponse(genManager, genId, fromSeq, {}, keepAliveMs);
      },
    },
    {
      method: "POST",
      path: "/v1/generations/{id}/cancel",
      handler: async (req, params) => {
        const genId = params.id;
        if (!knownGeneration(genManager, genId)) {
          return errorResponse("unknown_generation", "No such generation", 404);
        }

        const cancelled = genManager.cancelGeneration(genId);
        return jsonResponse(
          { status: cancelled ? "cancelled" : "already_complete" },
          200
        );
      },
    },
  ];

  return routes;
}

/**
 * Create the HTTP server
 */
export function createServer({
  ollama,
  manager,
  models,
  port = DEFAULT_PORT,
  icon,
  researchModel = DEFAULT_RESEARCH_MODEL,
  codingModels = DEFAULT_CODING_MODELS,
  keepAliveMs = DEFAULT_KEEP_ALIVE_MS,
  projects,
  jobs,
}: CreateServerOptions): ReturnType<typeof Bun.serve> {
  const genManager = manager ?? new GenerationManager(ollama);
  const modelManager = models ?? new ModelManager(ollama, genManager, {}, { model: researchModel, numCtx: genManager.researchNumCtx() });

  const jobRoutes = buildJobRoutes(jobs, projects, ollama, {
    // FR73 / FR3: a running job's model is swap-loaded through the model manager. The owner already
    // confirmed at the job route (FR6), and while a job runs no chat can start, so this load is confirmed.
    jobModel: { ensureLoaded: (name, numCtx) => modelManager.loadAndWait(name, { confirm: true, numCtx }) },
    replyInProgress: () => genManager.getActiveGeneration() !== null,
    // FR77: the real client reads Ollama's version; fakes without version() start jobs unchecked.
    ollamaVersion: ollama.version ? () => ollama.version!() : undefined,
    // FR82: the review model must be installed before a job starts.
    installedModels: async () => (await ollama.tags()).models.map((m) => m.name),
  });
  const routes = [...buildRoutes({
    genManager,
    modelManager,
    ollama,
    icon,
    researchModel,
    codingModels,
    keepAliveMs,
    jobRunning: jobRoutes.jobRunning,
  }), ...buildProjectRoutes(projects), ...jobRoutes.routes, ...buildFeatureRoutes(jobs, projects, jobRoutes.featureModel, jobRoutes.service)];

  return Bun.serve({
    hostname: LISTEN_HOST,
    port,
    idleTimeout: 255,
    fetch: async (req: Request) => {
      const url = new URL(req.url);
      const pathname = url.pathname;
      const method = req.method;

      // Verify authentication first (before routing)
      const auth = verifyAuth(req);
      if (!auth) {
        return unauthorized();
      }

      // Find matching route
      let matchedRoute: Route | undefined;
      let params: Record<string, string> = {};

      for (const route of routes) {
        if (route.method === method) {
          const matched = matchPath(route.path, pathname);
          if (matched !== null) {
            matchedRoute = route;
            params = matched;
            break;
          }
        }
      }

      if (!matchedRoute) {
        return new Response("Not Found", { status: 404 });
      }

      try {
        const response = await matchedRoute.handler(req, params, auth);
        return response;
      } catch (error) {
        console.error("Route error:", error);
        return errorResponse(
          "internal_error",
          "An internal error occurred",
          500
        );
      }
    },
  });
}
