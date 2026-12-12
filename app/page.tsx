"use client";

import { Signal } from "../components/signal";
import {
  CopilotKitProvider,
  CopilotChat,
  useAgent,
  useConfigureSuggestions,
} from "@copilotkit/react-core/v2";

import {
  Activity,
  Asterisk,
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
  type ReactNode,
} from "react";

import { AgentTools } from "../components/agent-tools";
import { CodeWorkspace, type CodeFile } from "../components/code-workspace";
import { GenerativeUITools } from "../components/generative-ui-tools";
import {
  AdaptiveTools,
  type InteractionMode,
} from "../components/adaptive-tools";

type Theme = "light" | "dark";

function Welcome({
  input,
  suggestionView,
}: {
  input: ReactNode;
  suggestionView: ReactNode;
}) {
  return (
    <div className="welcome">
      <Signal />
      <h1>What can we solve today?</h1>

      <div className="welcome-input">{input}</div>
      <div className="welcome-suggestions">
        {suggestionView}
      </div>
    </div>
  );
}

function Disclaimer() {
  return (
    <div className="disclaimer">
      AI can make mistakes. Verify important information.
    </div>
  );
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
  const [editorOpen, setEditorOpen] = useState(false);
  const [codeFile, setCodeFile] = useState<CodeFile | null>(null);
  const openCodeEditor = useCallback(() => {
    setNotesOpen(false);
    setEditorOpen(true);
  }, []);
  const toggleNotes = () => {
    setEditorOpen(false);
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
        title: "Write",
        message: `
          幫我撰寫一封專業的專案進度更新電子郵件。

          請完成以下操作：
          1. 產生完整的電子郵件草稿。
          2. 呼叫 updateNotes 工具。
          3. 將完整草稿寫入 Notes。
          4. 開啟 Notes 面板，讓我可以直接編輯。

          聊天區只需簡短說明結果。
          不要只把草稿輸出在聊天訊息中。
        `,
      },
      {
        title: "Code",
        message: `
          幫我使用 React + TypeScript
          建立一個可以互動的 Todo List Component。

          請完成以下操作：
          1. 產生完整且可以使用的程式碼。
          2. 呼叫 openCodeEditor 工具。
          3. title 設定為 TodoList.tsx。
          4. language 設定為 typescript。
          5. content 放入完整程式碼。
          6. 開啟 Monaco Editor 顯示結果。

          聊天區只需簡短介紹功能。
          不要只把程式碼輸出在聊天訊息中。
        `,
      },
      {
        title: "Analyze",
        message:
          "Show me an example KPI dashboard using sample data.",
      },
      {
        title: "Plan",
        message:
          "Create a seven-day learning plan for AI engineering.",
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
      <AdaptiveTools mode={mode} />
      <AgentTools
        theme={theme}
        setTheme={setTheme}
        notes={notes}
        setNotes={setNotes}
        openNotes={() => { setEditorOpen(false); setNotesOpen(true); }}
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
              <Asterisk size={26} />
              <span>OneChat</span>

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
              <div className="nav-label">Workspace</div>

              <div className="nav-item active">
                <MessageSquare size={17} />
                Current conversation
              </div>

              <button
                className="nav-item"
                onClick={toggleNotes}
              >
                <FileText size={17} />
                Notes
              </button>

              <button
                className="nav-item"
                onClick={() => {
                  if (!codeFile) setCodeFile({ title: "example.ts", language: "typescript", content: "" });
                  openCodeEditor();
                }}
              >
                <Code2 size={17} />
                Code editor
              </button>

              <button
                className="nav-item"
                onClick={exportChat}
                disabled={!isReady || agent.isRunning}
              >
                <Download size={17} />
                Export conversation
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
                {theme === "dark" ? "Light mode" : "Dark mode"}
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

            {!sidebar && <span className="model-name">OneChat</span>}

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
            <span className="runtime-status" role="status">
              <Activity size={16} />
              {!isReady
                ? "Connecting"
                : agent.isRunning
                  ? "Working"
                  : "Ready"}
            </span>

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
          <CopilotChat
            agentId="default"
            className="chat-instance"
            labels={{
              chatInputPlaceholder: "描述你想完成的工作...",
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
            }}
            onError={() =>
              setError(
                "The request failed. Please check the connection or try again."
              )
            }
          />
        </div>
      </section>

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
            <strong>Notes</strong>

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
            placeholder="Start writing..."
          />

          <div className="notes-footer">
            Shared with the current agent.
          </div>
        </aside>
      )}
    </main>
  );
}
