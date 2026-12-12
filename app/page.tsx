"use client";

import {
  CopilotKitProvider,
  CopilotChat,
  useAgent,
  useConfigureSuggestions,
} from "@copilotkit/react-core/v2";

import {
  Asterisk,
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
import {
  AdaptiveTools,
  type InteractionMode,
} from "../components/adaptive-tools";
import { ActivityPanel } from "../components/activity-panel";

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
      <Asterisk className="welcome-logo" size={48} />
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
  const [theme, setTheme] = useState<Theme>("light");
  const [session, setSession] = useState(0);

  useEffect(() => {
    try {
      const saved = localStorage.getItem("onechat-theme");

      if (saved === "light" || saved === "dark") {
        setTheme(saved);
      } else if (
        window.matchMedia("(prefers-color-scheme: dark)").matches
      ) {
        setTheme("dark");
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
  const [sidebar, setSidebar] = useState(true);

  useEffect(() => {
    if (window.matchMedia("(max-width: 768px)").matches) {
      setSidebar(false);
    }
  }, []);
  const [notesOpen, setNotesOpen] = useState(false);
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
        message: "Help me draft a professional email.",
      },
      {
        title: "Code",
        message: "Explain React Server Components with examples.",
      },
      {
        title: "Analyze",
        message: "Show me an example KPI dashboard using sample data.",
      },
      {
        title: "Plan",
        message: "Create a seven-day learning plan for AI engineering.",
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
      <AdaptiveTools mode={mode} />
      <AgentTools
        theme={theme}
        setTheme={setTheme}
        notes={notes}
        setNotes={setNotes}
        openNotes={() => setNotesOpen(true)}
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
                onClick={() => setNotesOpen((v) => !v)}
              >
                <FileText size={17} />
                Notes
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

            <span className="model-name">OneChat</span>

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
              <i className={agent.isRunning ? "running" : ""} />
              {!isReady
                ? "Connecting"
                : agent.isRunning
                  ? "Working"
                  : "Ready"}
            </span>

            <button
              className="icon-button"
              aria-label="Toggle notes"
              aria-pressed={notesOpen}
              onClick={() => setNotesOpen((v) => !v)}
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

        <ActivityPanel />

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
