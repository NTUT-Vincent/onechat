import test from "node:test";
import assert from "node:assert/strict";
import { parseSafeControls, assertSafeAction } from "../lib/page-dom-policy.ts";

const text = [
  "Outside-report content that should not become an action",
  "[0]<button >New chat />",
  "  *[3]<button role=tab data-onechat-action=click>品質分析 />",
  "  [8]<input placeholder=搜尋全部欄位 data-onechat-action=input />",
  "  [10]<select data-onechat-action=select />",
  "  [12]<button data-onechat-action=select>Wrong action on tag />",
  "  [13]<a data-onechat-action=click>External Link />",
].join("\n");

test("only explicitly marked and type-valid DOM controls are exposed", () => {
  const controls = parseSafeControls(text);
  assert.deepEqual(controls.map(c => [c.index, c.action]), [
    [3, "click"], [8, "input"], [10, "select"],
  ]);
  assert.ok(controls[0].description.includes("品質分析"));
});

test("safe DOM indexes are single-snapshot capabilities", () => {
  const controls = parseSafeControls(text);
  const now = 1000;
  assert.equal(assertSafeAction(controls, "snap-1", "snap-1", 2000, "click", 3, now).index, 3);
  assert.throws(() => assertSafeAction(controls, "snap-1", "snap-OLD", 2000, "click", 3, now), /過期/);
  assert.throws(() => assertSafeAction(controls, "snap-1", "snap-1", 900, "click", 3, now), /過期/);
  assert.throws(() => assertSafeAction(controls, "snap-1", "snap-1", 2000, "click", 0, now), /允許/);
  assert.throws(() => assertSafeAction(controls, "snap-1", "snap-1", 2000, "input", 3, now), /允許/);
  assert.throws(() => assertSafeAction(controls, "snap-1", "snap-1", 2000, "click", -1, now), /無效/);
});

test("large DOM output is capped to safe control limits", () => {
  const controls = parseSafeControls(
    Array.from({length: 100}, (_,i) => "["+i+"]<button data-onechat-action=click>Tab"+i+" />").join("\n"),
    5
  );
  assert.equal(controls.length, 5);
});
