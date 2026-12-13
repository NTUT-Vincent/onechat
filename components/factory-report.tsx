"use client";

import { useEffect, useState } from "react";
import { Activity, AlertTriangle, BarChart3, CheckCircle2, Factory, RefreshCw, X } from "lucide-react";
import { BarChart, LineChart } from "./interactive-chart";
import { DataGrid } from "./data-grid";

type Line = {
  id: string; name: string; product: string; station: string;
  status: "running" | "attention" | "maintenance";
  equipmentId: string; planned: number; produced: number; good: number;
  defects: number; oee: number; yieldRate: number; cycleSeconds: number;
  temperatureC: number; vibrationMmS: number;
};
type Alarm = {
  id: string; lineId: string; equipmentId: string; severity: string;
  message: string; detectedAt: string; recommendation: string;
};
type Order = { id: string; product: string; quantity: number; completed: number; dueDate: string; status: string };
type Dashboard = {
  operations: {
    maintenance: { id: string; lineId: string; equipmentId: string; priority: string; status: string; category: string; task: string; scheduledAt: string; relatedAlarms: string[]; owner: string; estimatedMinutes: number }[];
    inventory: { id: string; lineId: string; materialLot: string; material: string; onHand: number; reorderPoint: number; unit: string; leadTimeDays: number; linkedWorkOrder: string; status: string }[];
    inspections: { id: string; lineId: string; batchId: string; sampled: number; rejected: number; checkpoint: string; disposition: string; inspectedAt: string; inspector: string }[];
    handover: { id: string; time: string; lineId: string; type: string; note: string; relatedRefs: string[] }[];
    sensorHighlights: { lineId: string; equipmentId: string; latestTemperatureC: number; latestVibrationMmS: number; vibrationWarning: boolean }[];
    lowStockCount: number;
    openMaintenanceCount: number;
  };
  isDemo: true; sampleDate: string; snapshotId: string; disclaimer: string;
  shift: string; plant: string; production: { planned: number; produced: number; good: number; defects: number };
  oee: number; firstPassYield: number; attainment: number;
  activeLines: number; totalLines: number; openCriticalAlarms: number; openWarnings: number;
  lines: Line[]; trend: {label: string; value: number}[];
  quality: {defects: {name: string; count: number}[]};
  alarms: Alarm[]; orders: Order[];
};

function isValidDemo(value: unknown): value is Dashboard {
  if (typeof value !== "object" || value === null) return false;
  const item = value as Partial<Dashboard>;
  return item.isDemo === true &&
    typeof item.snapshotId === "string" &&
    Array.isArray(item.lines) && Array.isArray(item.trend) &&
    Array.isArray(item.alarms) && Array.isArray(item.orders) &&
    Array.isArray(item.quality?.defects) &&
    typeof item.production?.produced === "number" &&
    typeof item.oee === "number" &&
    typeof item.firstPassYield === "number" &&
    Array.isArray(item.operations?.maintenance) &&
    Array.isArray(item.operations?.inventory) &&
    Array.isArray(item.operations?.inspections) &&
    Array.isArray(item.operations?.handover);
}

function useFactorySnapshot() {
  const [data, setData] = useState<Dashboard | null>(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [refresh, setRefresh] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    let active = true;
    const timeout = window.setTimeout(() => controller.abort(), 10000);
    setLoading(true);
    setError("");

    fetch("/api/factory", { cache: "no-store", signal: controller.signal })
      .then((response) => {
        if (!response.ok) throw new Error("資料服務回應異常 (HTTP " + response.status + ")");
        return response.json();
      })
      .then((value: unknown) => {
        if (!isValidDemo(value)) throw new Error("資料格式不符合示範工廠規格");
        if (active) setData(value);
      })
      .catch((cause: unknown) => {
        if (!active) return;
        setData(null);
        setError(controller.signal.aborted
          ? "載入示範資料逾時，請重新整理資料。"
          : cause instanceof Error ? cause.message : "無法載入示範工廠資料。");
      })
      .finally(() => {
        window.clearTimeout(timeout);
        if (active) setLoading(false);
      });

    return () => {
      active = false;
      window.clearTimeout(timeout);
      controller.abort();
    };
  }, [refresh]);

  return { data, error, loading, reload: () => setRefresh((n) => n + 1) };
}

const format = (value: number) => new Intl.NumberFormat("zh-TW").format(value);
const lineStatus: Record<Line["status"], string> = {
  running: "運轉中", attention: "需關注", maintenance: "維護中",
};

