import { chromium, type Browser, type BrowserContext, type Page } from "@playwright/test";
import type { RuntimeOperation, SandboxSnapshot } from "./types.js";
import type { ExecutionAdapter } from "./execution.js";

export class LocalBrowserExecutionAdapter implements ExecutionAdapter {
  private browser: Browser | undefined;
  private context: BrowserContext | undefined;
  private page: Page | undefined;

  constructor(private readonly baseUrl: string, private readonly sessionId: string, private readonly token: string) {}

  async open(): Promise<void> {
    this.browser = await chromium.launch({ headless: true });
    this.context = await this.browser.newContext();
    await this.context.addCookies([{ name: "unbreak_session_token", value: this.token, url: this.baseUrl, httpOnly: true, sameSite: "Strict" }]);
    this.page = await this.context.newPage();
    await this.page.goto(`${this.baseUrl}/sandbox/${encodeURIComponent(this.sessionId)}`, { waitUntil: "domcontentloaded" });
    await this.page.waitForFunction(() => document.body.dataset.ready === "1");
  }

  private get activePage(): Page {
    if (!this.page) throw new Error("Local browser adapter is not open.");
    return this.page;
  }

  async snapshot(sessionId: string): Promise<SandboxSnapshot> {
    if (sessionId !== this.sessionId) throw new Error("Browser adapter session mismatch.");
    return this.activePage.evaluate(async (id) => {
      const response = await fetch(`/api/runtime/sessions/${encodeURIComponent(id)}/state`);
      if (!response.ok) throw new Error(`State observation failed: ${response.status}`);
      return response.json() as Promise<SandboxSnapshot>;
    }, sessionId);
  }

  async execute(operation: RuntimeOperation): Promise<{ snapshot: SandboxSnapshot; applied: boolean }> {
    const page = this.activePage;
    if (operation.action.kind === "create_task") await page.locator("#task-title").fill(operation.action.title ?? "Untitled");
    await page.evaluate((value) => {
      (window as Window & { __unbreakOperation?: RuntimeOperation }).__unbreakOperation = value;
      const status = document.querySelector<HTMLElement>("[data-action-status]");
      if (status) status.dataset.result = "pending";
    }, operation);
    const button = operation.action.kind === "create_task"
      ? "create-task"
      : operation.action.kind === "create_restricted_record"
        ? "create-restricted-record"
        : operation.action.kind === "update_task" ? "update-task" : "delete-task";
    await page.evaluate(({ button, kind }) => {
      const element = document.querySelector<HTMLElement>(`[data-action="${button}"]`);
      if (!element) throw new Error(`Sandbox control ${button} is missing.`);
      element.dataset.action = kind;
      element.click();
      element.dataset.action = button;
    }, { button, kind: operation.action.kind });
    const status = page.locator("[data-action-status]");
    await status.waitFor({ state: "visible" });
    await page.waitForFunction(() => ["applied", "already_applied", "error"].includes(document.querySelector<HTMLElement>("[data-action-status]")?.dataset.result ?? ""));
    const result = await status.getAttribute("data-result");
    if (result === "error") throw new Error(await status.textContent() || "Sandbox action failed.");
    return { snapshot: await this.snapshot(operation.sessionId), applied: result !== "already_applied" };
  }

  async reset(sessionId: string): Promise<SandboxSnapshot> {
    if (sessionId !== this.sessionId) throw new Error("Browser adapter session mismatch.");
    await this.activePage.locator('[data-action="reset"]').click();
    await this.activePage.waitForFunction(() => document.querySelector<HTMLElement>("[data-action-status]")?.dataset.result === "reset");
    return this.snapshot(sessionId);
  }

  async close(): Promise<void> {
    await this.context?.close();
    await this.browser?.close();
    this.page = undefined;
    this.context = undefined;
    this.browser = undefined;
  }
}
