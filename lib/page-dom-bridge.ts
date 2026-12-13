"use client";

import type { PageController } from "@page-agent/page-controller";
import {
  assertSafeAction,
  parseSafeControls,
  type SafeControl,
  type SafePageAction,
} from "./page-dom-policy";

export interface PageDOMSnapshot {
  reportOpen: boolean;
  source: "PageController DOM";
  isDemo: true;
  snapshotId: string | null;
  activeTab: string | null;
  controls: SafeControl[];
  reportText: string;
  note: string;
}

type SafeActionResult = { success: boolean; message: string };

// Only controls within the PokéFactory report may be operated.
// The main chat, navigation, Notes, Monaco and generic generated content
// are deliberately NOT exposed as editable targets.
const TARGETS: { selector: string; action: SafePageAction }[] = [
  { selector: '.factory-report-tabs button[role="tab"]', action: "click" },
  { selector: ".gen-chart-switch button", action: "click" },
  { selector: ".gen-grid-table thead th button", action: "click" },
  { selector: ".gen-grid-footer button", action: "click" },
  { selector: ".gen-grid-columns summary", action: "click" },
  { selector: '.gen-grid-columns input[type="checkbox"]', action: "click" },
  { selector: '.gen-grid-toolbar input[type="search"]', action: "input" },
  { selector: ".gen-grid-footer select", action: "select" },
  { selector: '.factory-report-header button[aria-label="重新讀取示範資料"]', action: "click" },
];
const INTERACTIVE_CANDIDATES =
  'button, input, select, textarea, a, summary, [role="button"], [role="tab"], [tabindex]';
const ATTR = "data-onechat-action";
const SNAPSHOT_MAX_AGE_MS = 120_000;

export class PageDOMBridge {
  private controller: PageController | null = null;
  private snapshotId: string | null = null;
  private controls: SafeControl[] = [];
  private currentRoot: HTMLElement | null = null;
  private activeTab: string | null = null;
  private expiresAt = 0;
  private sequence = 0;
  private busy = false;

  private clearSnapshot() {
    this.controller?.dispose();
    this.controller = null;
    this.controls = [];
    this.currentRoot = null;
    this.activeTab = null;
    this.snapshotId = null;
    this.expiresAt = 0;
  }

  dispose() {
    this.clearSnapshot();
  }

  private async exclusive<T>(run: () => Promise<T>): Promise<T> {
    if (this.busy) throw new Error("另一個頁面工具正在執行，請重試。");
    this.busy = true;
    try {
      return await run();
    } finally {
      this.busy = false;
    }
  }

  private report(): HTMLElement | null {
    return document.querySelector<HTMLElement>(".factory-report-panel");
  }

  private activeReportTab(report: HTMLElement): string | null {
    return report.querySelector<HTMLElement>(
      '.factory-report-tabs [role="tab"][aria-selected="true"]'
    )?.textContent?.trim() || null;
  }

  async observe(): Promise<PageDOMSnapshot> {
    return this.exclusive(() => this.snapshot());
  }

  private async snapshot(): Promise<PageDOMSnapshot> {
    this.clearSnapshot();
    const report = this.report();
    if (!report) {
      return {
        reportOpen: false,
        source: "PageController DOM",
        isDemo: true,
        snapshotId: null,
        activeTab: null,
        controls: [],
        reportText: "",
        note: "智慧報表尚未開啟。先呼叫 openFactoryReport，再呼叫 getCurrentPageState。",
      };
    }

    const allowed = new Map<HTMLElement, SafePageAction>();
    for (const { selector, action } of TARGETS) {
      for (const node of report.querySelectorAll<HTMLElement>(selector)) {
        if (node.matches(":disabled") || node.getAttribute("aria-disabled") === "true") continue;
        allowed.set(node, action);
      }
    }

    // PageController's interactiveBlacklist applies to individual elements,
    // not descendant subtrees. Supply exact elements outside our allowlist.
    const blacklist = Array.from(
      document.querySelectorAll<HTMLElement>(INTERACTIVE_CANDIDATES)
    ).filter((node) => !allowed.has(node));

    const marked = Array.from(allowed, ([element, action]) => ({
      element,
      previous: element.getAttribute(ATTR),
      action,
    }));

    this.currentRoot = report;
    this.activeTab = this.activeReportTab(report);
    for (const { element, action } of marked) {
      element.setAttribute(ATTR, action);
    }

    try {
      const { PageController } = await import("@page-agent/page-controller");
      const controller = new PageController({
        enableMask: false,
        viewportExpansion: -1,
        keepSemanticTags: false,
        includeAttributes: [ATTR],
        interactiveBlacklist: blacklist,
        highlightOpacity: 0,
        highlightLabelOpacity: 0,
      });
      this.controller = controller;
      const state = await controller.getBrowserState();
      await controller.cleanUpHighlights();

      const controls = parseSafeControls(state.content);
      this.controls = controls;
      this.snapshotId = "factory-dom-" + (++this.sequence) + "-" + Date.now();
      this.expiresAt = Date.now() + SNAPSHOT_MAX_AGE_MS;

      return {
        reportOpen: true,
        source: "PageController DOM",
        isDemo: true,
        snapshotId: this.snapshotId,
        activeTab: this.activeTab,
        controls,
        reportText: (report.innerText ?? "").replace(/\s+/g, " ").trim().slice(0, 3800),
        note:
          "DOM 索引只對本次 snapshotId 有效。只能操作列出的安全元素，" +
          "點擊或輸入後會自動重新觀察。資料為模擬快照，不能用 DOM 取代 MCP 的原始量測資料。",
      };
    } catch (error) {
      this.clearSnapshot();
      throw error;
    } finally {
      for (const { element, previous } of marked) {
        if (previous === null) element.removeAttribute(ATTR);
        else element.setAttribute(ATTR, previous);
      }
    }
  }

  async act(
    action: SafePageAction,
    index: number,
    snapshotId: string,
    value?: string
  ): Promise<{ result: string; state: PageDOMSnapshot }> {
    return this.exclusive(async () => {
      assertSafeAction(
        this.controls,
        this.snapshotId,
        snapshotId,
        this.expiresAt,
        action,
        index,
        Date.now()
      );
      const root = this.report();
      if (!root || root !== this.currentRoot || this.activeReportTab(root) !== this.activeTab) {
        throw new Error("報表已切換，請重新呼叫 getCurrentPageState。");
      }
      if (!this.controller) throw new Error("PageController 尚未初始化。");

      let result: SafeActionResult;
      if (action === "click") {
        result = await this.controller.clickElement(index);
      } else if (action === "input") {
        if (typeof value !== "string" || value.length > 200) {
          throw new Error("搜尋字串必須是 200 字以內的文字。");
        }
        result = await this.controller.inputText(index, value);
      } else {
        if (typeof value !== "string" || value.length > 80) {
          throw new Error("選單選項必須是 80 字以內的文字。");
        }
        result = await this.controller.selectOption(index, value);
      }

      if (!result.success) {
        throw new Error(result.message);
      }
      // Observe again so the model never reuses an index after a React render.
      return { result: result.message, state: await this.snapshot() };
    });
  }
}