export function FactoryHighlights({ onOpenReport }: { onOpenReport: () => void }) {
  const { data, error, loading, reload } = useFactorySnapshot();

  return (
    <section className="factory-highlight" aria-label="示範工廠概況">
      <div className="factory-highlight-top">
        <span className="factory-mock-label"><span className="factory-sim-dot" /> SIMULATED FACTORY · DEMO</span>
        <button type="button" className="factory-report-link" onClick={onOpenReport}>
          <BarChart3 size={15} /> 開啟智慧報表 →
        </button>
      </div>
      <div className="factory-kpi-grid">
        {[
          {label:"班別產量",value:data ? format(data.production.produced)+" 顆" : "—",hint:"累積產出"},
          {label:"設備 OEE",value:data ? data.oee.toFixed(1)+"%" : "—",hint:"產線加權"},
          {label:"一次良率",value:data ? data.firstPassYield.toFixed(2)+"%" : "—",hint:"FPY"},
          {label:"異常警報",value:data ? String(data.openCriticalAlarms + data.openWarnings)+" 件" : "—",hint:"需留意",alert:true},
        ].map((metric) => (
          <div className="factory-kpi-tile" key={metric.label}>
            <span>{metric.label}</span>
            <strong className={metric.alert ? "factory-alert-value" : ""}>{metric.value}</strong>
            <small>{metric.hint}</small>
          </div>
        ))}
      </div>
      <div className="factory-highlight-foot">
        <small className="factory-demo-footnote">
          {loading ? "正在讀取示範資料…" : error || "虛構數據 · 非即時 MES ／ 設備資料"}
        </small>
        {error && <button type="button" className="factory-retry" onClick={reload}>重新讀取</button>}
      </div>
    </section>
  );
}

