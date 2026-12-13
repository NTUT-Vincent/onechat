/**
 * Fictional Poké Ball assembly-plant dataset.
 * All values are deterministic, read-only, and explicitly simulated.
 * No live equipment, production system, or Pokémon service is connected.
 */
export const DEMO_META = {
  isDemo: true,
  source: "Poké Ball Factory / Synthetic MES",
  snapshotId: "SIM-2026-12-13-SHIFT-A",
  sampleDate: "2026-12-13",
  shift: "A 班 08:00–16:00",
  timezone: "Asia/Taipei",
  disclaimer: "全部資料均為虛構示範，不代表真實製造現場或即時數據。",
} as const;

export type LineId = "PB-01" | "GB-02" | "UB-03" | "MB-04";
export type Severity = "critical" | "warning" | "info";
export type LineStatus = "running" | "maintenance" | "attention";

export type ProductionLine = {
  id: LineId;
  name: string;
  product: string;
  station: string;
  status: LineStatus;
  equipmentId: string;
  planned: number;
  produced: number;
  good: number;
  defects: number;
  oee: number;
  availability: number;
  performance: number;
  yieldRate: number;
  cycleSeconds: number;
  temperatureC: number;
  vibrationMmS: number;
};

const rawLines = [
  { id: "PB-01", name: "紅白球 A 線", product: "Poké Ball", station: "外殼成型／封裝", status: "running", equipmentId: "EQ-PB-110", planned: 3200, produced: 3060, good: 2999, oee: 92.1, availability: 97.2, performance: 96.0, cycleSeconds: 9.4, temperatureC: 38.2, vibrationMmS: 1.4 },
  { id: "GB-02", name: "超級球 B 線", product: "Great Ball", station: "雙色塗裝／射出", status: "running", equipmentId: "EQ-GB-205", planned: 2800, produced: 2632, good: 2553, oee: 88.6, availability: 94.3, performance: 96.7, cycleSeconds: 10.2, temperatureC: 41.1, vibrationMmS: 1.8 },
  { id: "UB-03", name: "高級球 C 線", product: "Ultra Ball", station: "鎖扣組裝／氣密", status: "attention", equipmentId: "EQ-UB-309", planned: 2400, produced: 2100, good: 1995, oee: 78.4, availability: 87.2, performance: 94.2, cycleSeconds: 12.6, temperatureC: 52.8, vibrationMmS: 4.1 },
  { id: "MB-04", name: "大師球 D 線", product: "Master Ball", station: "精密校準／終檢", status: "maintenance", equipmentId: "EQ-MB-418", planned: 1200, produced: 850, good: 837, oee: 68.9, availability: 76.8, performance: 95.2, cycleSeconds: 18.5, temperatureC: 36.5, vibrationMmS: 1.1 },
] as const;

export const productionLines: ProductionLine[] = rawLines.map((line) => ({
  ...line,
  defects: line.produced - line.good,
  yieldRate: Number((100 * line.good / line.produced).toFixed(2)),
}));

export const alarms: {
  id: string; lineId: LineId; equipmentId: string; severity: Severity;
  code: string; message: string; detectedAt: string; state: "open" | "investigating";
  recommendation: string;
}[] = [
  { id: "AL-241", lineId: "UB-03", equipmentId: "EQ-UB-309", severity: "critical", code: "SEAL-PRESSURE-LOW", message: "氣密封裝壓力異常，可能提高密封不良率", detectedAt: "13:42", state: "investigating", recommendation: "檢查封裝治具壓力曲線與氣壓調節閥；必要時安排停線複檢。" },
  { id: "AL-242", lineId: "UB-03", equipmentId: "EQ-UB-309", severity: "warning", code: "VIBRATION-HIGH", message: "封裝設備振動 4.1 mm/s 超過示範警戒值 3.5", detectedAt: "13:25", state: "open", recommendation: "檢視軸承、傳動皮帶及治具固定狀態。" },
  { id: "AL-243", lineId: "MB-04", equipmentId: "EQ-MB-418", severity: "warning", code: "CALIBRATION", message: "高精度感測頭正在校正，產線暫時降速", detectedAt: "12:58", state: "investigating", recommendation: "確認校正結果後再恢復滿載。" },
  { id: "AL-244", lineId: "GB-02", equipmentId: "EQ-GB-205", severity: "info", code: "PAINT-REFILL", message: "塗裝桶已完成補料", detectedAt: "11:16", state: "open", recommendation: "持續監控上漆厚度。" },
];

export const defectCategories = [
  { name: "封裝氣密", count: 103, lineId: "UB-03" as LineId },
  { name: "塗裝色差", count: 64, lineId: "GB-02" as LineId },
  { name: "球殼刮傷", count: 47, lineId: "PB-01" as LineId },
  { name: "閉合扣件", count: 31, lineId: "UB-03" as LineId },
  { name: "終檢校準", count: 13, lineId: "MB-04" as LineId },
];

export const batches = [
  { id: "LOT-PB-1201", lineId: "PB-01" as LineId, product: "Poké Ball", qty: 1480, good: 1448, stage: "已入庫", startedAt: "08:10", completedAt: "11:54", materialLot: "MAT-RED-443", inspector: "QA-04" },
  { id: "LOT-GB-1202", lineId: "GB-02" as LineId, product: "Great Ball", qty: 1240, good: 1205, stage: "已入庫", startedAt: "08:25", completedAt: "12:05", materialLot: "MAT-BLUE-287", inspector: "QA-09" },
  { id: "LOT-UB-1203", lineId: "UB-03" as LineId, product: "Ultra Ball", qty: 1050, good: 997, stage: "待品質複判", startedAt: "09:02", completedAt: null, materialLot: "MAT-BLACK-153", inspector: "QA-11" },
  { id: "LOT-MB-1204", lineId: "MB-04" as LineId, product: "Master Ball", qty: 430, good: 422, stage: "校正中", startedAt: "10:12", completedAt: null, materialLot: "MAT-PURPLE-056", inspector: "QA-02" },
];

