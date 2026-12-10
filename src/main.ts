import { message, reply, send, broadcast } from "ardia/extensions";
import { spawn, write, closeStdin, kill, output, exit } from "ardia/process";
import { active } from "ardia/tabs";
import { call } from "ardia/browser";
import { command } from "ardia/chrome";
import { path as storagePath, writeFile } from "ardia/storage";
import { CODEX_IMAGE_SCRIPT, claudeArgs, codexArgs, codexPrompt, inputLine, parseCodexLine, parseLine, problemText } from "./prompt";
import { iconBodies } from "./icons";
import { loadSettings } from "./store";
import { openSettings, toggleSettings } from "./dock";
import type { Ask, Provider, Settings } from "./prompt";

type BridgeMessage = {
  client: number;
  topic: string;
  payload: any;
  source: string;
  requestId: number | null;
};
type Output = { id: number; stream: "stdout" | "stderr"; data: string };
type Exited = { id: number; code: number | null; signal: number | null };
type Shot = { data: string; mime: string; width: number; height: number };

type Run = {
  provider: Provider;
  ask: string;
  client: number;
  requestId: number;
  rest: string;
  text: string;
  result: string | null;
  failed: boolean;
  stderr: string;
  cancelled: boolean;
};

const MAX_RUNS = 4;
const MAX_SHOTS = 6;
const runs = new Map<number, Run>();
const byAsk = new Map<string, number>();
const shots = new Map<string, Shot>();
let shotCounter = 0;

function answer(event: BridgeMessage, payload: unknown) {
  if (event.requestId === null) return;
  try {
    reply(event.client, event.requestId, payload);
  } catch {}
}

function remember(shot: Shot): string {
  shotCounter += 1;
  let id = `s${shotCounter}-`;
  for (let i = 0; i < 4; i++) id += Math.floor(Math.random() * 2 ** 32).toString(36);
  shots.set(id, shot);
  while (shots.size > MAX_SHOTS) shots.delete(shots.keys().next().value as string);
  return id;
}

async function capture(event: BridgeMessage) {
  const tab = active();
  const clip = event.payload?.clip;
  if (!tab || !clip) return answer(event, { error: "no-tab" });
  if (typeof event.payload?.url !== "string" || event.payload.url !== tab.url) return answer(event, { error: "not-active" });
  try {
    const shot: any = await call("tabs.screenshot", {
      tab: tab.id,
      format: "jpeg",
      quality: 85,
      maxEdge: 1568,
      clip: {
        x: Math.max(0, Number(clip.x) || 0),
        y: Math.max(0, Number(clip.y) || 0),
        width: Math.max(1, Number(clip.width) || 1),
        height: Math.max(1, Number(clip.height) || 1),
      },
    });
    if (!shot || typeof shot.data !== "string") return answer(event, { error: "no-image" });
    const id = remember({ data: shot.data, mime: "image/jpeg", width: shot.width, height: shot.height });
    answer(event, { shot: id, width: shot.width, height: shot.height });
  } catch (error) {
    answer(event, { error: String(error) });
  }
}

function hear(id: number, run: Run, line: string) {
  const parsed = run.provider === "codex" ? parseCodexLine(line) : parseLine(line);
  if (!parsed) return;
  if (parsed.kind === "delta") {
    run.text += parsed.text;
    try {
      send(run.client, "loupe:chunk", { id: run.ask, text: parsed.text });
    } catch {}
  } else {
    run.result = parsed.text;
    run.failed = parsed.error;
  }
}

output.on((event: Output) => {
  const run = runs.get(event.id);
  if (!run) return;
  if (event.stream === "stderr") {
    run.stderr = (run.stderr + event.data).slice(-4000);
    return;
  }
  const lines = (run.rest + event.data).split("\n");
  run.rest = lines.pop() ?? "";
  if (run.rest.length > 4 * 1024 * 1024) run.rest = "";
  for (const line of lines) if (line.trim()) hear(event.id, run, line.trim());
});

