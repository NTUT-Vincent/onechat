import { test, expect } from "@playwright/test";

// Uses a test-only bridge exposed in the CI build, NOT a second LLM or Agent.
// Production Vercel builds omit NEXT_PUBLIC_ONECHAT_P1_TEST_HOOK.
test("PageController operates the real factory report through safe DOM indexes", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: /開啟智慧報表/ }).click();
  const report = page.getByRole("complementary", { name: "智慧製造報表" });
  await expect(report.getByRole("tab", { name: "生產效能" })).toHaveAttribute("aria-selected", "true");

  await page.waitForFunction(() => !!window.__onechatP1Bridge);
  const first = await page.evaluate(() => window.__onechatP1Bridge.observe());

  expect(first.reportOpen).toBe(true);
  expect(first.snapshotId).toMatch(/^factory-dom-/);
  expect(first.isDemo).toBe(true);
  expect(first.source).toBe("PageController DOM");
  expect(first.reportText).toContain("神奇寶貝球製造工廠");
  expect(first.controls.length).toBeGreaterThan(2);
  expect(first.controls.every((item) => item.index >= 0)).toBe(true);
  expect(first.controls.every((item) => !/New chat|Code editor|匯出對話/.test(item.description))).toBe(true);

  const quality = first.controls.find((item) =>
    item.action === "click" && item.description.includes("品質分析")
  );
  expect(quality, "Quality tab is indexed by the real PageController").toBeDefined();

  const switched = await page.evaluate(
    ({ index, snapshotId }) => window.__onechatP1Bridge.act("click", index, snapshotId),
    { index: quality.index, snapshotId: first.snapshotId }
  );
  expect(switched.state.activeTab).toBe("品質分析");
  await expect(report.getByRole("tab", { name: "品質分析" }))
    .toHaveAttribute("aria-selected", "true");

  const stale = await page.evaluate(async ({ index, snapshotId }) => {
    try {
      await window.__onechatP1Bridge.act("click", index, snapshotId);
      return "unexpected success";
    } catch (error) {
      return String(error);
    }
  }, { index: quality.index, snapshotId: first.snapshotId });
  expect(stale).toContain("過期");

  const orders = switched.state.controls.find((item) =>
    item.action === "click" && item.description.includes("工單進度")
  );
  expect(orders).toBeDefined();

  const orderState = await page.evaluate(
    ({ index, snapshotId }) => window.__onechatP1Bridge.act("click", index, snapshotId),
    { index: orders.index, snapshotId: switched.state.snapshotId }
  );
  await expect(report.getByRole("tab", { name: "工單進度" }))
    .toHaveAttribute("aria-selected", "true");

  const search = orderState.state.controls.find((item) =>
    item.action === "input" && item.description.includes("搜尋全部欄位")
  );
  expect(search, "Grid search should be indexed as safe input").toBeDefined();
  await page.evaluate(({ index, snapshotId }) =>
    window.__onechatP1Bridge.act("input", index, snapshotId, "WO-2026-803"),
    { index: search.index, snapshotId: orderState.state.snapshotId }
  );

  const grid = report.locator(".gen-grid-card");
  await expect(grid.getByRole("cell", { name: "WO-2026-803" })).toBeVisible();
  await expect(grid.getByRole("cell", { name: "WO-2026-801" })).toHaveCount(0);
});

test("PageController reports a closed panel rather than fabricating controls", async ({ page }) => {
  await page.goto("/");
  await page.waitForFunction(() => !!window.__onechatP1Bridge);
  const state = await page.evaluate(() => window.__onechatP1Bridge.observe());
  expect(state.reportOpen).toBe(false);
  expect(state.controls).toEqual([]);
  expect(state.snapshotId).toBe(null);
  expect(state.note).toContain("openFactoryReport");
});
