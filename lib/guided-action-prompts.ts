/**
 * Build a user-visible follow-up request from an explicitly submitted form.
 * This module is pure so the workflow can be tested without an LLM/API key.
 */
export interface GuidedField {
  name: string;
  label: string;
  type: "select" | "text" | "number";
  options: string[];
  defaultValue?: string;
}

export function buildGuidedRequest(
  task: string,
  fields: GuidedField[],
  values: Record<string, string>
): string {
  if (!task.trim() || task.length > 500) throw new Error("無效的分析任務。");
  if (fields.length === 0 || fields.length > 5) throw new Error("表單欄位數量不合法。");
  const names = new Set<string>();
  const details = fields.map((field) => {
    if (!/^[a-zA-Z][a-zA-Z0-9_]{0,39}$/.test(field.name) || names.has(field.name)) {
      throw new Error("表單欄位名稱不合法或重複。");
    }
    names.add(field.name);
    const value = (values[field.name] ?? field.defaultValue ?? "").trim();
    if (!value || value.length > 160) throw new Error("請填寫有效的「" + field.label + "」。");
    if (field.type === "select" && !field.options.includes(value)) {
      throw new Error("選項不在允許範圍內：" + field.label);
    }
    if (field.type === "number" && !Number.isFinite(Number(value))) {
      throw new Error("必須輸入有效數字：" + field.label);
    }
    return field.label.slice(0, 65) + "：" + value;
  });
  return [
    "這是我剛剛在智慧製造分析表單中主動送出的下一步需求。",
    "目標：" + task.trim(),
    ...details,
    "請依照以上條件使用現有模擬製造 MCP 工具分析。若需要理解或操作目前報表，先讀取 PageController 的 getCurrentPageState，再根據索引執行受限 UI 工具。所有數據均標記為示範資料。不要變更任何真實設備或工單。",
  ].join("\n");
}
