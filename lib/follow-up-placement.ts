/**
 * Locate the latest suggested next-action tool call in an assistant turn.
 *
 * CopilotKit can stream tool calls before the final assistant text. We render
 * suggested actions after the LAST assistant message in that turn rather than
 * in the tool-call position. Other generative UI tools remain inline.
 *
 * Pure helper: no browser DOM, no mutation of AG-UI / CopilotKit messages.
 */
type PlainMessage = {
  id?: string;
  role?: string;
  toolCalls?: unknown[];
};

export type FollowUpToolName = "displayNextActions" | "displayNextActionForm";

export interface FollowUpToolCall {
  name: FollowUpToolName;
  args: Record<string, unknown>;
}

function asRecord(value: unknown): Record<string, unknown> | null {
  return value && typeof value === "object" && !Array.isArray(value)
    ? value as Record<string, unknown>
    : null;
}

function normalizeArguments(input: unknown): Record<string, unknown> | null {
  if (typeof input === "string") {
    try { return asRecord(JSON.parse(input)); }
    catch { return null; } // Partial streamed JSON is not yet renderable.
  }
  return asRecord(input);
}

function parseFollowUpTool(call: unknown): FollowUpToolCall | null {
  const record = asRecord(call);
  if (!record) return null;
  const fn = asRecord(record.function);
  const name = fn?.name ?? record.name;
  if (name !== "displayNextActions" && name !== "displayNextActionForm") return null;
  const args = normalizeArguments(
    fn?.arguments ?? record.arguments ?? record.args
  );
  return args ? { name, args } : null;
}

export function followUpAtAssistantEnd(
  messages: readonly unknown[],
  assistantMessageId: string
): FollowUpToolCall | null {
  const list: PlainMessage[] = messages.map(value => asRecord(value) ?? {});
  const current = list.findLastIndex(message =>
    message.id === assistantMessageId && message.role === "assistant"
  );
  if (current < 0) return null;

  // Never duplicate a suggestion on an earlier assistant fragment.
  // A later assistant message (even one with just text) owns this turn's tail.
  for (let i = current + 1; i < list.length; i++) {
    if (list[i].role === "user") break;
    if (list[i].role === "assistant") return null;
  }

  let start = current;
  while (start > 0 && list[start - 1].role !== "user") start--;

  let latest: FollowUpToolCall | null = null;
  for (let i = start; i <= current; i++) {
    if (list[i].role !== "assistant") continue;
    for (const tool of list[i].toolCalls ?? []) {
      const parsed = parseFollowUpTool(tool);
      if (parsed) latest = parsed;
    }
  }
  return latest;
}