export const orders = [
  { id: "WO-2026-801", product: "Poké Ball", quantity: 12000, completed: 10180, dueDate: "2026-12-15", status: "on-track" },
  { id: "WO-2026-802", product: "Great Ball", quantity: 8000, completed: 6910, dueDate: "2026-12-16", status: "on-track" },
  { id: "WO-2026-803", product: "Ultra Ball", quantity: 7500, completed: 5240, dueDate: "2026-12-15", status: "at-risk" },
  { id: "WO-2026-804", product: "Master Ball", quantity: 2500, completed: 1715, dueDate: "2026-12-17", status: "at-risk" },
];

const dayLabels = ["12/07", "12/08", "12/09", "12/10", "12/11", "12/12", "12/13"];
const lineDaily: Record<LineId, number[]> = {
  "PB-01": [2880, 2940, 3010, 2965, 3050, 3005, 3060],
  "GB-02": [2485, 2510, 2548, 2560, 2590, 2640, 2632],
  "UB-03": [2290, 2250, 2210, 2230, 2185, 2140, 2100],
  "MB-04": [1020, 980, 1010, 930, 910, 880, 850],
};

const annotate = <T extends object>(data: T) => ({ ...DEMO_META, ...data });

export function getFactoryOverview() {
  const totals = productionLines.reduce((acc, line) => ({
    planned: acc.planned + line.planned,
    produced: acc.produced + line.produced,
    good: acc.good + line.good,
    defects: acc.defects + line.defects,
  }), { planned: 0, produced: 0, good: 0, defects: 0 });
  return annotate({
    plant: "神奇寶貝球製造工廠",
    plantCode: "POKE-PLANT-01",
    production: totals,
    oee: Number((productionLines.reduce((sum, l) => sum + l.oee * l.planned, 0) / totals.planned).toFixed(1)),
    firstPassYield: Number((totals.good * 100 / totals.produced).toFixed(2)),
    attainment: Number((totals.produced * 100 / totals.planned).toFixed(2)),
    activeLines: productionLines.filter(l => l.status === "running").length,
    totalLines: productionLines.length,
    openCriticalAlarms: alarms.filter(a => a.severity === "critical").length,
    openWarnings: alarms.filter(a => a.severity === "warning").length,
    lines: productionLines,
  });
}

export function getLineDetail(lineId: LineId) {
  const line = productionLines.find(item => item.id === lineId)!;
  return annotate({
    line,
    alarms: alarms.filter(alarm => alarm.lineId === lineId),
    batches: batches.filter(batch => batch.lineId === lineId),
    dailyTrend: dayLabels.map((label, index) => ({ label, value: lineDaily[lineId][index] })),
  });
}

export function getTrend(lineId?: LineId, period: "daily" | "hourly" = "daily") {
  if (period === "hourly") {
    const hourLabels = ["08:00","09:00","10:00","11:00","12:00","13:00","14:00","15:00"];
    const shift = lineId ? (productionLines.find(l => l.id === lineId)!.produced) : getFactoryOverview().production.produced;
    const shares = [0.115, 0.132, 0.124, 0.130, 0.102, 0.133, 0.140];
    // Round each earlier hour individually. Assign the exact remainder to
    // the final hour so hourly output ALWAYS reconciles to the shift total.
    const hourly = shares.map(share => Math.round(shift * share));
    hourly.push(shift - hourly.reduce((sum, count) => sum + count, 0));
    return annotate({
      period,
      lineId: lineId ?? "ALL",
      unit: "顆／時",
      points: hourLabels.map((label, i) => ({ label, value: hourly[i] })),
    });
  }
  return annotate({
    period,
    lineId: lineId ?? "ALL",
    unit: "顆／班",
    points: dayLabels.map((label, index) => ({
      label,
      value: lineId ? lineDaily[lineId][index] : Object.values(lineDaily).reduce((sum, values) => sum + values[index], 0),
    })),
  });
}

export function getQualityReport(lineId?: LineId) {
  const selected = lineId ? productionLines.filter(l => l.id === lineId) : productionLines;
  const produced = selected.reduce((s,l)=>s+l.produced,0);
  const good = selected.reduce((s,l)=>s+l.good,0);
  return annotate({
    lineId: lineId ?? "ALL",
    produced, good,
    rejects: produced - good,
    firstPassYield: Number((100*good/produced).toFixed(2)),
    defects: defectCategories.filter(d => !lineId || d.lineId === lineId),
    note: "缺陷分類來自另一份模擬抽驗報表，與各線全部不良數並非一對一對帳，請勿自行加總代替 rejects。",
  });
}

export function listAlarms(severity: Severity | "all" = "all") {
  return annotate({ severity, alarms: alarms.filter(a => severity==="all"||a.severity===severity) });
}

export function listOrders() { return annotate({ orders }); }

export function traceBatch(batchId: string) {
  const batch = batches.find(b => b.id.toUpperCase()===batchId.trim().toUpperCase());
  return annotate({ batch: batch ?? null, found: Boolean(batch), availableIds: batch ? undefined : batches.map(b=>b.id) });
}

export function getDashboard() {
  return {
    ...getFactoryOverview(),
    trend: getTrend().points,
    quality: getQualityReport(),
    alarms,
    orders,
    batches,
  };
}
