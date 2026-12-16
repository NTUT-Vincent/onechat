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

export function followUpInAssistantTurn(
  messages: readonly unknown[],
  assistantMessageId: string
): FollowUpToolCall | null {
  const list: PlainMessage[] = messages.map(value => asRecord(value) ?? {});
  const current = list.findLastIndex(message =>
    message.id === assistantMessageId && message.role === "assistant"
  );
  if (current < 0) return null;

  let start = current;
  while (start > 0 && list[start - 1].role !== "user") start--;

  let end = current;
  while (end + 1 < list.length && list[end + 1].role !== "user") end++;

  let latest: FollowUpToolCall | null = null;
  for (let i = start; i <= end; i++) {
    if (list[i].role !== "assistant") continue;
    for (const tool of list[i].toolCalls ?? []) {
      const parsed = parseFollowUpTool(tool);
      if (parsed) latest = parsed;
    }
  }
  return latest;
}


/**
 * Only the last assistant message of a turn owns the interactive footer.
 * Always resolve against the canonical agent message list; passing per-row
 * slices may make two different assistant rows independently look like the end.
 */
export function followUpAtAssistantEnd(
  messages: readonly unknown[],
  assistantMessageId: string
): FollowUpToolCall | null {
  const list: PlainMessage[] = messages.map(value => asRecord(value) ?? {});
  const current = list.findLastIndex(message =>
    message.id === assistantMessageId && message.role === "assistant"
  );
  if (current < 0) return null;

  for (let i = current + 1; i < list.length; i++) {
    if (list[i].role === "user") break;
    if (list[i].role === "assistant") return null;
  }
  return followUpInAssistantTurn(messages, assistantMessageId);
}

const FOLLOW_UP_HEADER =
  /(?:建議.{0,5}下一(?:步|個動作)|下一步(?:建議|行動)?|後續(?:建議|行動)|接下來可以(?:做|查)|(?:suggested\s+)?next\s+(?:steps?|actions?))/i;

/**
 * Strip only a redundant trailing *written* suggestions section when every
 * button label is already repeated there. Keep the real analysis unchanged.
 * The interactive card is then the single source of follow-up actions.
 */
export function stripRepeatedFollowUpText(
  content: string,
  suggestion: FollowUpToolCall | null
): string {
  if (!suggestion || suggestion.name !== "displayNextActions") return content;

  const actions = Array.isArray(suggestion.args.actions)
    ? suggestion.args.actions.map(asRecord).filter((action): action is Record<string, unknown> => !!action)
    : [];
  const labels = actions.map(action => action.label).filter(
    (label): label is string => typeof label === "string" && label.trim().length > 0
  );
  if (!labels.length) return content;

  const lines = content.split("\n");
  for (let index = lines.length - 1; index >= 0; index--) {
    if (!FOLLOW_UP_HEADER.test(lines[index])) continue;
    const trailing = lines.slice(index + 1).join("\n").toLocaleLowerCase();
    // Don't remove conclusions, normal narrative, or merely similar advice.
    if (!labels.every(label => trailing.includes(label.trim().toLocaleLowerCase()))) continue;
    const body = lines.slice(0, index).join("\n").trimEnd();
    if (body) return body;
  }
  return content;
}
