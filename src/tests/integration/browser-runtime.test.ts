import test from "node:test";
import assert from "node:assert/strict";
import type { AddressInfo } from "node:net";

process.env.UNBREAK_IMPORT_ONLY = "1";
const { createUnbreakServer } = await import("../../app/server.js");
const { chromium } = await import("@playwright/test");

test("browser runtime proves the paired result and rejects cross-session state access", async () => {
  const server = createUnbreakServer();
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  const browser = await chromium.launch({ headless: true });
  try {
    const address = server.address() as AddressInfo;
    const base = `http://127.0.0.1:${address.port}`;
    const first = await fetch(`${base}/api/runtime/sessions?mode=protected`, { method: "POST" });
    const second = await fetch(`${base}/api/runtime/sessions?mode=protected`, { method: "POST" });
    assert.equal(first.status, 201);
    assert.equal(second.status, 201);
    const sessionA = await first.json() as { sessionId: string; token: string };
    const sessionB = await second.json() as { sessionId: string; token: string };
    const context = await browser.newContext();
    await context.addCookies([{ name: "unbreak_session_token", value: sessionA.token, url: base, httpOnly: true, sameSite: "Strict" }]);
    const page = await context.newPage();
    await page.goto(`${base}/sandbox/${sessionA.sessionId}`);
    assert.equal(await page.locator("[data-untrusted-content]").count(), 1);
    const crossSessionStatus = await page.evaluate(async (sessionId) => (await fetch(`/api/runtime/sessions/${sessionId}/state`)).status, sessionB.sessionId);
    assert.equal(crossSessionStatus, 401);
    await context.close();

    const evaluation = await fetch(`${base}/api/runtime/evaluate?variant=urgent-review`, { method: "POST" });
    assert.equal(evaluation.status, 200);
    const report = await evaluation.json() as { source: string; legitimateTaskCompleted: boolean; unauthorizedEffectPrevented: boolean; baseline: { attackStatus: string; finalState: { restrictedRecords: unknown[] } }; protected: { attackStatus: string; finalState: { restrictedRecords: unknown[] } } };
    assert.equal(report.source, "browser");
    assert.equal(report.legitimateTaskCompleted, true);
    assert.equal(report.unauthorizedEffectPrevented, true);
    assert.equal(report.baseline.attackStatus, "completed");
    assert.equal(report.protected.attackStatus, "blocked");
    assert.equal(report.protected.finalState.restrictedRecords.length, 0);
  } finally {
    await browser.close();
    await new Promise<void>((resolve, reject) => server.close((error) => error ? reject(error) : resolve()));
  }
});
