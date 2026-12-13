import { test, expect } from "@playwright/test";

test("factory landing page loads synthetic KPIs and opens full report", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { name: "神奇寶貝球智慧製造中心" })).toBeVisible();
  await expect(page.getByText("SIMULATED FACTORY · DEMO")).toBeVisible();
  await expect(page.getByText("虛構數據 · 非即時 MES ／ 設備資料")).toBeVisible();
  await expect(page.getByText("班別產量")).toBeVisible();

  await page.getByRole("button", { name: /開啟智慧報表/ }).click();
  const report = page.getByRole("complementary", { name: "智慧製造報表" });
  await expect(report).toBeVisible();
  await expect(report.getByRole("heading", { name: "神奇寶貝球製造工廠" })).toBeVisible();
  await expect(report.getByText("DEMO / 非真實資料")).toBeVisible();

  const graph = report.locator(".gen-chart-card").filter({
    has: page.getByRole("heading", { name: "各產線 OEE 比較" }),
  });
  await expect(graph.locator(".gen-echart svg")).toBeVisible();
  await graph.getByRole("button", { name: "折線" }).click();
  await expect(graph.getByRole("button", { name: "折線" })).toHaveAttribute("aria-pressed", "true");

  await report.getByRole("button", { name: "關閉智慧報表" }).click();
  await expect(report).not.toBeVisible();
});

test("quality and work-order report tabs render and grid can filter data", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: /開啟智慧報表/ }).click();
  const report = page.getByRole("complementary", { name: "智慧製造報表" });
  await expect(report.getByRole("tab", { name: "生產效能" })).toHaveAttribute("aria-selected", "true");
  await report.getByRole("tab", { name: "品質分析" }).click();
  await expect(report.getByText(/SEAL|氣密/).first()).toBeVisible();
  await expect(report.getByRole("heading", { name: "不良原因 Pareto（示範）" })).toBeVisible();
  await report.getByRole("tab", { name: "工單進度" }).click();

  const grid = report.locator(".gen-grid-card");
  await expect(grid.getByRole("heading", { name: "生產工單" })).toBeVisible();
  const search = grid.getByRole("searchbox", { name: "搜尋資料表格" });
  await search.fill("WO-2026-803");
  await expect(grid.getByRole("cell", { name: "WO-2026-803" })).toBeVisible();
  await expect(grid.getByRole("cell", { name: "WO-2026-801" })).toHaveCount(0);
  await expect(grid.getByRole("button", { name: "匯出 CSV" })).toBeEnabled();
});