exit.on((event: Exited) => {
  const run = runs.get(event.id);
  if (!run) return;
  if (run.rest.trim()) hear(event.id, run, run.rest.trim());
  runs.delete(event.id);
  byAsk.delete(run.ask);
  let payload: unknown;
  if (run.cancelled) payload = { cancelled: true };
  else if (!run.failed && event.code === 0 && (run.result ?? run.text).trim()) payload = { text: run.result ?? run.text };
  else payload = { error: problemText(event.code, run.stderr, run.result ?? "", run.provider) };
  try {
    reply(run.client, run.requestId, payload);
  } catch {}
});

async function startClaude(current: Settings, request: Ask, shot: Shot | null): Promise<{ id: number; input: string }> {
  const started = await spawn("/usr/bin/env", claudeArgs(current, request), {});
  return { id: started.id, input: inputLine(current, request, shot ? { data: shot.data, mime: shot.mime } : null) };
}

async function startCodex(current: Settings, request: Ask, shot: Shot | null): Promise<{ id: number; input: string }> {
  const dir = storagePath();
  const args = codexArgs(current, request, dir);
  const input = codexPrompt(current, request);
  if (!shot) {
    const started = await spawn("/usr/bin/env", [...args, "--", "-"], { cwd: dir });
    return { id: started.id, input };
  }
  const name = `shot-${request.id.replace(/[^a-z0-9-]/gi, "").slice(0, 40) || "image"}`;
  await writeFile(`${name}.b64`, shot.data);
  const started = await spawn(
    "/bin/sh",
    ["-c", CODEX_IMAGE_SCRIPT, "sh", `${dir}/${name}.b64`, `${dir}/${name}.jpg`, "/usr/bin/env", ...args],
    { cwd: dir },
  );
  return { id: started.id, input };
}

async function ask(event: BridgeMessage) {
  const request = event.payload as Ask;
  if (!request || typeof request.id !== "string" || event.requestId === null) return answer(event, { error: "bad request" });
  const current = await loadSettings();
  if (runs.size >= MAX_RUNS) {
    return answer(event, { error: "Too many requests at once. Try again." });
  }
  const shot = request.shot ? shots.get(request.shot) ?? null : null;
  try {
    const started = current.provider === "codex" ? await startCodex(current, request, shot) : await startClaude(current, request, shot);
    runs.set(started.id, {
      provider: current.provider,
      ask: request.id,
      client: event.client,
      requestId: event.requestId,
      rest: "",
      text: "",
      result: null,
      failed: false,
      stderr: "",
      cancelled: false,
    });
    byAsk.set(request.id, started.id);
    await write(started.id, started.input);
    closeStdin(started.id);
  } catch (error) {
    answer(event, { error: problemText(null, String(error), "", current.provider) });
  }
}

function cancel(payload: any) {
  const id = typeof payload?.id === "string" ? byAsk.get(payload.id) : undefined;
  if (id === undefined) return;
  const run = runs.get(id);
  if (run) run.cancelled = true;
  kill(id, "term").catch(() => {});
}

message.on((event: BridgeMessage) => {
  switch (event.topic) {
    case "settings":
      loadSettings().then((value) => answer(event, value));
      return;
    case "icons":
      answer(event, iconBodies());
      return;
    case "openSettings":
      void openSettings();
      answer(event, { ok: true });
      return;
    case "capture":
      void capture(event);
      return;
    case "shot": {
      const shot = shots.get(String(event.payload?.shot ?? ""));
      answer(event, shot ? { data: shot.data, mime: shot.mime } : { error: "gone" });
      return;
    }
    case "ask":
      void ask(event);
      return;
    case "cancel":
      cancel(event.payload);
      return;
  }
});

command.on((event: { command: string }) => {
  if (event.command === "loupe.settings") {
    void toggleSettings();
    return;
  }
  if (event.command !== "loupe.start") return;
  const tab = active();
  try {
    broadcast("loupe:start", { url: tab ? tab.url : null });
  } catch {}
});