export function FactoryReportPanel({ onClose }: { onClose: () => void }) {
  const { data, loading, error, reload } = useFactorySnapshot();
  const [tab, setTab] = useState<"production" | "quality" | "equipment" | "materials" | "orders">("production");

  return (
    <aside className="factory-report-panel" aria-label="智慧製造報表">
      <header className="factory-report-header">
        <div className="factory-report-heading">
          <span className="factory-ball factory-ball--tiny" aria-hidden="true" />
          <div><strong>智慧製造戰情室</strong><small>POKE-PLANT-01 · SIMULATION</small></div>
        </div>
        <div className="factory-report-actions">
          <button type="button" className="icon-button" aria-label="重新讀取示範資料" title="重新讀取" onClick={reload}>
            <RefreshCw size={16} />
          </button>
          <button type="button" className="icon-button" aria-label="關閉智慧報表" onClick={onClose}><X size={18} /></button>
        </div>
      </header>

      <div className="factory-report-body">
        <div className="factory-report-intro">
          <span className="factory-mock-label">DEMO / 非真實資料</span>
          <h2>神奇寶貝球製造工廠</h2>
          <p>每一顆球的生產、良率與設備狀態，都能被量化與追蹤。</p>
          {data && <small>示範快照 {data.sampleDate} · {data.shift}</small>}
        </div>

        {loading && !data && <p className="factory-report-state"><Activity size={18} /> 正在讀取示範製造資料…</p>}
        {error && <div role="alert" className="factory-report-state"><AlertTriangle size={18} /> {error} <button type="button" className="secondary-button" onClick={reload}>重試</button></div>}

        {data && (
          <>
            <div className="factory-mini-kpis">
              <div><small>產量</small><strong>{format(data.production.produced)}</strong><span> / {format(data.production.planned)} 顆</span></div>
              <div><small>OEE</small><strong>{data.oee.toFixed(1)}%</strong><span>製程綜合效率</span></div>
              <div><small>FPY</small><strong>{data.firstPassYield.toFixed(2)}%</strong><span>一次良率</span></div>
            </div>

            <div className="factory-report-tabs" role="tablist" aria-label="報表類型">
              {[
                {id:"production",label:"生產效能"},
                {id:"quality",label:"品質分析"},
                {id:"equipment",label:"設備健康"},
                {id:"materials",label:"物料庫存"},
                {id:"orders",label:"工單進度"},
              ].map(({id,label}) => (
                <button key={id} type="button" role="tab" aria-selected={tab===id}
                  className={tab===id?"active":""} onClick={()=>setTab(id as typeof tab)}>{label}</button>
              ))}
            </div>

            {tab === "production" && (
              <div className="factory-report-sections">
                <LineChart title="近 7 班產量趨勢" points={data.trend} unit="顆" />
                <BarChart title="各產線 OEE 比較" items={data.lines.map(l=>({label:l.id,value:l.oee}))} />
                <DataGrid title="產線即時盤點（示範快照）"
                  columns={["產線","產品","狀態","計畫","產量","良品","OEE","良率"]}
                  rows={data.lines.map(l=>[l.id,l.product,lineStatus[l.status],format(l.planned),format(l.produced),format(l.good),l.oee+"%",l.yieldRate+"%"])} />
                <h3 className="factory-section-title">製造設備</h3>
                <div className="factory-line-list">
                  {data.lines.map(line=>(
                    <article className="factory-line-card" key={line.id}>
                      <div><strong>{line.id} · {line.name}</strong><small>{line.station} ／ {line.equipmentId}</small></div>
                      <span className={"factory-status factory-status--"+line.status}>{lineStatus[line.status]}</span>
                      <div className="factory-line-stats">
                        <span>溫度 {line.temperatureC}°C</span><span>振動 {line.vibrationMmS} mm/s</span><span>Cycle {line.cycleSeconds}s</span>
                      </div>
                    </article>
                  ))}
                </div>
              </div>
            )}

            {tab === "quality" && (
              <div className="factory-report-sections">
                <BarChart title="不良原因 Pareto（示範）"
                  items={data.quality.defects.map(d=>({label:d.name,value:d.count}))} />
                <p className="factory-note">示範缺陷分類資料；不同產線不良類型僅供分析情境演練。</p>
                <h3 className="factory-section-title">設備異常事件</h3>
                {data.alarms.map(alarm=>(
                  <article className="factory-alarm" key={alarm.id}>
                    <div><span className={"factory-severity factory-severity--"+alarm.severity}>{alarm.severity.toUpperCase()}</span>
                      <small>{alarm.id} · {alarm.lineId} · {alarm.detectedAt}</small></div>
                    <strong>{alarm.message}</strong>
                    <p>{alarm.recommendation}</p>
                  </article>
                ))}
                <h3 className="factory-section-title">品質抽驗紀錄</h3>
                <DataGrid title="批次 QA 抽驗"
                  columns={["檢驗單","批次","產線","檢驗項目","抽驗","不良","結果"]}
                  rows={data.operations.inspections.map(item => [
                    item.id, item.batchId, item.lineId, item.checkpoint,
                    String(item.sampled), String(item.rejected), item.disposition,
                  ])} />
              </div>
            )}

            {tab === "equipment" && (
              <div className="factory-report-sections">
                <div className="factory-ops-summary">
                  <span>設備保養待完成 <strong>{data.operations.openMaintenanceCount}</strong></span>
                  <span>振動超過示範警戒值 <strong>{data.operations.sensorHighlights.filter(item => item.vibrationWarning).length}</strong></span>
                </div>
                <BarChart title="設備振動比較（mm/s，模擬）"
                  items={data.operations.sensorHighlights.map(item => ({ label: item.lineId, value: item.latestVibrationMmS }))} />
                <DataGrid title="設備維護工單"
                  columns={["維護單","產線","類型","狀態","優先級","預定時間","對應告警"]}
                  rows={data.operations.maintenance.map(item => [
                    item.id, item.lineId, item.category, item.status,
                    item.priority, item.scheduledAt, item.relatedAlarms.join(", ") || "—",
                  ])} />
                <h3 className="factory-section-title">班別交接紀錄</h3>
                {data.operations.handover.map(item => (
                  <article className="factory-alarm" key={item.id}>
                    <div><span className="factory-severity factory-severity--info">{item.type}</span>
                      <small>{item.time} · {item.lineId} · {item.relatedRefs.join(", ")}</small></div>
                    <strong>{item.note}</strong>
                  </article>
                ))}
                <p className="factory-note">設備歷程可由 Agent 呼叫 factory_get_equipment_history 查詢 8 小時感測快照。</p>
              </div>
            )}

            {tab === "materials" && (
              <div className="factory-report-sections">
                <div className="factory-ops-summary">
                  <span>低於再訂點 <strong>{data.operations.lowStockCount} 項</strong></span>
                  <span>物料批次 <strong>{data.operations.inventory.length} 筆</strong></span>
                </div>
                <DataGrid title="材料庫存與補料風險"
                  columns={["批號","產線","物料","現有量","再訂點","單位","提前期(天)","狀態"]}
                  rows={data.operations.inventory.map(item => [
                    item.materialLot, item.lineId, item.material,
                    String(item.onHand), String(item.reorderPoint), item.unit,
                    String(item.leadTimeDays), item.status,
                  ])} />
                <h3 className="factory-section-title">需要留意的材料</h3>
                {data.operations.inventory.filter(item => item.status === "低於再訂點").map(item => (
                  <article className="factory-alarm" key={item.id}>
                    <div><span className="factory-severity factory-severity--warning">LOW STOCK</span>
                      <small>{item.lineId} · {item.linkedWorkOrder}</small></div>
                    <strong>{item.material} · {item.materialLot}</strong>
                    <p>現有 {item.onHand} {item.unit}／再訂點 {item.reorderPoint} {item.unit}，示範補貨提前期 {item.leadTimeDays} 天。</p>
                  </article>
                ))}
              </div>
            )}

            {tab === "orders" && (
              <div className="factory-report-sections">
                <DataGrid title="生產工單"
                  columns={["工單","產品","需求","完成","交期","風險"]}
                  rows={data.orders.map(o=>[o.id,o.product,format(o.quantity),format(o.completed),o.dueDate,o.status==="at-risk"?"交期風險":"正常"])} />
                {data.orders.map(order=>(
                  <div className="factory-order-progress" key={order.id}>
                    <div><strong>{order.product}</strong><span>{Math.round(order.completed/order.quantity*100)}% · {order.id}</span></div>
                    <progress value={order.completed} max={order.quantity}>{Math.round(order.completed/order.quantity*100)}%</progress>
                  </div>
                ))}
                <div className="factory-report-state"><CheckCircle2 size={16} /> 所有工單與交期均為預設模擬資料</div>
              </div>
            )}
          </>
        )}
      </div>
    </aside>
  );
}
