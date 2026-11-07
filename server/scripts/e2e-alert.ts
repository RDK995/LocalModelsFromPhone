/**
 * Phone alert sender (FR141 (4), AC139): puts one short plain-words message on the owner's phone from a background process.
 * Channel (settled by probe, see .harness/e2e/driver-alert.md): the macOS Messages app via osascript. It uses an enabled,
 * connected iMessage account if there is one, else the enabled, connected SMS account (relayed through the paired iPhone).
 * `send` returning without error means Messages accepted the message; it is not proof of receipt.
 *
 * The owner's alert address (phone number or Apple ID email) is NEVER stored in the repository. It is read at send time from
 * ~/.config/harness-e2e/alert.json, shaped {"to": "..."}; keep that file mode 600 and outside the repo. It is passed to
 * osascript as an argument (not put in the script text) and never appears in results, printed lines or errors.
 * No token or third-party account is used.
 *
 * Usage (from server/):
 *   bun run scripts/e2e-alert.ts send --text '<text>' [--to-file <path>] [--config <path>]
 * Prints `alert: sent via <channel>` (exit 0) or `alert: not sent: <reason>` (exit 1). --to-file appends `<ISO time>\t<text>`
 * to a file instead (practice runs); --config overrides the alert.json path.
 */
import { spawn } from "node:child_process";
import { appendFileSync, readFileSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";

export const MAX_ALERT_CHARS = 400;
export const DEFAULT_CONFIG_PATH = join(homedir(), ".config", "harness-e2e", "alert.json");
const NO_ADDRESS = 'no alert address configured (alert.json missing or has no "to")';

export interface AlertResult {
  ok: boolean;
  channel: string;
  detail: string;
}

export interface AlertOptions {
  /** Replaces the real transport (tests, dry runs). */
  transport?: (text: string) => Promise<AlertResult>;
  /** Append `<ISO time>\t<text>` to this file instead of sending. */
  toFile?: string;
  /** Path of alert.json; defaults to ~/.config/harness-e2e/alert.json. */
  configPath?: string;
}

export function readAlertAddress(configPath: string = DEFAULT_CONFIG_PATH): { ok: true; address: string } | { ok: false; reason: string } {
  try {
    const to = (JSON.parse(readFileSync(configPath, "utf8")) as { to?: unknown })?.to;
    if (typeof to === "string" && to.trim() !== "") return { ok: true, address: to.trim() };
  } catch {
    // fall through: missing file or unreadable JSON
  }
  return { ok: false, reason: NO_ADDRESS };
}

const SCRIPT = [
  "on run argv",
  "set theText to item 1 of argv",
  "set theAddr to item 2 of argv",
  "with timeout of 25 seconds",
  'tell application "Messages"',
  "set chosen to missing value",
  "repeat with kind in {iMessage, SMS}",
  "repeat with a in accounts",
  "try",
  "if chosen is missing value and enabled of a and (connection status of a) is connected and (service type of a) is (contents of kind) then set chosen to a",
  "end try",
  "end repeat",
  "end repeat",
  'if chosen is missing value then error "no enabled, connected iMessage or SMS account in Messages"',
  "send theText to participant theAddr of chosen",
  "end tell",
  "end timeout",
  "end run",
];

/** osascript arguments: the script is fixed; text and address travel as argv, so no escaping is needed and the address stays out of the script. */
export function buildOsascriptArgs(text: string, address: string): string[] {
  return [...SCRIPT.flatMap((l) => ["-e", l]), text, address];
}

function runOsascript(args: string[]): Promise<{ code: number | null; err: string }> {
  return new Promise((resolve) => {
    try {
      const p = spawn("osascript", args, { stdio: ["ignore", "ignore", "pipe"] });
      let err = "";
      p.stderr.on("data", (d) => (err += d));
      p.on("error", (e) => resolve({ code: null, err: e.message }));
      p.on("close", (code) => resolve({ code, err }));
    } catch (e) {
      resolve({ code: null, err: (e as Error).message });
    }
  });
}

async function messagesTransport(text: string, configPath?: string): Promise<AlertResult> {
  const channel = "messages";
  const addr = readAlertAddress(configPath);
  if (!addr.ok) return { ok: false, channel, detail: addr.reason };
  const r = await runOsascript(buildOsascriptArgs(text, addr.address));
  if (r.code === 0) return { ok: true, channel, detail: "accepted by Messages" };
  // Keep the reason short and make sure the address cannot leak through it.
  const reason = r.err.split(addr.address).join("<alert.json address>").trim().split("\n")[0].slice(0, 200);
  return { ok: false, channel, detail: reason || `osascript exited ${r.code}` };
}

export async function sendAlert(text: string, opts: AlertOptions = {}): Promise<AlertResult> {
  const body = (text ?? "").trim().slice(0, MAX_ALERT_CHARS);
  if (body === "") return { ok: false, channel: "none", detail: "empty alert text" };
  try {
    if (opts.toFile) {
      appendFileSync(opts.toFile, `${new Date().toISOString()}\t${body}\n`);
      return { ok: true, channel: "file", detail: opts.toFile };
    }
    return await (opts.transport ? opts.transport(body) : messagesTransport(body, opts.configPath));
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
  console.log(r.ok ? `alert: sent via ${r.channel}` : `alert: not sent: ${r.detail}`);
  process.exit(r.ok ? 0 : 1);
}
