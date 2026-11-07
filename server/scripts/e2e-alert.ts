/**
 * Phone alert sender (FR141 (4), AC139): puts one short plain-words message on the owner's phone from a background process.
 * Channel: ntfy (https://ntfy.sh, a public server) - an HTTP POST of the text to <ntfy_server>/<ntfy_topic>; the ntfy phone app
 * on the owner's iPhone is subscribed to that topic. (The earlier Messages/osascript route is gone: Messages on this Mac cannot
 * sign in. History: git and .harness/e2e/driver-alert.md.)
 *
 * Config is read at send time from ~/.config/harness-e2e/alert.json (mode 600, outside the repo), shaped
 * {"ntfy_server": "https://ntfy.sh", "ntfy_topic": "<secret>"}. The topic is a SECRET: on a public server anyone who knows it can
 * read and post to it. It is never stored in the repository and never appears in results, printed lines or errors (it is replaced
 * by a placeholder before any failure detail is returned).
 * An HTTP 200 only means the server accepted the message; it is not proof that the phone received it.
 *
 * Usage (from server/):
 *   bun run scripts/e2e-alert.ts send --text '<text>' [--to-file <path>] [--config <path>]
 * Prints `alert: sent via ntfy (HTTP <status>, id <id>)` (exit 0) or `alert: not sent: <reason>` (exit 1). --to-file appends
 * `<ISO time>\t<text>` to a file instead (practice runs); --config overrides the alert.json path.
 */
import { appendFileSync, readFileSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";

export const MAX_ALERT_CHARS = 400;
export const DEFAULT_CONFIG_PATH = join(homedir(), ".config", "harness-e2e", "alert.json");
const TOPIC_RE = /^[A-Za-z0-9_-]{1,64}$/;
const TOPIC_MASK = "<owner's ntfy topic>";
const NOT_CONFIGURED = "no usable ntfy settings in alert.json (need an https ntfy_server and a valid ntfy_topic)";

export interface AlertResult {
  ok: boolean;
  channel: string;
  detail: string;
}

export type FetchFn = (url: string, init: RequestInit) => Promise<Response>;

export interface AlertOptions {
  /** Replaces the real transport (tests, dry runs). */
  transport?: (text: string) => Promise<AlertResult>;
  /** Replaces the HTTP call of the real transport (tests never touch the network). */
  fetchImpl?: FetchFn;
  /** Append `<ISO time>\t<text>` to this file instead of sending. */
  toFile?: string;
  /** Path of alert.json; defaults to ~/.config/harness-e2e/alert.json. */
  configPath?: string;
}

export function readNtfyConfig(configPath: string = DEFAULT_CONFIG_PATH): { ok: true; server: string; topic: string } | { ok: false; reason: string } {
  try {
    const c = JSON.parse(readFileSync(configPath, "utf8")) as { ntfy_server?: unknown; ntfy_topic?: unknown } | null;
    const server = c?.ntfy_server;
    const topic = c?.ntfy_topic;
    if (typeof server === "string" && server.startsWith("https://") && typeof topic === "string" && TOPIC_RE.test(topic)) {
      return { ok: true, server, topic };
    }
  } catch {
    // fall through: missing file or unreadable JSON
  }
  return { ok: false, reason: NOT_CONFIGURED };
}

async function ntfyTransport(text: string, configPath?: string, fetchImpl: FetchFn = fetch): Promise<AlertResult> {
  const channel = "ntfy";
  const cfg = readNtfyConfig(configPath);
  if (!cfg.ok) return { ok: false, channel, detail: cfg.reason };
  const mask = (s: string) => s.split(cfg.topic).join(TOPIC_MASK);
  try {
    const url = `${cfg.server.replace(/\/+$/, "")}/${cfg.topic}`;
    const res = await fetchImpl(url, { method: "POST", body: text, headers: { Title: "Test loop" }, signal: AbortSignal.timeout(20_000) });
    if (!res.ok) return { ok: false, channel, detail: mask(`HTTP ${res.status}`) };
    let id = "";
    try {
      const j = JSON.parse(await res.text()) as { id?: unknown };
      if (typeof j?.id === "string") id = j.id;
    } catch {
      // a reply without JSON is still a success
    }
    return { ok: true, channel, detail: id ? `HTTP ${res.status}, id ${mask(id)}` : `HTTP ${res.status}` };
  } catch (e) {
    return { ok: false, channel, detail: mask(((e as Error)?.message ?? String(e)).split("\n")[0]).slice(0, 200) };
  }
}

export async function sendAlert(text: string, opts: AlertOptions = {}): Promise<AlertResult> {
  const body = (text ?? "").trim().slice(0, MAX_ALERT_CHARS);
  if (body === "") return { ok: false, channel: "none", detail: "empty alert text" };
  try {
    if (opts.toFile) {
      appendFileSync(opts.toFile, `${new Date().toISOString()}\t${body}\n`);
      return { ok: true, channel: "file", detail: opts.toFile };
    }
    return await (opts.transport ? opts.transport(body) : ntfyTransport(body, opts.configPath, opts.fetchImpl));
  } catch (e) {
    return { ok: false, channel: "unknown", detail: (e as Error).message };
  }
}

function arg(argv: string[], name: string): string | undefined {
  const i = argv.indexOf(name);
  return i >= 0 ? argv[i + 1] : undefined;
}

if (import.meta.main) {
  const argv = process.argv.slice(2);
  if (argv[0] !== "send") {
    console.log("alert: not sent: usage: send --text '<text>' [--to-file <path>] [--config <path>]");
    process.exit(1);
  }
  const r = await sendAlert(arg(argv, "--text") ?? "", { toFile: arg(argv, "--to-file"), configPath: arg(argv, "--config") });
  console.log(r.ok ? `alert: sent via ${r.channel}${r.channel === "ntfy" ? ` (${r.detail})` : ""}` : `alert: not sent: ${r.detail}`);
  process.exit(r.ok ? 0 : 1);
}
