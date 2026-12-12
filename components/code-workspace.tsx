"use client";

import dynamic from "next/dynamic";
import { useMemo, useRef, useState } from "react";
import type { OnMount } from "@monaco-editor/react";
import { useAgentContext, useFrontendTool } from "@copilotkit/react-core/v2";
import { Code2, Copy, Download, Undo2, X } from "lucide-react";
import { z } from "zod";

const MonacoEditor = dynamic(() => import("@monaco-editor/react"), {
  ssr: false,
  loading: () => <div className="code-loading">載入程式碼編輯器…</div>,
});

export type CodeFile = {
  title: string;
  language: string;
  content: string;
};

type Props = {
  file: CodeFile | null;
  setFile: (next: CodeFile | null | ((previous: CodeFile | null) => CodeFile | null)) => void;
  open: boolean;
  setOpen: (open: boolean) => void;
  theme: "light" | "dark";
  onOpen: () => void;
};

function downloadCode(file: CodeFile) {
  const blob = new Blob([file.content], { type: "text/plain;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = file.title.replace(/[\\/:*?"<>|]/g, "_") || "code.txt";
  anchor.click();
  URL.revokeObjectURL(url);
}

export function CodeWorkspace({ file, setFile, open, setOpen, theme, onOpen }: Props) {
  const editorRef = useRef<Parameters<OnMount>[0] | null>(null);
  const [selection, setSelection] = useState("");
  const current = useRef({ file, setFile, setOpen, onOpen });
  current.current = { file, setFile, setOpen, onOpen };

  const context = useMemo(() => ({
    editor: file ? { title: file.title, language: file.language, length: file.content.length } : null,
    selectedCode: selection.slice(0, 6000),
  }), [file, selection]);

  useAgentContext({
    description: "Current editable code document metadata and explicitly selected code. Call readCodeEditor to retrieve full text.",
    value: context,
  });

  useFrontendTool({
    name: "openCodeEditor",
    description: "Create or replace the code document in the separate Monaco editor. Use when the user asks to write code.",
    parameters: z.object({
      title: z.string().min(1).max(120),
      language: z.string().min(1).max(32),
      content: z.string().max(100000),
    }),
    handler: async (next) => {
      current.current.setFile(next);
      current.current.onOpen();
      return `Opened ${next.title} in the code editor.`;
    },
  });

  useFrontendTool({
    name: "readCodeEditor",
    description: "Read the latest user-edited code before modifying it.",
    parameters: z.object({}),
    handler: async () => {
      const active = current.current.file;
      return active ? JSON.stringify(active).slice(0, 50000) : "No open code document.";
    },
  });

  useFrontendTool({
    name: "replaceCodeSegment",
    description: "Replace one exact, unique code fragment. Read the current document first. Never overwrite unrelated user edits.",
    parameters: z.object({
      find: z.string().min(1),
      replace: z.string(),
    }),
    handler: async ({ find, replace }) => {
      const active = current.current.file;
      if (!active) return "No open code document.";
      const first = active.content.indexOf(find);
      if (first === -1) return "Fragment not found; read code again before editing.";
      if (active.content.indexOf(find, first + find.length) !== -1) {
        return "Fragment is not unique; use a longer exact match.";
      }
      current.current.setFile({ ...active, content: active.content.slice(0, first) + replace + active.content.slice(first + find.length) });
      current.current.onOpen();
      return "Replaced one code fragment; other content preserved.";
    },
  });

  useFrontendTool({
    name: "closeCodeEditor",
    description: "Hide the editor panel without deleting content, only when requested.",
    parameters: z.object({}),
    handler: async () => {
      current.current.setOpen(false);
      return "Code editor hidden; content preserved.";
    },
  });

  const handleMount: OnMount = (editor) => {
    editorRef.current = editor;
    editor.onDidChangeCursorSelection(() => {
      const range = editor.getSelection();
      setSelection(range ? editor.getModel()?.getValueInRange(range) ?? "" : "");
    });
  };

  if (!open || !file) return null;

  return (
    <aside className="code-workspace" aria-label="Code editor">
      <header className="code-toolbar">
        <div className="code-heading"><Code2 size={18} /><strong>{file.title}</strong><span>{file.language}</span></div>
        <div className="code-actions">
          <button className="icon-button" aria-label="Undo code edit" title="Undo" onClick={() => editorRef.current?.trigger("toolbar", "undo", null)}><Undo2 size={17} /></button>
          <button className="icon-button" aria-label="Copy code" title="Copy" onClick={() => navigator.clipboard.writeText(file.content)}><Copy size={17} /></button>
          <button className="icon-button" aria-label="Download code" title="Download" onClick={() => downloadCode(file)}><Download size={17} /></button>
          <button className="icon-button" aria-label="Close code editor" title="Close" onClick={() => setOpen(false)}><X size={18} /></button>
        </div>
      </header>
      <div className="code-editor-canvas">
        <MonacoEditor
          height="100%"
          language={file.language === "tsx" ? "typescript" : file.language}
          theme={theme === "dark" ? "vs-dark" : "light"}
          value={file.content}
          onChange={(value) => setFile((previous) => previous ? { ...previous, content: value ?? "" } : previous)}
          onMount={handleMount}
          options={{ minimap: { enabled: false }, fontSize: 14, wordWrap: "on", automaticLayout: true, scrollBeyondLastLine: false }}
        />
      </div>
      <footer className="code-footer">可直接編輯；選取程式碼後，在聊天區要求 AI 修改。{selection && ` 已選取 ${selection.length} 個字元`}</footer>
    </aside>
  );
}
