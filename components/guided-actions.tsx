"use client";

import { useEffect, useState, type ComponentProps, type FormEvent, type ReactNode } from "react";
import {
  CopilotChatAssistantMessage, useAgent, useCopilotKit, useComponent,
} from "@copilotkit/react-core/v2";
import { ArrowRight, ClipboardList, Sparkles } from "lucide-react";
import { z } from "zod";
import { buildGuidedRequest, type GuidedField } from "../lib/guided-action-prompts";
import { followUpAtAssistantEnd, followUpInAssistantTurn, stripRepeatedFollowUpText } from "../lib/follow-up-placement";

const nextActionsSchema = z.object({
  title: z.string().min(1).max(70),
  reason: z.string().min(1).max(220),
  actions: z.array(z.object({
    label: z.string().min(1).max(40),
    description: z.string().max(130),
    prompt: z.string().min(1).max(550),
  })).min(1).max(3),
});

const guidedFormSchema = z.object({
  title: z.string().min(1).max(70),
  description: z.string().max(220),
  task: z.string().min(1).max(500),
  fields: z.array(z.object({
    name: z.string().regex(/^[a-zA-Z][a-zA-Z0-9_]{0,39}$/),
    label: z.string().min(1).max(65),
    type: z.enum(["select", "text", "number"]),
    options: z.array(z.string().min(1).max(160)).max(12),
    defaultValue: z.string().max(160).optional(),
  })).min(1).max(5),
});

type NextActionProps = z.infer<typeof nextActionsSchema>;
type GuidedFormProps = z.infer<typeof guidedFormSchema>;

function useRunFollowUp() {
  const { agent } = useAgent({ agentId: "default" });
  const { copilotkit } = useCopilotKit();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");

  async function run(message: string) {
    if (pending || agent.isRunning) return;
    const prompt = message.trim();
    if (!prompt || prompt.length > 1800) {
      setError("操作內容過長，請縮短後重試。");
      return;
    }
    setPending(true);
    setError("");
    try {
      // The user explicitly clicked an action or submitted a form.
      // Use the CURRENT chat agent, with its existing MCP and frontend tools.
      agent.addMessage({
        id: crypto.randomUUID(),
        role: "user",
        content: prompt,
      });
      await copilotkit.runAgent({ agent });
    } catch {
      setError("無法執行下一步，請檢查 Agent 連線後重試。");
    } finally {
      setPending(false);
    }
  }

  return { run, pending: pending || agent.isRunning, error };
}

function NextActionsCard({ title, reason, actions }: NextActionProps) {
  const { run, pending, error } = useRunFollowUp();
  return (
    <section className="gen-card guided-next-card" aria-label="AI 建議下一步">
      <div className="guided-card-kicker"><Sparkles size={14} /> AI 建議下一步</div>
      <h3>{title}</h3>
      <p className="guided-card-reason">{reason}</p>
      <div className="guided-next-actions">
        {actions.map((action, i) => (
          <button className="guided-action-button" type="button"
            key={i} disabled={pending}
            onClick={() => run(action.prompt)}>
            <span><strong>{action.label}</strong><small>{action.description}</small></span>
            <ArrowRight size={17} aria-hidden="true" />
          </button>
        ))}
      </div>
      <p className="guided-card-disclaimer">點選後才會向原本的 AI Agent 發出新請求 · 所有數據皆為 Demo</p>
      {error && <p role="alert" className="guided-error">{error}</p>}
    </section>
  );
}

