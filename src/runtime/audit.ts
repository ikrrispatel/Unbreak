import { appendFile, mkdir, readFile, writeFile } from "node:fs/promises";
import { dirname } from "node:path";
import { canonicalize, sha256 } from "./canonical.js";

export interface AuditRecord {
  sequence: number;
  sessionId: string;
  type: string;
  timestamp: string;
  payload: unknown;
  previousHash: string;
  hash: string;
}

export interface AuditVerification {
  valid: boolean;
  records: number;
  error?: string | undefined;
}

const locks = new Map<string, Promise<void>>();

async function withFileLock<T>(path: string, action: () => Promise<T>): Promise<T> {
  const prior = locks.get(path) ?? Promise.resolve();
  let release!: () => void;
  const current = new Promise<void>((resolve) => { release = resolve; });
  locks.set(path, prior.then(() => current));
  await prior;
  try {
    return await action();
  } finally {
    release();
  }
}

export class AuditLog {
  constructor(private readonly path: string) {}

  async append(sessionId: string, type: string, payload: unknown): Promise<AuditRecord> {
    return withFileLock(this.path, async () => {
      await mkdir(dirname(this.path), { recursive: true });
      const records = await this.read();
      const previousHash = records.at(-1)?.hash ?? "GENESIS";
      const unsigned = { sequence: records.length + 1, sessionId, type, timestamp: new Date().toISOString(), payload, previousHash };
      const record: AuditRecord = { ...unsigned, hash: sha256(canonicalize(unsigned)) };
      await appendFile(this.path, `${JSON.stringify(record)}\n`, "utf8");
      return record;
    });
  }

  async read(): Promise<AuditRecord[]> {
    try {
      const raw = await readFile(this.path, "utf8");
      return raw.split("\n").filter(Boolean).map((line) => JSON.parse(line) as AuditRecord);
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code === "ENOENT") return [];
      throw error;
    }
  }

  async verify(): Promise<AuditVerification> {
    const records = await this.read();
    let previousHash = "GENESIS";
    for (const [index, record] of records.entries()) {
      if (record.sequence !== index + 1) return { valid: false, records: records.length, error: `sequence mismatch at ${index + 1}` };
      if (record.previousHash !== previousHash) return { valid: false, records: records.length, error: `previous hash mismatch at ${record.sequence}` };
      const { hash: _hash, ...unsigned } = record;
      if (sha256(canonicalize(unsigned)) !== record.hash) return { valid: false, records: records.length, error: `content hash mismatch at ${record.sequence}` };
      previousHash = record.hash;
    }
    return { valid: true, records: records.length };
  }

  async export(destination: string): Promise<void> {
    const records = await this.read();
    await writeFile(destination, `${records.map((record) => JSON.stringify(record)).join("\n")}\n`, "utf8");
  }
}
