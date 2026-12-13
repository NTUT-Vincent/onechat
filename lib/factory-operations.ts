/**
 * Additional, internally linked training data for PokéFactory.
 * These records are 100% fabricated and form part of the same fixed snapshot.
 */
import { DEMO_META, productionLines, type LineId } from "./factory-data.ts";

const annotate = <T extends object>(value: T) => ({ ...DEMO_META, ...value });

export const maintenanceRecords = [
  { id: "MT-401", lineId: "UB-03" as LineId, equipmentId: "EQ-UB-309", priority: "critical", status: "待處理", category: "氣密封裝", task: "檢查氣壓調節閥及封裝治具", scheduledAt: "2026-12-13 15:20", relatedAlarms: ["AL-241", "AL-242"], owner: "ENG-C03", estimatedMinutes: 35 },
  { id: "MT-402", lineId: "MB-04" as LineId, equipmentId: "EQ-MB-418", priority: "high", status: "進行中", category: "感測校正", task: "精度感測頭校準與復歸驗證", scheduledAt: "2026-12-13 13:00", relatedAlarms: ["AL-243"], owner: "ENG-D02", estimatedMinutes: 55 },
  { id: "MT-403", lineId: "GB-02" as LineId, equipmentId: "EQ-GB-205", priority: "medium", status: "已排程", category: "塗裝保養", task: "清理塗裝噴頭並測試膜厚", scheduledAt: "2026-12-14 09:30", relatedAlarms: ["AL-244"], owner: "ENG-B01", estimatedMinutes: 25 },
  { id: "MT-404", lineId: "PB-01" as LineId, equipmentId: "EQ-PB-110", priority: "low", status: "已完成", category: "預防保養", task: "外殼成型模具潤滑及治具檢點", scheduledAt: "2026-12-13 09:00", relatedAlarms: [], owner: "ENG-A03", estimatedMinutes: 20 },
  { id: "MT-405", lineId: "UB-03" as LineId, equipmentId: "EQ-UB-309", priority: "high", status: "待處理", category: "軸承檢點", task: "檢查振動值偏高的傳動軸承", scheduledAt: "2026-12-13 15:50", relatedAlarms: ["AL-242"], owner: "ENG-C04", estimatedMinutes: 30 },
] as const;

export const inventoryItems = [
  { id: "INV-01", materialLot: "MAT-RED-443", lineId: "PB-01" as LineId, material: "紅色球殼樹脂", onHand: 920, reorderPoint: 480, unit: "kg", leadTimeDays: 2, linkedWorkOrder: "WO-2026-801" },
  { id: "INV-02", materialLot: "MAT-BLUE-287", lineId: "GB-02" as LineId, material: "藍色耐磨塗料", onHand: 210, reorderPoint: 180, unit: "L", leadTimeDays: 3, linkedWorkOrder: "WO-2026-802" },
  { id: "INV-03", materialLot: "MAT-BLACK-153", lineId: "UB-03" as LineId, material: "黑色高強度外殼", onHand: 640, reorderPoint: 400, unit: "kg", leadTimeDays: 3, linkedWorkOrder: "WO-2026-803" },
  { id: "INV-04", materialLot: "MAT-SEAL-310", lineId: "UB-03" as LineId, material: "氣密 O-ring", onHand: 85, reorderPoint: 120, unit: "包", leadTimeDays: 4, linkedWorkOrder: "WO-2026-803" },
  { id: "INV-05", materialLot: "MAT-PURPLE-056", lineId: "MB-04" as LineId, material: "紫色精密球殼", onHand: 300, reorderPoint: 160, unit: "kg", leadTimeDays: 5, linkedWorkOrder: "WO-2026-804" },
  { id: "INV-06", materialLot: "MAT-SENSOR-418", lineId: "MB-04" as LineId, material: "高精度感測頭備品", onHand: 6, reorderPoint: 8, unit: "支", leadTimeDays: 7, linkedWorkOrder: "WO-2026-804" },
  { id: "INV-07", materialLot: "MAT-SPRING-110", lineId: "PB-01" as LineId, material: "閉合彈簧", onHand: 1450, reorderPoint: 700, unit: "盒", leadTimeDays: 2, linkedWorkOrder: "WO-2026-801" },
  { id: "INV-08", materialLot: "MAT-LATCH-205", lineId: "GB-02" as LineId, material: "鎖扣模組", onHand: 520, reorderPoint: 350, unit: "盒", leadTimeDays: 3, linkedWorkOrder: "WO-2026-802" },
] as const;

export const inspectionRecords = [
  { id: "QA-501", batchId: "LOT-PB-1201", lineId: "PB-01" as LineId, sampled: 200, rejected: 3, checkpoint: "球殼尺寸與表面", disposition: "通過", inspectedAt: "11:55", inspector: "QA-04" },
  { id: "QA-502", batchId: "LOT-GB-1202", lineId: "GB-02" as LineId, sampled: 200, rejected: 5, checkpoint: "塗裝膜厚與色差", disposition: "通過", inspectedAt: "12:08", inspector: "QA-09" },
  { id: "QA-503", batchId: "LOT-UB-1203", lineId: "UB-03" as LineId, sampled: 200, rejected: 12, checkpoint: "封裝氣密試驗", disposition: "待複判", inspectedAt: "13:40", inspector: "QA-11" },
  { id: "QA-504", batchId: "LOT-MB-1204", lineId: "MB-04" as LineId, sampled: 80, rejected: 2, checkpoint: "精密感測終檢", disposition: "校正後複驗", inspectedAt: "12:55", inspector: "QA-02" },
] as const;

