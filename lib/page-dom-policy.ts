/**
 * Pure parsing and authorization helpers for PageController's indexed DOM.
 * Indexes are valid only for the most recent observe() snapshot.
 */
export type SafePageAction = "click" | "input" | "select";

export interface SafeControl {
  index: number;
  action: SafePageAction;
  description: string;
}

export function parseSafeControls(domText: string, maxControls = 60): SafeControl[] {
  const controls: SafeControl[] = [];
  const seen = new Set<number>();
  for (const line of domText.split("\n")) {
    const id = line.match(/(?:^|\s)\*?\[(\d+)\]<([a-z][a-z0-9-]*)\b/i);
    const allowed = line.match(/\bdata-onechat-action=(click|input|select)(?=\s|\/|>)/);
    if (!id || !allowed) continue;
    const index = Number(id[1]);
    const action = allowed[1] as SafePageAction;
    if (!Number.isSafeInteger(index) || seen.has(index)) continue;
    const tag = id[2].toLowerCase();
    if (action === "input" && tag !== "input") continue;
    if (action === "select" && tag !== "select") continue;
    if (action === "click" && !["button", "summary", "input"].includes(tag)) continue;
    const description = line.trim()
      .replace(/^\*?\[\d+\]/, "")
      .replace(/\s*data-onechat-action=(click|input|select)/, "")
      .slice(0, 240);
    controls.push({ index, action, description });
    seen.add(index);
    if (controls.length >= maxControls) break;
  }
  return controls;
}

export function assertSafeAction(
  controls: SafeControl[],
  snapshotId: string | null,
  expectedSnapshotId: string,
  expiresAt: number,
  action: SafePageAction,
  index: number,
  now: number
): SafeControl {
  if (!snapshotId || expectedSnapshotId !== snapshotId || now > expiresAt) {
    throw new Error("DOM 快照已過期，請先呼叫 getCurrentPageState 取得新索引。");
  }
  if (!Number.isSafeInteger(index) || index < 0) {
    throw new Error("無效的 DOM 索引。");
  }
  const target = controls.find((item) => item.index === index && item.action === action);
  if (!target) {
    throw new Error("這個元素不在允許的報表操作範圍內。");
  }
  return target;
}
