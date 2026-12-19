# PokéFactory AI · 智慧製造示範系統

以 **神奇寶貝球製造工廠（虛構）** 為情境的 AI 智慧製造與智慧報表展示專案。基於 Next.js 16、React 19、CopilotKit 2、MCP Streamable HTTP、ECharts 與 TanStack Table。

> **非官方粉絲概念展示。所有工廠、設備、產量、警報、工單、品質、批次數據都是合成的靜態示範資料。** 沒有連接任何真實製造系統、機台或 Pokémon 服務。

## 功能

- **智慧製造首頁**：產量、OEE、FPY、警報 KPI，明確標記 DEMO。
- **智慧報表**：近七班產量趨勢、產線 OEE、設備狀態、品質 Pareto、模擬工單，支援 ECharts / TanStack Table 互動操作。
- **AI 分析**：CopilotKit 前景 AG-UI 串流對話，透過 MCP 工具取得模擬資料後生成圖表、表格與分析。
- **既有工作區**：Monaco Code Editor、Notes、互動式 Generative UI。

## 開發

```bash
npm install
cp .env.example .env.local
# 設定 GOOGLE_API_KEY（或你使用的 LLM provider key）
npm run dev
```

開啟 http://localhost:3000。Demo API: http://localhost:3000/api/factory。

## 真正的唯讀 MCP Demo Endpoint

- **Streamable HTTP**: `POST /api/mcp` 
- Built-in Agent 透過 `mcpServers: [{ type: "http", url: ... }]` 使用 MCP 工具。
- Server 使用 `@modelcontextprotocol/server` 2.x。並提供舊版 2025-era stateless Streamable HTTP 相容性。
- 在 Vercel 預設連向部署網域的 `/api/mcp`；本地預設 `http://localhost:3000/api/mcp`。
- 如需自訂遠端 MCP：設定 `MOCK_FACTORY_MCP_URL=https://your-host/api/mcp`。
- **公開端點，只允許唯讀；不具有任何設備操作能力。** 正式接 MES 時請另外加上驗證與授權。

MCP Tools:

| Tool | 功能 |
| --- | --- |
| `factory_get_overview` | 整廠 OEE、FPY、產量、告警數 |
| `factory_get_line_detail` | 指定產線設備／批次／感測數據 |
| `factory_get_throughput_trend` | 7 日或班別小時產量趨勢 |
| `factory_get_quality_report` | 品質、良率、不良 Pareto |
| `factory_list_alarms` | 設備異常、嚴重度、排查建議 |
| `factory_list_orders` | 工單完成率與交期風險 |
| `factory_trace_batch` | 虛構批次／物料／QA 追溯 |

## 範例問題

- 「今天示範產線的 OEE 和一次良率是多少？請畫成互動圖表。」
- 「查 UB-03 的氣密異常，列出可能原因與檢查順序。」
- 「用智慧報表比較四條產線的產量與 OEE。」
- 「追溯示範批次 LOT-UB-1203 的狀態與物料批次。」
- 「將模擬工廠週報寫進 Notes，記得標註所有數據為示範。」

## 技術說明

資料唯一來源為 `lib/factory-data.ts`。`GET /api/factory` 提供 Dashboard JSON，`POST /api/mcp` 提供給 AI 使用的真實 MCP 協定介面；兩者共用同一份模擬資料，不會出現前後端不一致。現有 CopilotKit `displayMetric / displayBarChart / displayLineChart / displayDataTable` 等工具保留，可直接渲染 MCP 工具回傳的數據。

這個示範沒有背景 Agent、排程工作、設備控制或真實 API 存取。MCP 工具只做讀取。

## P0 自動化測試與失敗復原

執行環境：Node.js 22。此專案使用測試資料，不需真實設備或 MES。

```bash
npm install
npm run test:unit      # synthetic data invariants
npm run build          # Next.js + TypeScript
npm run start &        # production server at http://localhost:3000
npm run test:mcp       # MCP handshake + all seven read-only tools
npx playwright install chromium
npm run test:ui        # real browser: homepage, tabs, chart and grid
```

CI: GitHub Actions 的 `.github/workflows/p0-quality.yml` 會在 push / PR 執行以上測試，失敗時附上 Playwright 報告與 Next.js 日誌。

報表 API `GET /api/factory` 具有 10 秒逾時、合成資料欄位驗證與可見的重試按鈕。因為是固定快照，重新讀取不代表取得新的現場數據。

**驗證邊界**：CI 的 MCP 工具測試使用正式的 MCP Client Protocol 驗證傳輸、工具列舉、參數與資料一致性；UI 測試使用 Chromium 驗證圖表與資料表互動。由於 CI 沒有 LLM provider 憑證，CI 不會真正呼叫 LLM，也不保證 Agent 在每次對話都會使用指定工具。需在有 API Key 的部署環境額外執行 Agent 端到端測試。

## P1：PageController 與現有 CopilotKit Agent 整合（方案 B）

方案 B **不建立第二個 LLM Agent**。`@page-agent/page-controller@1.12.4` 僅擷取、標記 DOM 並執行安全的 UI 操作，仍由現有 CopilotKit Agent 推理和呼叫工具。

CopilotKit Frontend Tools：
- `openFactoryReport`：打開智慧報表
- `getCurrentPageState`：回傳最新 DOM 快照、允許的控制項索引、`snapshotId`，以及部分報表可見文字
- `clickPageElement`：安全的頁籤、圖表切換、表格排序／分頁／欄位開關
- `inputPageText`：僅限智慧報表搜尋框
- `selectPageOption`：僅限表格分頁大小