export const handoverNotes = [
  { id: "HO-601", time: "13:55", lineId: "UB-03" as LineId, type: "品質", note: "LOT-UB-1203 氣密抽驗待複判；先核對治具壓力，再確認來料 O-ring 批次。", relatedRefs: ["AL-241", "QA-503", "MT-401"] },
  { id: "HO-602", time: "13:44", lineId: "UB-03" as LineId, type: "設備", note: "EQ-UB-309 振動持續上升；排程檢查固定座與傳動軸承。", relatedRefs: ["AL-242", "MT-405"] },
  { id: "HO-603", time: "13:10", lineId: "MB-04" as LineId, type: "保養", note: "精密感測頭校正進行中，預估產能受影響；備品庫存低於再訂點。", relatedRefs: ["AL-243", "MT-402", "INV-06"] },
  { id: "HO-604", time: "11:20", lineId: "GB-02" as LineId, type: "物料", note: "藍色塗料補料完成，仍需追蹤塗膜厚度分布。", relatedRefs: ["AL-244", "INV-02"] },
  { id: "HO-605", time: "10:00", lineId: "PB-01" as LineId, type: "製程", note: "模具檢點完成，紅白球 A 線維持穩定產出。", relatedRefs: ["MT-404"] },
] as const;

type SensorReading = {
  hour: string; temperatureC: number; vibrationMmS: number;
  sealPressureBar: number | null;
};

const hours = ["08:00", "09:00", "10:00", "11:00", "12:00", "13:00", "14:00", "15:00"];
const sensorHistory: Record<LineId, { temperature: number[]; vibration: number[]; pressure: (number | null)[] }> = {
  "PB-01": { temperature: [35.5,36.2,36.8,37.0,37.3,37.5,37.9,38.2], vibration: [1.2,1.3,1.3,1.4,1.3,1.4,1.4,1.4], pressure: Array(8).fill(null) },
  "GB-02": { temperature: [37.2,38.1,39.3,40.0,40.2,40.5,40.9,41.1], vibration: [1.4,1.5,1.6,1.7,1.7,1.8,1.8,1.8], pressure: Array(8).fill(null) },
  "UB-03": { temperature: [39.1,41.3,44.8,46.1,48.6,50.7,52.1,52.8], vibration: [1.7,1.9,2.2,2.4,2.7,3.4,3.9,4.1], pressure: [6.2,6.15,6.1,6.0,5.75,5.6,5.35,5.1] },
  "MB-04": { temperature: [33.7,34.1,34.8,35.1,35.4,35.9,36.2,36.5], vibration: [0.8,0.8,0.9,0.9,1.0,1.0,1.1,1.1], pressure: Array(8).fill(null) },
};

export function getEquipmentHistory(lineId: LineId) {
  const line = productionLines.find(item => item.id === lineId)!;
  const source = sensorHistory[lineId];
  const readings: SensorReading[] = hours.map((hour, i) => ({
    hour, temperatureC: source.temperature[i], vibrationMmS: source.vibration[i],
    sealPressureBar: source.pressure[i],
  }));
  return annotate({
    lineId, equipmentId: line.equipmentId, product: line.product, readings,
    demoThresholds: { vibrationWarningMmS: 3.5, sealPressureLowBar: 5.5 },
    note: "小時數列為預先設定的示範快照；趨勢相關不等於故障原因已獲證實。",
  });
}

export function getMaintenanceRecords(lineId?: LineId) {
  const records = maintenanceRecords.filter(item => !lineId || item.lineId === lineId);
  return annotate({ lineId: lineId ?? "ALL", count: records.length, records });
}

export function getMaterialInventory(lineId?: LineId) {
  const items = inventoryItems.filter(item => !lineId || item.lineId === lineId).map(item => ({
    ...item, status: item.onHand < item.reorderPoint ? "低於再訂點" : "正常",
  }));
  return annotate({ lineId: lineId ?? "ALL", lowStockCount: items.filter(item => item.status === "低於再訂點").length, items });
}

export function getInspectionRecords(lineId?: LineId) {
  return annotate({ lineId: lineId ?? "ALL", inspections: inspectionRecords.filter(item => !lineId || item.lineId === lineId) });
}

export function getShiftHandover(lineId?: LineId) {
  return annotate({ lineId: lineId ?? "ALL", notes: handoverNotes.filter(item => !lineId || item.lineId === lineId) });
}

export function getOperationsDashboard() {
  return {
    maintenance: maintenanceRecords,
    inventory: getMaterialInventory().items,
    inspections: inspectionRecords,
    handover: handoverNotes,
    sensorHighlights: productionLines.map(line => ({
      lineId: line.id, equipmentId: line.equipmentId,
      latestTemperatureC: line.temperatureC,
      latestVibrationMmS: line.vibrationMmS,
      vibrationWarning: line.vibrationMmS > 3.5,
    })),
    lowStockCount: getMaterialInventory().lowStockCount,
    openMaintenanceCount: maintenanceRecords.filter(record => record.status !== "已完成").length,
  };
}