function GuidedNextForm({ title, description, task, fields }: GuidedFormProps) {
  const { run, pending, error: runError } = useRunFollowUp();
  const [values, setValues] = useState<Record<string, string>>(() =>
    Object.fromEntries(fields.map(field => [
      field.name,
      field.defaultValue ?? (field.type === "select" ? field.options[0] ?? "" : ""),
    ]))
  );
  const [error, setError] = useState("");

  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    try {
      setError("");
      const prompt = buildGuidedRequest(task, fields as GuidedField[], values);
      await run(prompt);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "表單資料不正確。");
    }
  }

  return (
    <form className="gen-card guided-form" onSubmit={submit} aria-label={title}>
      <div className="guided-card-kicker"><ClipboardList size={14} /> 自訂下一步</div>
      <h3>{title}</h3>
      {description && <p className="guided-card-reason">{description}</p>}
      <div className="guided-fields">
        {fields.map(field => (
          <label key={field.name}>
            <span>{field.label}</span>
            {field.type === "select" ? (
              <select required value={values[field.name] ?? ""}
                onChange={e => setValues(prev => ({ ...prev, [field.name]: e.target.value }))}>
                {field.options.map(option => <option key={option} value={option}>{option}</option>)}
              </select>
            ) : (
              <input required type={field.type}
                step={field.type === "number" ? "any" : undefined}
                maxLength={160} value={values[field.name] ?? ""}
                onChange={e => setValues(prev => ({ ...prev, [field.name]: e.target.value }))} />
            )}
          </label>
        ))}
      </div>
      <button className="primary-button guided-submit" disabled={pending} type="submit">
        {pending ? "分析中…" : "開始分析"} <ArrowRight size={15} />
      </button>
      <p className="guided-card-disclaimer">表單不會自動提交；送出後使用現有 Agent 與唯讀 MCP 模擬資料。</p>
      {(error || runError) && <p role="alert" className="guided-error">{error || runError}</p>}
    </form>
  );
}

const starterActions = [
  {
    label: "診斷異常產線",
    prompt: "我是第一次使用 PokéFactory。請先以 MCP 查詢設備告警與 UB-03 感測歷程、維護工單、QA 紀錄，依證據列出 3 個最重要的問題。若需要觀察目前報表，請用 PageController 開啟並讀取頁面。完成後請用 displayNextActions 給我 2-3 個可點擊的下一步。",
  },
  {
    label: "操作智慧報表",
    prompt: "請實際使用 openFactoryReport 和 getCurrentPageState 探索頁面可操作的控制項，切到「工單進度」並解讀其中的模擬交期風險。之後提供可點擊的下一步，例如查看物料庫存或維修計畫。",
  },
  {
    label: "跨資料關聯",
    prompt: "請使用 MCP 比對 UB-03 的品質抽驗、感測歷程、維修工單及物料庫存，說明哪些資料支持同一個風險、哪些只能視為假設。請建立可互動圖表並提供下一步操作選項。",
  },
];

const starterForm: GuidedFormProps = {
  title: "設定我的製造分析",
  description: "不用寫 Prompt，選擇產線與主題，AI 就會查詢模擬製造資料並產出分析。",
  task: "根據使用者選擇，查詢對應 MCP 資料；必要時使用 PageController 觀察或操作目前智慧報表；用圖表、表格和具體改善建議呈現。",
  fields: [
    { name: "line", label: "分析範圍", type: "select", options: ["整廠", "PB-01", "GB-02", "UB-03", "MB-04"], defaultValue: "UB-03" },
    { name: "focus", label: "想了解的問題", type: "select", options: ["設備異常與保養", "品質良率與抽驗", "物料與供應風險", "工單交期", "班別交接"], defaultValue: "設備異常與保養" },
    { name: "output", label: "呈現方式", type: "select", options: ["互動圖表與表格", "重點摘要", "改善檢查計畫"], defaultValue: "互動圖表與表格" },
  ],
};

export function GuidedWelcomeActions() {
  const { run, pending, error } = useRunFollowUp();
  const [showForm, setShowForm] = useState(false);

  return (
    <div className="guided-welcome" aria-label="開始探索工廠">
      <div className="guided-welcome-heading">
        <Sparkles size={15} /> 不知道從哪開始？試試這些操作
      </div>
      <div className="guided-welcome-actions">
        {starterActions.map((item) => (
          <button key={item.label} className="guided-welcome-button"
            type="button" disabled={pending} onClick={() => run(item.prompt)}>
            {item.label} <ArrowRight size={14} />
          </button>
        ))}
        <button className="guided-welcome-button" type="button"
          aria-expanded={showForm} onClick={() => setShowForm(value => !value)}>
          {showForm ? "收合表單" : "自訂分析表單"} <ClipboardList size={14} />
        </button>
      </div>
      {showForm && <GuidedNextForm {...starterForm} />}
      {error && <p role="alert" className="guided-error">{error}</p>}
    </div>
  );
}

/**
 * Preserve CopilotKit's regular assistant Markdown, tool calls, toolbar and
 * streaming UI. Render only optional follow-ups AFTER the entire assistant
 * turn instead of wherever the model happened to call the component tool.
 * Earlier turns retain their own follow-up controls.
 */
