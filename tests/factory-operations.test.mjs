import test from "node:test";
import assert from "node:assert/strict";
import { productionLines, alarms, batches, orders } from "../lib/factory-data.ts";
import {
  maintenanceRecords, inventoryItems, handoverNotes, inspectionRecords,
  getEquipmentHistory, getMaintenanceRecords, getMaterialInventory,
  getShiftHandover, getInspectionRecords, getOperationsDashboard,
} from "../lib/factory-operations.ts";
import { buildGuidedRequest } from "../lib/guided-action-prompts.ts";

test("all equipment histories match current simulated line sensor readings", () => {
  for (const line of productionLines) {
    const h = getEquipmentHistory(line.id);
    assert.equal(h.isDemo, true);
    assert.equal(h.readings.length, 8);
    assert.equal(h.readings.at(-1).temperatureC, line.temperatureC);
    assert.equal(h.readings.at(-1).vibrationMmS, line.vibrationMmS);
    assert.ok(h.readings.every(v => v.temperatureC > 0 && v.vibrationMmS >= 0));
    if (line.id !== "UB-03") assert.ok(h.readings.every(v => v.sealPressureBar === null));
  }
  const unstable = getEquipmentHistory("UB-03");
  assert.ok(unstable.readings.at(-1).vibrationMmS > unstable.demoThresholds.vibrationWarningMmS);
  assert.ok(unstable.readings.at(-1).sealPressureBar < unstable.demoThresholds.sealPressureLowBar);
});

test("maintenance, material, quality and handover IDs link to real demo records", () => {
  const ids = new Set(productionLines.map(line => line.id));
  const equipments = new Set(productionLines.map(line => line.equipmentId));
  const alarmIds = new Set(alarms.map(a => a.id));
  const batchIds = new Set(batches.map(a => a.id));
  const orderIds = new Set(orders.map(a => a.id));
  const allRefs = new Set([
    ...maintenanceRecords.map(i => i.id), ...alarmIds,
    ...inventoryItems.map(i => i.id), ...inspectionRecords.map(i => i.id),
  ]);
  assert.equal(maintenanceRecords.length, 5);
  assert.equal(inventoryItems.length, 8);
  for (const rec of maintenanceRecords) {
    assert.ok(ids.has(rec.lineId));
    assert.ok(equipments.has(rec.equipmentId));
    assert.ok(rec.relatedAlarms.every(id => alarmIds.has(id)));
  }
  for (const inv of inventoryItems) {
    assert.ok(ids.has(inv.lineId));
    assert.ok(orderIds.has(inv.linkedWorkOrder));
    assert.ok(inv.reorderPoint >= 0 && inv.onHand >= 0);
  }
  for (const q of inspectionRecords) {
    assert.ok(batchIds.has(q.batchId));
    assert.ok(q.sampled >= q.rejected);
    assert.ok(q.rejected >= 0);
  }
  for (const note of handoverNotes) {
    assert.ok(ids.has(note.lineId));
    assert.ok(note.relatedRefs.every(id => allRefs.has(id)), note.id);
  }
});

test("operations endpoints and dashboard derive consistent totals", () => {
  const overview = getOperationsDashboard();
  assert.equal(overview.lowStockCount, 2);
  assert.equal(overview.openMaintenanceCount, 4);
  assert.equal(overview.maintenance.length, getMaintenanceRecords().records.length);
  assert.equal(overview.inventory.length, getMaterialInventory().items.length);
  assert.equal(overview.inspections.length, getInspectionRecords().inspections.length);
  assert.equal(overview.handover.length, getShiftHandover().notes.length);
  for (const line of productionLines) {
    assert.ok(getMaintenanceRecords(line.id).records.every(item => item.lineId === line.id));
    assert.ok(getMaterialInventory(line.id).items.every(item => item.lineId === line.id));
    assert.ok(getShiftHandover(line.id).notes.every(item => item.lineId === line.id));
  }
});

const fields = [
  { name: "line", label: "產線", type: "select", options: ["UB-03", "GB-02"] },
  { name: "focus", label: "觀察", type: "text", options: [] },
];
test("form submission produces a follow-up user request only from allowed inputs", () => {
  const message = buildGuidedRequest("請分析設備風險", fields, { line: "UB-03", focus: "氣密品質" });
  assert.match(message, /UB-03/);
  assert.match(message, /氣密品質/);
  assert.match(message, /MCP/);
  assert.match(message, /PageController/);
  assert.throws(() => buildGuidedRequest("請分析設備風險", fields, { line: "PB-01", focus: "氣密品質" }), /選項/);
  assert.throws(() => buildGuidedRequest("請分析設備風險", fields, { line: "UB-03", focus: "" }), /填寫/);
  assert.throws(() => buildGuidedRequest("請分析設備風險", [{ ...fields[0] }, { ...fields[0] }], { line: "UB-03" }), /重複/);
});
