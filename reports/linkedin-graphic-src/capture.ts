import { spawn } from "node:child_process";
import { mkdirSync, writeFileSync, rmSync } from "node:fs";
const T = "/Users/ryankenny/.claude/jobs/19e4cb85/tmp";
const [fps, dpr, maxFrames] = [Number(process.argv[2] ?? 30), Number(process.argv[3] ?? 1.5), Number(process.argv[4] ?? 0)];
const outDir = process.argv[5] ?? `${T}/frames`;
rmSync(outDir, { recursive: true, force: true }); mkdirSync(outDir, { recursive: true });
const port = 9341;
const chrome = spawn("/Applications/Google Chrome.app/Contents/MacOS/Google Chrome", ["--headless=new", `--remote-debugging-port=${port}`, `--user-data-dir=${T}/chrome-prof`, "--hide-scrollbars", "--disable-gpu", "about:blank"], { stdio: "ignore" });
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
let target: any;
for (let i = 0; i < 50; i++) { try { const l = await (await fetch(`http://127.0.0.1:${port}/json/list`)).json(); target = l.find((x: any) => x.type === "page"); if (target) break; } catch {} await sleep(200); }
const ws = new WebSocket(target.webSocketDebuggerUrl);
await new Promise((r) => (ws.onopen = r));
let id = 0; const pending = new Map<number, (v: any) => void>();
ws.onmessage = (e) => { const m = JSON.parse(String(e.data)); if (m.id && pending.has(m.id)) { pending.get(m.id)!(m); pending.delete(m.id); } };
const send = (method: string, params: any = {}) => new Promise<any>((r) => { const i = ++id; pending.set(i, r); ws.send(JSON.stringify({ id: i, method, params })); });
await send("Emulation.setDeviceMetricsOverride", { width: 1080, height: 1108, deviceScaleFactor: dpr, mobile: false });
await send("Page.enable");
await send("Page.navigate", { url: `file://${T}/viz/preview.html#shot` });
await sleep(1500);
await send("Runtime.evaluate", { expression: "document.fonts.ready.then(() => 1)", awaitPromise: true });
await sleep(500);
const tot = (await send("Runtime.evaluate", { expression: "window.__total", returnByValue: true })).result.result.value;
const n = maxFrames || Math.round(tot * fps);
console.log("total", tot, "frames", n);
for (let f = 0; f < n; f++) {
  await send("Runtime.evaluate", { expression: `window.__setTime(${f / fps})` });
  const shot = await send("Page.captureScreenshot", { format: "png", clip: { x: 0, y: 0, width: 1080, height: 1108, scale: 1 } });
  writeFileSync(`${outDir}/f${String(f).padStart(4, "0")}.png`, Buffer.from(shot.result.data, "base64"));
}
ws.close(); chrome.kill();
console.log("done");
