"use client";

import Link from "next/link";
import { FactoryHighlights, FactoryReportPanel } from "../components/factory-report";
import { GuidedWelcomeActions, GuidedAgentTools, AssistantMessageWithFollowUps } from "../components/guided-actions";
import {
  CopilotKitProvider,
  CopilotChat,
  useAgent,
  useConfigureSuggestions,
} from "@copilotkit/react-core/v2";

import {
  Activity,
  BarChart3,
  Code2,
  SquarePen,
  PanelLeft,
  PanelRight,
  Sun,
  Moon,
  Download,
  X,
  FileText,
  MessageSquare,
} from "lucide-react";

import {
  useState,
  useEffect,
  useCallback,
  createContext,
  useContext,
  type ReactNode,
} from "react";

import { AgentTools } from "../components/agent-tools";
import { PageAgentTools } from "../components/page-agent-tools";
import { CodeWorkspace, type CodeFile } from "../components/code-workspace";
import { GenerativeUITools } from "../components/generative-ui-tools";
import {
  AdaptiveTools,
  type InteractionMode,
} from "../components/adaptive-tools";

type Theme = "light" | "dark";

const FactoryReportActions = createContext<(() => void) | null>(null);

function Welcome({
  input,
  suggestionView,
}: {
  input: ReactNode;
  suggestionView: ReactNode;
}) {
  const openReport = useContext(FactoryReportActions);
  return (
    <div className="welcome factory-welcome">
      <div className="factory-hero-mark">
        <span className="factory-ball factory-ball--hero" aria-hidden="true" />
        <span className="factory-overline">POKÉFACTORY / SMART MANUFACTURING · DEMO</span>
      </div>
      <h1>神奇寶貝球智慧製造中心</h1>
      <p className="factory-welcome-subtitle">一座虛構的精靈球工廠，從設備監控到良率分析，讓 AI 讀懂每一條產線。</p>
      <FactoryHighlights onOpenReport={() => openReport?.()} />
      <div className="welcome-input">{input}</div>
      <div className="welcome-suggestions">{suggestionView}</div>
      <GuidedWelcomeActions />
    </div>
  );
}

function Disclaimer() {
  return <div className="disclaimer">PokéFactory 為非官方虛構工廠 Demo · 所有製程數據均為模擬，AI 分析僅供展示。</div>;
}

export default function Home() {
  const [theme, setTheme] = useState<Theme>("dark");
  const [session, setSession] = useState(0);

  useEffect(() => {
    try {
      const saved = localStorage.getItem("onechat-theme");

      if (saved === "light" || saved === "dark") {
        setTheme(saved);
      } else if (
        window.matchMedia("(prefers-color-scheme: light)").matches
      ) {
        setTheme("light");
      }
    } catch {
      // Continue with the default theme.
    }
  }, []);

  const changeTheme = useCallback((value: Theme) => {
    setTheme(value);
    try {
      localStorage.setItem("onechat-theme", value);
    } catch {
      // Theme still works without localStorage.
    }
  }, []);

  return (
    <div className={`onechat ${theme}`}>
      <CopilotKitProvider
        key={session}
        runtimeUrl="/api/copilotkit"
        enableInspector={false}
      >
        <Workspace
          theme={theme}
          setTheme={changeTheme}
          newChat={() => setSession((n) => n + 1)}
        />
      </CopilotKitProvider>
    </div>
  );
}

