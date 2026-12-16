import { AuditLog, type AuditRecord, type AuditVerification } from "./audit.js";

export interface RecordedReplay {
  mode: "recorded";
  sessionId: string;
  eventCount: number;
  events: readonly AuditRecord[];
  audit: AuditVerification;
  sideEffectsReexecuted: false;
}

/** Reconstructs evidence only; it never dispatches an external or local side effect. */
export async function replayRecorded(sessionId: string, auditPath: string): Promise<RecordedReplay> {
  const log = new AuditLog(auditPath);
  const events = await log.read();
  return { mode: "recorded", sessionId, eventCount: events.length, events, audit: await log.verify(), sideEffectsReexecuted: false };
}