function AssistantMessageWithFollowUpsBase(
  props: ComponentProps<typeof CopilotChatAssistantMessage>
) {
  const { agent } = useAgent({ agentId: "default" });
  // Use one canonical history for every assistant row. CopilotChat's
  // props.messages may be a row/group slice (toolCallDisplay="turn").
  // Using those slices can make more than one row look like the final row.
  const messages = agent.messages.some(message => message.id === props.message.id)
    ? agent.messages
    : props.messages ?? [];
  const suggestion = followUpAtAssistantEnd(messages, props.message.id);
  const turnSuggestion = followUpInAssistantTurn(messages, props.message.id);
  const cleanContent = typeof props.message.content === "string"
    ? stripRepeatedFollowUpText(props.message.content, turnSuggestion)
    : props.message.content;
  const displayMessage = cleanContent === props.message.content
    ? props.message
    : { ...props.message, content: cleanContent };

  const currentIndex = messages.findLastIndex(
    message => message.id === props.message.id
  );
  const hasNewerUserMessage = currentIndex >= 0 && messages
    .slice(currentIndex + 1)
    .some(message => message.role === "user");
  const stillGeneratingThisTurn = agent.isRunning && !hasNewerUserMessage;

  let renderedSuggestion: ReactNode = null;
  if (suggestion && !stillGeneratingThisTurn) {
    if (suggestion.name === "displayNextActions") {
      const parsed = nextActionsSchema.safeParse(suggestion.args);
      if (parsed.success) renderedSuggestion = <NextActionsCard {...parsed.data} />;
    } else {
      const parsed = guidedFormSchema.safeParse(suggestion.args);
      if (parsed.success) {
        renderedSuggestion = <GuidedNextForm
          key={JSON.stringify(parsed.data.fields)}
          {...parsed.data}
        />;
      }
    }
  }

  if (!renderedSuggestion) return <CopilotChatAssistantMessage {...props} message={displayMessage} />;

  return (
    <>
      <CopilotChatAssistantMessage {...props} message={displayMessage} />
      <div className="guided-suggestion-tail" data-testid="assistant-follow-up">
        {renderedSuggestion}
      </div>
    </>
  );
}

// The CopilotKit slot type requires the same compound/static subcomponents
// as CopilotChatAssistantMessage (MarkdownRenderer, Toolbar, etc.).
// Reuse the official statics rather than bypassing its type contract.
export const AssistantMessageWithFollowUps = Object.assign(
  AssistantMessageWithFollowUpsBase,
  CopilotChatAssistantMessage
);

export function GuidedAgentTools() {
  const { agent, isReady } = useAgent({ agentId: "default" });

  // CI-only seam to test actual CopilotChat ordering without an LLM key.
  // The conditional is compile-time false on the production Vercel bundle.
  useEffect(() => {
    if (process.env.NEXT_PUBLIC_ONECHAT_P1_TEST_HOOK !== "1" || !isReady) return;
    const host = window as Window & {
      __onechatGuidedTest?: (messages: Parameters<typeof agent.setMessages>[0]) => void;
    };
    host.__onechatGuidedTest = messages => agent.setMessages(messages);
    return () => { delete host.__onechatGuidedTest; };
  }, [agent, isReady]);
  useComponent({
    name: "displayNextActions",
    description:
      "Offer 2-3 specific, optional follow-up actions in clickable cards AFTER answering " +
      "a manufacturing question. Each button starts a NEW user-approved run with its prompt. " +
      "Ground each suggestion in inspected page context or actual MCP demo results. " +
      "Never claim actions already executed; do not produce destructive recommendations. " +
      "Do NOT also write the same buttons as a Markdown list or heading; this tool " +
      "is the only follow-up suggestions section for this response.",
    parameters: nextActionsSchema,
    // Tool calls can precede the final text. The assistant-message slot
    // renders the completed suggestion only after that text.
    render: () => null,
  });

  useComponent({
    name: "displayNextActionForm",
    description:
      "Display an OPTIONAL interactive form for refining a follow-up manufacturing " +
      "analysis (scope, metric, report type, etc.). User submission starts a new " +
      "foreground run; never auto-submit. Only display if user choices materially " +
      "improve the next analysis. Use short safe field names and clear options.",
    parameters: guidedFormSchema,
    // Tool calls can precede the final text. The assistant-message slot
    // renders the completed suggestion only after that text.
    render: () => null,
  });

  return null;
}
