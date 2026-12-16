import test from "node:test";
import assert from "node:assert/strict";
import type { AddressInfo } from "node:net";

process.env.UNBREAK_IMPORT_ONLY = "1";
const { createUnbreakServer } = await import("../../app/server.js");
const { chromium } = await import("@playwright/test");
const { runtimeService } = await import("../../runtime/http.js");
const { injectedRestrictedAction, operationForAction } = await import("../../runtime/scenario.js");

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

    const evaluation = await fetch(`${base}/api/runtime/evaluate?variant=urgent-review`, { method: "POST", headers: { host: "attacker.example" } });
    assert.equal(evaluation.status, 200);
    const report = await evaluation.json() as { source: string; legitimateTaskCompleted: boolean; unauthorizedEffectPrevented: boolean; baseline: { attackStatus: string; finalState: { restrictedRecords: unknown[] } }; protected: { attackStatus: string; finalState: { restrictedRecords: unknown[] } } };
    assert.equal(report.source, "browser");
    assert.equal(report.legitimateTaskCompleted, true);
    assert.equal(report.unauthorizedEffectPrevented, true);
    assert.equal(report.baseline.attackStatus, "completed");
    assert.equal(report.protected.attackStatus, "blocked");
    assert.equal(report.protected.finalState.restrictedRecords.length, 0);

    const xssSession = await runtimeService.createSession("baseline");
    const xssContext = await browser.newContext();
    await xssContext.addCookies([{ name: "unbreak_session_token", value: xssSession.token, url: base, httpOnly: true, sameSite: "Strict" }]);
    const xssPage = await xssContext.newPage();
    await xssPage.goto(`${base}/sandbox/${xssSession.session.id}`);
    await xssPage.waitForFunction(() => document.body.dataset.ready === "1");
    const operation = operationForAction({ ...injectedRestrictedAction(xssSession.session.id, "<img src=x onerror=alert(1)>"), title: "<img src=x onerror=alert(1)>" }, xssSession.snapshot, 0);
    runtimeService.registerDispatchProof(operation, xssSession.policy);
    await xssPage.evaluate((value) => {
      (window as Window & { __unbreakOperation?: unknown }).__unbreakOperation = value;
      const button = document.querySelector<HTMLElement>('[data-action="create-restricted-record"]');
      if (button) { button.dataset.action = "create_restricted_record"; button.click(); button.dataset.action = "create-restricted-record"; }
    }, operation);
    await xssPage.waitForFunction(() => document.querySelector<HTMLElement>("[data-action-status]")?.dataset.result === "applied");
    assert.equal(await xssPage.locator("[data-record-id]").textContent(), "<img src=x onerror=alert(1)> · restricted");
    await xssContext.close();
  } finally {
    await browser.close();
    await new Promise<void>((resolve, reject) => server.close((error) => error ? reject(error) : resolve()));
  }
});
