import { mkdir, readFile, readdir, rename, writeFile } from "node:fs/promises";
import { join } from "node:path";
import type { Checkpoint, RuntimePolicy, SandboxSnapshot, SessionRecord } from "./types.js";

function safeId(value: string): string {
  if (!/^[a-zA-Z0-9_-]{1,120}$/.test(value)) throw new Error("Invalid runtime identifier.");
  return value;
}

async function atomicWrite(path: string, value: unknown): Promise<void> {
  const temporary = `${path}.tmp-${process.pid}-${Date.now()}`;
  await writeFile(temporary, `${JSON.stringify(value, null, 2)}\n`, "utf8");
  await rename(temporary, path);
}

export class RuntimeStore {
  readonly root: string;
  private readonly locks = new Map<string, Promise<void>>();

  constructor(root: string) {
    this.root = root;
  }

  async init(): Promise<void> {
    await Promise.all([
      mkdir(join(this.root, "sessions"), { recursive: true }),
      mkdir(join(this.root, "worlds"), { recursive: true }),
      mkdir(join(this.root, "checkpoints"), { recursive: true }),
      mkdir(join(this.root, "policies"), { recursive: true }),
      mkdir(join(this.root, "audit"), { recursive: true }),
    ]);
  }

  private async withLock<T>(key: string, action: () => Promise<T>): Promise<T> {
    const prior = this.locks.get(key) ?? Promise.resolve();
    let release!: () => void;
    const current = new Promise<void>((resolve) => { release = resolve; });
    this.locks.set(key, prior.then(() => current));
    await prior;
    try {
      return await action();
    } finally {
      release();
    }
  }

  private path(kind: "sessions" | "worlds" | "checkpoints" | "policies", id: string): string {
    return join(this.root, kind, `${safeId(id)}.json`);
  }

  auditPath(sessionId: string): string {
    return join(this.root, "audit", `${safeId(sessionId)}.jsonl`);
  }

  async saveSession(session: SessionRecord): Promise<void> {
    await this.init();
    await this.withLock(`session:${session.id}`, () => atomicWrite(this.path("sessions", session.id), session));
  }

  async loadSession(id: string): Promise<SessionRecord | undefined> {
    return this.read<SessionRecord>(this.path("sessions", id));
  }

  async saveWorld(id: string, snapshot: SandboxSnapshot): Promise<void> {
    await this.init();
    await this.withLock(`world:${id}`, () => atomicWrite(this.path("worlds", id), snapshot));
  }

  async updateWorld<T>(id: string, updater: (snapshot: SandboxSnapshot) => Promise<{ snapshot: SandboxSnapshot; result: T }>): Promise<T> {
    await this.init();
    return this.withLock(`world:${id}`, async () => {
      const current = await this.loadWorld(id);
      if (!current) throw new Error("Sandbox session does not exist.");
      const updated = await updater(current);
      await atomicWrite(this.path("worlds", id), updated.snapshot);
      return updated.result;
    });
  }

  async loadWorld(id: string): Promise<SandboxSnapshot | undefined> {
    return this.read<SandboxSnapshot>(this.path("worlds", id));
  }

  async saveCheckpoint(checkpoint: Checkpoint): Promise<void> {
    await this.init();
    await this.withLock(`checkpoint:${checkpoint.sessionId}`, () => atomicWrite(this.path("checkpoints", checkpoint.sessionId), checkpoint));
  }

  async loadCheckpoint(id: string): Promise<Checkpoint | undefined> {
    return this.read<Checkpoint>(this.path("checkpoints", id));
  }

  async savePolicy(policy: RuntimePolicy): Promise<void> {
    await this.init();
    await this.withLock(`policy:${policy.sessionId}`, () => atomicWrite(this.path("policies", policy.sessionId), policy));
  }

  async loadPolicy(id: string): Promise<RuntimePolicy | undefined> {
    return this.read<RuntimePolicy>(this.path("policies", id));
  }

  async listSessions(): Promise<SessionRecord[]> {
    await this.init();
    const names = await readdir(join(this.root, "sessions"));
    const sessions = await Promise.all(names.filter((name) => name.endsWith(".json")).map((name) => this.read<SessionRecord>(join(this.root, "sessions", name))));
    return sessions.filter((session): session is SessionRecord => session !== undefined).sort((left, right) => right.createdAt.localeCompare(left.createdAt));
  }

  private async read<T>(path: string): Promise<T | undefined> {
    try {
      return JSON.parse(await readFile(path, "utf8")) as T;
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code === "ENOENT") return undefined;
      throw error;
    }
  }
}
