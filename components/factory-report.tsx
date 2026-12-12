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
  isDemo: true; sampleDate: string; snapshotId: string; disclaimer: string;
  shift: string; plant: string; production: { planned: number; produced: number; good: number; defects: number };
  oee: number; firstPassYield: number; attainment: number;
  activeLines: number; totalLines: number; openCriticalAlarms: number; openWarnings: number;
  lines: Line[]; trend: {label: string; value: number}[];
  quality: {defects: {name: string; count: number}[]};
  alarms: Alarm[]; orders: Order[];
};

function useFactorySnapshot() {
  const [data, setData] = useState<Dashboard | null>(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [refresh, setRefresh] = useState(0);
  useEffect(() => {
    let active = true;
    setLoading(true);
    fetch("/api/factory", { cache: "no-store" })
      .then((r) => { if (!r.ok) throw new Error("資料服務未回應"); return r.json(); })
      .then((value: Dashboard) => {
        if (!active) return;
        setData(value);
        setError("");
      }).catch(() => { if (active) setError("無法載入示範工廠資料。"); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [refresh]);
  return { data, error, loading, reload: () => setRefresh((n) => n + 1) };
}

const format = (value: number) => new Intl.NumberFormat("zh-TW").format(value);
const lineStatus: Record<Line["status"], string> = {
  running: "運轉中", attention: "需關注", maintenance: "維護中",
};

export function FactoryHighlights({ onOpenReport }: { onOpenReport: () => void }) {
  const { data, error, loading } = useFactorySnapshot();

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
      <small className="factory-demo-footnote">
        {loading ? "正在讀取示範資料…" : error || "虛構數據 · 非即時 MES ／ 設備資料"}
      </small>
    </section>
  );
}

export function FactoryReportPanel({ onClose }: { onClose: () => void }) {
  const { data, loading, error, reload } = useFactorySnapshot();
  const [tab, setTab] = useState<"production" | "quality" | "orders">("production");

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
        {error && <p role="alert" className="factory-report-state"><AlertTriangle size={18} /> {error}</p>}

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
