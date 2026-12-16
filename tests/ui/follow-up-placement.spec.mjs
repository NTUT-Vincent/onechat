import { test, expect } from "@playwright/test";

const suggestion = {
  title: "請查看物料風險",
  reason: "設備分析已完成，適合核對 UB-03 的示範物料與維護紀錄。",
  actions: [
    { label: "追查 O-ring 庫存", description: "關聯物料和異常批次",
      prompt: "請用 MCP 查詢 UB-03 的示範 O-ring 庫存。" },
    { label: "查看維修工單", description: "交叉比對維護紀錄",
      prompt: "請用 MCP 查詢 UB-03 的維護計畫。" },
  ],
};

test("suggestion tool called before final text renders AFTER the assistant answer", async ({ page }) => {
  await page.goto("/");
  await page.waitForFunction(() => typeof window.__onechatGuidedTest === "function");
  await page.evaluate((args) => {
    window.__onechatGuidedTest([
      { id: "follow-user-1", role: "user", content: "請分析 UB-03" },
      { id: "follow-tool-1", role: "assistant", content: "",
        toolCalls: [{ id: "follow-call-1", type: "function",
          function: { name: "displayNextActions", arguments: JSON.stringify(args) },
        }] },
      { id: "follow-result-1", role: "tool", toolCallId: "follow-call-1", content: "{}" },
      { id: "follow-final-1", role: "assistant",
        content: "UB-03 的示範分析已完成，優先檢查氣密封裝。" },
    ]);
  }, suggestion);

  const answer = page.getByText("UB-03 的示範分析已完成，優先檢查氣密封裝。");
  const card = page.getByTestId("assistant-follow-up");
  await expect(answer).toBeVisible();
  await expect(card).toBeVisible();
  await expect(card.getByRole("heading", { name: "請查看物料風險" })).toBeVisible();
  await expect(card.getByRole("button", { name: /追查 O-ring 庫存/ })).toBeVisible();

  const answerBox = await answer.boundingBox();
  const cardBox = await card.boundingBox();
  expect(answerBox).toBeTruthy();
  expect(cardBox).toBeTruthy();
  expect(cardBox.y).toBeGreaterThan(answerBox.y + answerBox.height - 3);
  await expect(card).toHaveCount(1);
});

test("earlier assistant turn retains its own action card and new unrelated turn adds none", async ({ page }) => {
  await page.goto("/");
  await page.waitForFunction(() => typeof window.__onechatGuidedTest === "function");
  await page.evaluate((args) => {
    window.__onechatGuidedTest([
      { id: "u1", role: "user", content: "問題一" },
      { id: "a1", role: "assistant", content: "",
        toolCalls: [{ id: "c1", type: "function",
          function: { name: "displayNextActions", arguments: JSON.stringify(args) } }] },
      { id: "a2", role: "assistant", content: "第一輪回答結束。" },
      { id: "u2", role: "user", content: "問題二" },
      { id: "a3", role: "assistant", content: "第二輪只需要文字回答。" },
    ]);
  }, suggestion);
  await expect(page.getByText("第一輪回答結束。")).toBeVisible();
  await expect(page.getByText("第二輪只需要文字回答。")).toBeVisible();
  const card = page.getByTestId("assistant-follow-up");
  await expect(card).toHaveCount(1);
  const text1 = await page.getByText("第一輪回答結束。").boundingBox();
  const text2 = await page.getByText("第二輪只需要文字回答。").boundingBox();
  const cardBox = await card.boundingBox();
  expect(cardBox.y).toBeGreaterThan(text1.y);
  expect(cardBox.y).toBeLessThan(text2.y);
});


test("model-written duplicate next-step list is suppressed, leaving one clickable footer", async ({ page }) => {
  await page.goto("/");
  await page.waitForFunction(() => typeof window.__onechatGuidedTest === "function");

  await page.evaluate((args) => {
    window.__onechatGuidedTest([
      { id: "u-dedupe", role: "user", content: "分析 UB-03" },
      { id: "a-early", role: "assistant", content:
        "模擬結果顯示振動偏高，仍需進一步查證。\n\n" +
        "### 建議下一個動作\n- 追查 O-ring 庫存\n- 查看維修工單",
      },
      { id: "a-tool-1", role: "assistant", content: "", toolCalls: [
        { id: "suggest-1", type: "function",
          function: { name: "displayNextActions", arguments: JSON.stringify(args) } },
        { id: "suggest-2", type: "function",
          function: { name: "displayNextActions", arguments: JSON.stringify(args) } },
      ] },
      { id: "a-final", role: "assistant", content: "目前無法證實根因。" },
    ]);
  }, suggestion);

  await expect(page.getByText("模擬結果顯示振動偏高，仍需進一步查證。")).toBeVisible();
  await expect(page.getByText("目前無法證實根因。")).toBeVisible();
  await expect(page.getByTestId("assistant-follow-up")).toHaveCount(1);
  await expect(page.getByRole("heading", { name: "請查看物料風險" })).toHaveCount(1);
  await expect(page.getByRole("button", { name: /追查 O-ring 庫存/ })).toHaveCount(1);
  await expect(page.getByText("建議下一個動作")).toHaveCount(0);

  const card = await page.getByTestId("assistant-follow-up").boundingBox();
  const answer = await page.getByText("目前無法證實根因。").boundingBox();
  expect(card.y).toBeGreaterThan(answer.y);
});