function Workspace({
  theme,
  setTheme,
  newChat,
}: {
  theme: Theme;
  setTheme: (theme: Theme) => void;
  newChat: () => void;
}) {
  const [mode, setMode] =
    useState<InteractionMode>("auto");
  const [sidebar, setSidebar] = useState(false);

  useEffect(() => {
    const narrow = window.matchMedia("(max-width: 768px)");
    const syncSidebar = () => setSidebar(!narrow.matches);
    syncSidebar();
    narrow.addEventListener("change", syncSidebar);
    return () => narrow.removeEventListener("change", syncSidebar);
  }, []);
  const [notesOpen, setNotesOpen] = useState(false);
  const [reportOpen, setReportOpen] = useState(false);
  const [editorOpen, setEditorOpen] = useState(false);
  const [codeFile, setCodeFile] = useState<CodeFile | null>(null);
  const openCodeEditor = useCallback(() => {
    setNotesOpen(false);
    setReportOpen(false);
    setEditorOpen(true);
  }, []);
  const openFactoryReport = useCallback(() => {
    setNotesOpen(false);
    setEditorOpen(false);
    setSidebar(false);
    setReportOpen(true);
  }, []);
  const toggleNotes = () => {
    setEditorOpen(false);
    setReportOpen(false);
    setNotesOpen((value) => !value);
  };
  const [notes, setNotes] = useState("");
  const [error, setError] = useState("");

  const { agent, isReady } = useAgent({
    agentId: "default",
  });

  useConfigureSuggestions({
    available: "before-first-message",
    suggestions: [
      {
        title: "AI 製造導覽",
        message: "我是第一次使用智慧製造系統。請使用 factory_get_overview 與 factory_list_alarms 查詢模擬工廠的 OEE、一次良率與設備風險；必要時用 openFactoryReport 和 getCurrentPageState 讀取目前畫面。呈現有依據的戰情摘要，最後用 displayNextActions 提供 2 至 3 個可點擊的下一步。",
      },
      {
        title: "異常診斷",
        message: "請使用 factory_get_quality_report、factory_get_inspection_records、factory_get_equipment_history 與 factory_list_alarms 探索 UB-03 的模擬品質問題，整理氣密不良和設備振動的關聯線索。給出可驗證的檢查順序、互動圖表與可點擊的後續選項。",
      },
      {
        title: "設備歷程",
        message: "請使用 factory_get_equipment_history 查詢 UB-03 連續 8 小時的溫度、振動和封裝壓力示範歷程；使用 displayLineChart 畫出振動趨勢，與 factory_get_maintenance_records 的維護紀錄做關聯，但不要將相關性當成已證實的根因。提供下一步操作。",
      },
      {
        title: "物料與交期",
        message: "請先用 openFactoryReport、getCurrentPageState 讀取畫面並切到「工單進度」，再用 factory_list_orders 與 factory_get_material_inventory 比較模擬工單的交期和低庫存風險。用互動表格整理證據，提供可點擊的下一步。",
      },
    ],
  });

  function startNewChat() {
    if (agent.isRunning) return;

    if (
      (agent.messages.length > 0 || notes.trim()) &&
      !window.confirm("Start a new chat? Unsaved content will be cleared.")
    ) {
      return;
    }

    newChat();
  }

  function exportChat() {
    const content = JSON.stringify(
      {
        messages: agent.messages,
        notes,
        exportedAt: new Date().toISOString(),
      },
      null,
      2
    );

    const url = URL.createObjectURL(
      new Blob([content], { type: "application/json" })
    );

    const link = document.createElement("a");
    link.href = url;
    link.download = "onechat-conversation.json";
    document.body.appendChild(link);
    link.click();
    link.remove();

    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  return (
    <main className="workspace">
      <GenerativeUITools />
      <GuidedAgentTools />
      <AdaptiveTools mode={mode} />
      <PageAgentTools reportOpen={reportOpen} onOpenReport={openFactoryReport} />
      <AgentTools
        theme={theme}
        setTheme={setTheme}
        notes={notes}
        setNotes={setNotes}
        openNotes={() => { setEditorOpen(false); setReportOpen(false); setNotesOpen(true); }}
      />

      {sidebar && (
        <>
          <button
            className="sidebar-backdrop"
            onClick={() => setSidebar(false)}
            aria-label="Close sidebar"
          />

          <aside className="sidebar">
            <div className="brand">
              <span className="factory-ball factory-ball--small" aria-hidden="true" />
              <span className="factory-brand-text"><strong>POKÉFACTORY</strong><small>智慧製造 · DEMO</small></span>

              <button
                className="icon-button"
                onClick={() => setSidebar(false)}
                aria-label="Close sidebar"
              >
                <PanelLeft size={18} />
              </button>
            </div>

            <button
              className="new-chat"
              onClick={startNewChat}
              disabled={!isReady || agent.isRunning}
            >
              <SquarePen size={17} />
              New chat
            </button>

            <div className="nav-section">
              <div className="nav-label">FACTORY OPERATIONS</div>

              <button className={"nav-item" + (!reportOpen ? " active" : "")}
                onClick={() => { setReportOpen(false); setSidebar(false); }}>
                <MessageSquare size={17} />
                AI 製造助理
              </button>
              <button className={"nav-item" + (reportOpen ? " active" : "")}
                onClick={openFactoryReport}>
                <BarChart3 size={17} />
                智慧製造報表
              </button>

              <Link className="nav-item" href="/analytics"><BarChart3 size={17} /> AI 智慧報表 POC</Link>

              <button
                className="nav-item"
                onClick={toggleNotes}
              >
                <FileText size={17} />
                分析筆記
              </button>

              <button
                className="nav-item"
                onClick={() => {
                  if (!codeFile) setCodeFile({ title: "example.ts", language: "typescript", content: "" });
                  openCodeEditor();
                }}
              >
                <Code2 size={17} />
                程式編輯器
              </button>

              <button
                className="nav-item"
                onClick={exportChat}
                disabled={!isReady || agent.isRunning}
              >
                <Download size={17} />
                匯出對話紀錄
              </button>
            </div>

            <div className="sidebar-footer">
              <button
                className="nav-item"
                onClick={() =>
                  setTheme(theme === "dark" ? "light" : "dark")
                }
              >
                {theme === "dark" ? (
                  <Sun size={17} />
                ) : (
                  <Moon size={17} />
                )}
                {theme === "dark" ? "淺色模式" : "深色模式"}
              </button>
            </div>
          </aside>
        </>
      )}

      <section className="main-panel">
        <header className="topbar">
          <div className="topbar-left">
            {!sidebar && (
              <button
                className="icon-button"
                onClick={() => setSidebar(true)}
                aria-label="Open sidebar"
              >
                <PanelLeft size={20} />
              </button>
            )}

            {!sidebar && <span className="model-name">POKÉFACTORY AI</span>}

            <select
              className="interaction-mode"
              aria-label="Interaction mode"
              disabled={agent.isRunning}
              value={mode}
              onChange={(event) =>
                setMode(event.target.value as InteractionMode)
              }
            >
              <option value="auto">Auto</option>
              <option value="quick">Quick</option>
              <option value="deep">Deep</option>
              <option value="collaborative">Collaborative</option>
            </select>
          </div>

          <div className="topbar-right">
            <span className="factory-topbar-demo">SIMULATION</span>
            <span className="runtime-status" role="status">
              <Activity size={16} />
              {!isReady
                ? "Connecting"
                : agent.isRunning
                  ? "分析中"
                  : "AI 就緒"}
            </span>

            <button
              className="icon-button"
              aria-label="開啟智慧製造報表"
              title="智慧製造報表"
              onClick={openFactoryReport}
            >
              <BarChart3 size={20} />
            </button>

            <button
              className="icon-button"
              aria-label="Open code editor"
              title="Code editor"
              onClick={() => {
                if (!codeFile) setCodeFile({ title: "example.ts", language: "typescript", content: "" });
                openCodeEditor();
              }}
            >
              <Code2 size={20} />
            </button>

            <button
              className="icon-button"
              aria-label="Toggle notes"
              aria-pressed={notesOpen}
              onClick={toggleNotes}
            >
              <PanelRight size={20} />
            </button>
          </div>
        </header>

        {error && (
          <div className="error-banner" role="alert">
            <span>{error}</span>
            <button
              className="icon-button"
              aria-label="Dismiss error"
              onClick={() => setError("")}
            >
              <X size={16} />
            </button>
          </div>
        )}

        <div className="chat-shell">
          <FactoryReportActions.Provider value={openFactoryReport}>
          <CopilotChat
            agentId="default"
            className="chat-instance"
            labels={{
              chatInputPlaceholder: "詢問產量、OEE、良率、設備警報或批次追溯...",
            }}
            welcomeScreen={Welcome}
            autoScroll="pin-to-bottom"
            attachments={{
              enabled: true,
              accept: "image/*,application/pdf",
              maxSize: 2 * 1024 * 1024,
            }}
            input={{
              disclaimer: Disclaimer,
            }}
            messageView={{
              toolCallDisplay: "turn",
              assistantMessage: AssistantMessageWithFollowUps,
            }}
            onError={() =>
              setError(
                "The request failed. Please check the connection or try again."
              )
            }
          />
          </FactoryReportActions.Provider>
        </div>
      </section>

      {reportOpen && <FactoryReportPanel onClose={() => setReportOpen(false)} />}

      <CodeWorkspace
        file={codeFile}
        setFile={setCodeFile}
        open={editorOpen}
        setOpen={setEditorOpen}
        theme={theme}
        onOpen={openCodeEditor}
      />

      {notesOpen && (
        <aside className="notes-panel">
          <header>
            <strong>製造分析筆記</strong>

            <button
              className="icon-button"
              onClick={() => setNotesOpen(false)}
              aria-label="Close notes"
            >
              <X size={18} />
            </button>
          </header>

          <textarea
            aria-label="Workspace notes"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="記錄工廠觀察、品質假設與改善計畫..."
          />

          <div className="notes-footer">
            AI 可參考目前筆記 · 示範資料
          </div>
        </aside>
      )}
    </main>
  );
}