**安全邊界**：只允許操作 `.factory-report-panel` 中指定種類的控制項。不能點新對話、導覽連結、Chat 輸入框、匯出按鈕、Notes 或 Monaco。每次快照的索引必須和 `snapshot_id` 一起使用，逾時、切換頁籤或重用舊索引都會拒絕。沒有任意 JavaScript 執行 API，也沒有控制真實製造設備的權限。

**手動驗證 Prompt**：
> 「請先開啟智慧製造報表，再使用 getCurrentPageState 讀取目前畫面，切換到工單進度，搜尋 WO-2026-803，並告訴我目前顯示了哪些工單。每個操作都要使用剛取得的 snapshot_id 與索引。」

**測試**：`npm run test:unit` 驗證索引安全策略；GitHub Actions 在 CI 專用 Build 中使用 Playwright 真正操作 PageController 進行頁籤切換和表格搜尋。CI 專用的 `NEXT_PUBLIC_ONECHAT_P1_TEST_HOOK` 不會設在 Vercel Production，正式網站沒有額外測試入口。

**仍需額外驗證**：有 LLM API Key 的端到端測試才能驗證模型是否正確自主選擇這些 Frontend Tools。UI 截圖、SVG 圖表數值、React 深層 State 無法單靠 PageController 獲得。


## 引導式智慧製造 Demo（2026-12）

### 新增資料與 MCP
所有數據均為 **2026-12-13 固定虛構快照**；非即時量測，也不與真實 MES、設備、庫存或 Pokémon 服務連接。

新增 5 個唯讀工具（原 7 個，現共 **12 個**）：

| MCP 工具 | 說明 |
| --- | --- |
| `factory_get_equipment_history` | 四條產線各 8 筆小時感測資料，UB-03 另有氣密壓力 |
| `factory_get_maintenance_records` | 5 筆維護工單及關聯告警 |
| `factory_get_material_inventory` | 8 筆物料批次／再訂點／補貨提前期 |
| `factory_get_inspection_records` | 4 筆連結製造批次的 QA 抽驗 |
| `factory_get_shift_handover` | 5 筆與告警、庫存、維護互相連結的班別交接 |

新增資料集中定義於 `lib/factory-operations.ts`。`GET /api/factory` 的 `operations` 欄位提供 Dashboard 所需的示範摘要；右側智慧報表新增「設備健康」、「物料庫存」並在「品質分析」增加 QA 抽驗。

### 引導式 Copilot
- 首頁「不知道從哪開始？」提供三個探索按鈕與自訂分析表單。**按下按鈕或送出表單後**，才由既有 CopilotKit Agent 執行。
- Agent 可使用 `displayNextActions` 建立 2–3 個有上下文的可點擊後續操作；`displayNextActionForm` 建立簡短條件表單。兩者都是新一輪使用者確認後才執行，**不是背景 Agent**。
- 建議按鈕以 CopilotKit v2 `agent.addMessage(...)` + `copilotkit.runAgent({ agent })` 送出新的對話訊息，沿用既有 MCP、Generative UI 和 PageController 前端工具。
- 預設 Prompt 在「目前畫面／這張圖／幫我切換頁籤」等情境，優先使用 `getCurrentPageState` 探索頁面；數據型答案仍需 MCP 作為可信示範數據來源。
- 所有按鈕、表單都只能提出或執行受限制的 AI 分析／UI 操作，沒有真實設備控制與工單寫入權限。

### 驗收
`npm run test:unit` 驗證資料一致性、跨領域參照及表單輸入；`npm run test:mcp` 驗證全部 12 個 Tool；`npm run test:ui` 驗證新增報表和首頁導覽。GitHub Actions 仍會在 push / PR 自動驗證。

**模型自主呼叫 `displayNextActions`、`displayNextActionForm` 或 PageController 的成功率需在有 LLM API Key 的環境另外進行 Agent 端到端測試**；CI 不包含實際模型回覆。


## 建議下一步的訊息位置

`displayNextActions` / `displayNextActionForm` 即使由 Agent 在回答正文之前呼叫，也**固定渲染在該輪助手最後一段文字之後**。透過 `messageView.assistantMessage` slot 的 `AssistantMessageWithFollowUps`，保留 CopilotKit 原生 Markdown、圖表及工具呈現；只有下一步工具的原始內嵌渲染改成隱藏，再依據每輪的 `toolCalls` 顯示一個最新的後續建議。

為避免在串流過程先出現建議卡片，僅當目前這輪 Agent 執行結束時才顯示。歷史輪次的建議仍維持各自位置。`tests/follow-up-placement.test.mjs` 驗證多段訊息／不同輪次的排序；`tests/ui/follow-up-placement.spec.mjs` 透過 CI 專用工具注入模擬工具呼叫，檢查真實聊天畫面的建議卡片位於正文下方。

## 防止「建議下一步」重複顯示

CopilotKit 的同一輪 Agent 回答可能先呼叫 `displayNextActions`，再輸出包含相同建議的 Markdown。
目前以完整的 Agent message history 決定同一輪最後一則 assistant message 作為**唯一**互動建議卡片的位置；
若回答中有包含全部同名選項的重複「建議下一步」文字清單，只隱藏該段文字，保留分析正文及可點擊元件。
Prompt 也明確禁止同時用文字重述及多次呼叫相同建議工具。

單元測試含同一輪重複 Tool Call、跨 assistant fragment 和文字去重；
Playwright 驗證畫面上只出現一組按鈕且仍在回答下方。OneChat 和 onechat-poc 的
Vercel 專案目前都連到同一個 `NTUT-Vincent/onechat` repository 的 `main`。

## AI 智慧報表 SQL POC
左側導覽 `/analytics` 使用單一 Next.js BuiltInAgent；參數驅動虛構 SQL，自動 Table，再生成 ECharts/KPI。無 Python 或額外服務，沿用既有模型設定。詳見 [執行與驗收](docs/sql-analytics-poc.md)。
