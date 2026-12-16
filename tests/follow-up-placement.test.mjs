import test from "node:test";
import assert from "node:assert/strict";
import { followUpAtAssistantEnd, followUpInAssistantTurn, stripRepeatedFollowUpText } from "../lib/follow-up-placement.ts";

const action = {
  id: "tool-action-1", type: "function",
  function: { name: "displayNextActions", arguments: JSON.stringify({
    title: "查看物料風險", reason: "UB-03 氣密風險與物料批次需要關聯",
    actions: [{ label: "檢查物料", description: "核對 O-ring", prompt: "請使用 MCP 檢查 MAT-SEAL-310。" }],
  }) },
};
const form = {
  id: "tool-form-1", type: "function",
  function: { name: "displayNextActionForm", arguments: JSON.stringify({
    title: "選擇產線", description: "確認需要追查的產線", task: "分析設備",
    fields: [{ name: "line", label: "產線", type: "select", options: ["UB-03"] }],
  }) },
};

test("tool-called-first suggestions move to last assistant fragment", () => {
  const messages = [
    { id: "user-1", role: "user", content: "分析設備" },
    { id: "assistant-1", role: "assistant", toolCalls: [action] },
    { id: "tool-1", role: "tool", toolCallId: action.id, content: "{}" },
    { id: "assistant-2", role: "assistant", content: "設備分析：UB-03 振動偏高。" },
  ];
  assert.equal(followUpAtAssistantEnd(messages, "assistant-1"), null);
  const match = followUpAtAssistantEnd(messages, "assistant-2");
  assert.equal(match?.name, "displayNextActions");
  assert.equal(match?.args.title, "查看物料風險");
});

test("suggestions stay scoped to their own user turn and don't leak", () => {
  const messages = [
    { id: "user-1", role: "user" },
    { id: "assistant-1", role: "assistant", toolCalls: [action] },
    { id: "assistant-2", role: "assistant", content: "第一輪的回答。" },
    { id: "user-2", role: "user" },
    { id: "assistant-3", role: "assistant", content: "第二輪未提供建議。" },
  ];
  assert.equal(followUpAtAssistantEnd(messages, "assistant-2")?.name, "displayNextActions");
  assert.equal(followUpAtAssistantEnd(messages, "assistant-3"), null);
});

test("when an optional form comes later, only the latest follow-up renders", () => {
  const messages = [
    { id: "user", role: "user" },
    { id: "a1", role: "assistant", toolCalls: [action] },
    { id: "a2", role: "assistant", toolCalls: [form] },
    { id: "a3", role: "assistant", content: "分析完成。" },
  ];
  assert.equal(followUpAtAssistantEnd(messages, "a3")?.name, "displayNextActionForm");
  assert.equal(followUpAtAssistantEnd(messages, "a2"), null);
});

test("malformed or incomplete streamed tool arguments do not render", () => {
  const messages = [
    { id: "u", role: "user" },
    { id: "a1", role: "assistant", toolCalls: [{
      id: "partial", type: "function",
      function: { name: "displayNextActions", arguments: '{"title":' },
    }] },
    { id: "a2", role: "assistant", content: "尚未完成。" },
  ];
  assert.equal(followUpAtAssistantEnd(messages, "a2"), null);
  assert.equal(followUpAtAssistantEnd(messages, "missing"), null);
});


test("duplicate action tool calls in a turn still produce one footer", () => {
  const duplicate = { ...action, id: "duplicate-action-2" };
  const messages = [
    { id: "u", role: "user" },
    { id: "a1", role: "assistant", toolCalls: [action] },
    { id: "a2", role: "assistant", toolCalls: [duplicate] },
    { id: "a3", role: "assistant", content: "分析結果。" },
  ];
  assert.equal(followUpAtAssistantEnd(messages, "a1"), null);
  assert.equal(followUpAtAssistantEnd(messages, "a2"), null);
  assert.equal(followUpAtAssistantEnd(messages, "a3")?.args.title, "查看物料風險");
});

test("find follow-up in entire turn even before a final assistant text", () => {
  const messages = [
    { id: "u", role: "user" },
    { id: "a1", role: "assistant", content: "分析結果，下一步見下。" },
    { id: "a2", role: "assistant", toolCalls: [action] },
  ];
  assert.equal(followUpInAssistantTurn(messages, "a1")?.name, "displayNextActions");
  assert.equal(followUpAtAssistantEnd(messages, "a1"), null);
  assert.equal(followUpAtAssistantEnd(messages, "a2")?.name, "displayNextActions");
});

test("duplicate written suggestions are removed only if matching buttons are present", () => {
  const suggestion = { name: "displayNextActions", args: {
    title: "查看物料",
    actions: [
      { label: "查詢 O-ring 庫存" },
      { label: "比對維護工單" },
    ],
  } };
  const answer =
    "UB-03 氣密問題值得檢查，仍未證實根因。\n\n" +
    "### 建議下一個動作\n- 查詢 O-ring 庫存\n- 比對維護工單";
  assert.equal(stripRepeatedFollowUpText(answer, suggestion),
    "UB-03 氣密問題值得檢查，仍未證實根因。");
  assert.equal(stripRepeatedFollowUpText(
    "分析完成。\n\n### 下一步\n1. 查詢 O-ring 庫存\n2. 比對維護工單",
    suggestion), "分析完成。");
  assert.equal(stripRepeatedFollowUpText(
    "分析完成。\n\n### 下一步\n只建議查詢 O-ring 庫存",
    suggestion), "分析完成。\n\n### 下一步\n只建議查詢 O-ring 庫存");
  assert.equal(stripRepeatedFollowUpText(answer, null), answer);
  assert.equal(stripRepeatedFollowUpText("查詢 O-ring 庫存有風險，需比對維護工單。", suggestion),
    "查詢 O-ring 庫存有風險，需比對維護工單。");
});
