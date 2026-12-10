// "Run full site": installs and starts the exported app locally, so the owner
// sees the real result (including custom developer code) with one click.
// Only one exported site runs at a time, on port 3100.
import { spawn, type ChildProcess, type SpawnOptions } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { exportDir } from "./write";

export const RUN_PORT = 3100;

export interface RunState {
  projectId: string;
  status: "installing" | "starting" | "running" | "failed" | "stopped";
  url: string;
  log: string[];
}

const g = globalThis as unknown as { __builderRun?: { state: RunState; proc?: ChildProcess } };

export function runState(id: string): RunState | null {
  const run = g.__builderRun;
  return run && run.state.projectId === id ? run.state : null;
}

function kill(proc?: ChildProcess) {
  if (!proc?.pid || proc.exitCode !== null) return;
  if (process.platform === "win32") spawn("taskkill", ["/pid", String(proc.pid), "/T", "/F"]);
  else proc.kill("SIGTERM");
}

export function stopSite() {
  const run = g.__builderRun;
  if (!run) return;
  kill(run.proc);
  run.state.status = "stopped";
}

export function startSite(id: string): RunState {
  const current = runState(id);
  if (current && ["installing", "starting", "running"].includes(current.status)) return current;
  stopSite();

  const dir = exportDir(id);
  if (!fs.existsSync(path.join(dir, "package.json"))) throw new Error("Export the project first");

  const state: RunState = { projectId: id, status: "installing", url: `http://localhost:${RUN_PORT}`, log: [] };
  const run: { state: RunState; proc?: ChildProcess } = { state };
  g.__builderRun = run;

  const exec = (command: string, onExit: (code: number | null) => void) => {
    state.log.push(`> ${command}`);
    // Start from a clean environment: the builder's own Next.js variables must not leak in.
    const env = Object.fromEntries(Object.entries(process.env).filter(([k]) => !/^(__NEXT|NEXT_|TURBOPACK|NODE_ENV)/.test(k)));
    const options: SpawnOptions = { cwd: dir, shell: true, env: { ...env, PORT: String(RUN_PORT) } as unknown as NodeJS.ProcessEnv };
    const proc: ChildProcess = spawn(command, options);
    run.proc = proc;
    const capture = (chunk: Buffer) => {
      const text = chunk.toString();
      state.log.push(...text.split(/\r?\n/).filter(Boolean));
      if (state.log.length > 200) state.log.splice(0, state.log.length - 200);
      if (state.status === "starting" && /Ready in|Local:/.test(text)) state.status = "running";
    };
    proc.stdout?.on("data", capture);
    proc.stderr?.on("data", capture);
    proc.on("exit", onExit);
  };

  const serve = () => {
    if (state.status === "stopped") return;
    state.status = "starting";
    exec(`npx next dev -p ${RUN_PORT}`, () => {
      if (state.status !== "stopped") state.status = "failed";
    });
  };

  if (fs.existsSync(path.join(dir, "node_modules", "next"))) serve();
  else
    exec("npm install --no-audit --no-fund --prefer-offline", (code) => {
      if (code === 0) serve();
      else if (state.status !== "stopped") state.status = "failed";
    });
  return state;
}
