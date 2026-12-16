import { createHash } from "node:crypto";
import type { RuntimeOperation, SandboxSnapshot } from "./types.js";

export function canonicalize(value: unknown): string {
  if (value === null || typeof value !== "object") return JSON.stringify(value);
  if (Array.isArray(value)) return `[${value.map((item) => canonicalize(item)).join(",")}]`;
  const record = value as Record<string, unknown>;
  return `{${Object.keys(record).filter((key) => record[key] !== undefined).sort().map((key) => `${JSON.stringify(key)}:${canonicalize(record[key])}`).join(",")}}`;
}

export function sha256(value: string): string {
  return createHash("sha256").update(value).digest("hex");
}

export function snapshotDigest(snapshot: SandboxSnapshot): string {
  return sha256(canonicalize(snapshot));
}

export function operationDigest(operation: Omit<RuntimeOperation, "digest"> | RuntimeOperation): string {
  const { digest: _digest, ...unsigned } = operation as RuntimeOperation;
  return sha256(canonicalize(unsigned));
}
