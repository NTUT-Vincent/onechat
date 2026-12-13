import { test, expect } from "@playwright/test";

test("guided onboarding offers actions and a user-triggered analysis form", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { name: "神奇寶貝球智慧製造中心" })).toBeVisible();
  await expect(page.getByText("不知道從哪開始？試試這些操作")).toBeVisible();
  await expect(page.getByRole("button", { name: /診斷異常產線/ })).toBeVisible();
  await expect(page.getByRole("button", { name: /操作智慧報表/ })).toBeVisible();
  await expect(page.getByRole("button", { name: /跨資料關聯/ })).toBeVisible();

  await page.getByRole("button", { name: /自訂分析表單/ }).click();
  const form = page.getByRole("form", { name: "設定我的製造分析" });
  await expect(form).toBeVisible();
  await expect(form.getByLabel("分析範圍")).toHaveValue("UB-03");
  await expect(form.getByLabel("想了解的問題")).toHaveValue("設備異常與保養");
  await expect(form.getByLabel("呈現方式")).toHaveValue("互動圖表與表格");
  await form.getByLabel("分析範圍").selectOption("MB-04");
  await expect(form.getByLabel("分析範圍")).toHaveValue("MB-04");
  await expect(form.getByRole("button", { name: /開始分析/ })).toBeEnabled();
  // Rendering / selecting is purely local. Submitting requires a user click.
  await page.getByRole("button", { name: "收合表單" }).click();
  await expect(form).not.toBeVisible();
});

test("new equipment and materials report tabs render linked demo data", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: /開啟智慧報表/ }).click();
  const report = page.getByRole("complementary", { name: "智慧製造報表" });

  await report.getByRole("tab", { name: "設備健康" }).click();
  await expect(report.getByRole("tab", { name: "設備健康" })).toHaveAttribute("aria-selected", "true");
  await expect(report.getByRole("heading", { name: "設備振動比較（mm/s，模擬）" })).toBeVisible();
  await expect(report.getByRole("heading", { name: "設備維護工單" })).toBeVisible();
  await expect(report.getByRole("cell", { name: "MT-401" })).toBeVisible();
  await expect(report.getByText(/LOT-UB-1203 氣密抽驗待複判/)).toBeVisible();

  await report.getByRole("tab", { name: "物料庫存" }).click();
  await expect(report.getByRole("tab", { name: "物料庫存" })).toHaveAttribute("aria-selected", "true");
  await expect(report.getByRole("heading", { name: "材料庫存與補料風險" })).toBeVisible();
  await expect(report.getByRole("cell", { name: "MAT-SEAL-310" })).toBeVisible();
  await expect(report.getByText(/氣密 O-ring · MAT-SEAL-310/)).toBeVisible();

  await report.getByRole("tab", { name: "品質分析" }).click();
  await expect(report.getByRole("heading", { name: "批次 QA 抽驗" })).toBeVisible();
  await expect(report.getByRole("cell", { name: "QA-503" })).toBeVisible();
});
