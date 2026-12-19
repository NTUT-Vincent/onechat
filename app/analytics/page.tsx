"use client";
import {useState,useEffect,useRef} from "react";
import Link from "next/link";
import {CopilotKitProvider,CopilotChat,useAgent,useConfigureSuggestions} from "@copilotkit/react-core/v2";
import {DataGrid} from "../../components/data-grid";
import {projectWorkspace,type Dataset,type Row,type Widget} from "../../lib/sql-analytics";
import type {EChartsOption} from "echarts";
import styles from "./analytics.module.css";

function Chart({widget,dataset,rows}:{widget:Widget;dataset:Dataset;rows:Row[]}){
 const host=useRef<HTMLDivElement>(null);
 const [error,setError]=useState("");
 const signature=JSON.stringify(widget.option);
 useEffect(()=>{
  let disposed=false;let cleanup=()=>{};
  setError("");
  import("echarts").then(echarts=>{
   if(disposed||!host.current)return;
   const chart=echarts.init(host.current, "dark");
   cleanup=()=>chart.dispose();
   chart.setOption({...JSON.parse(signature),backgroundColor:"transparent",tooltip:{renderMode:"richText"},dataset:{dimensions:dataset.columns.map(c=>c.name),source:rows}} as EChartsOption);
   const observer=new ResizeObserver(()=>chart.resize());observer.observe(host.current);
   cleanup=()=>{observer.disconnect();chart.dispose();};
  }).catch(()=>{if(!disposed)setError("圖表無法渲染");});
  return()=>{disposed=true;cleanup();};
 },[signature,dataset.id,rows]); // metadata is immutable for each ID
 return <section className={styles.card}><h3>{widget.title}</h3>{error&&<p role="alert">{error}</p>}<div ref={host} className={styles.chart}/></section>;
}
function DatasetView({dataset,widgets}:{dataset:Dataset;widgets:Widget[]}){
 const [rows,setRows]=useState<Row[]|null>(null),[error,setError]=useState(""),[retry,setRetry]=useState(0);
 useEffect(()=>{
  const c=new AbortController();setRows(null);setError("");
  fetch("/api/analytics/datasets/"+encodeURIComponent(dataset.id),{signal:c.signal})
   .then(r=>{if(!r.ok)throw new Error("資料載入失敗");return r.json();})
   .then(d=>{if(!c.signal.aborted)setRows(d.rows);})
   .catch(e=>{if(!c.signal.aborted)setError(e.message);});
  return()=>c.abort();
 },[dataset.id,retry]);
 return <section className={styles.dataset} data-testid="sql-dataset">
  <header><h2>{dataset.title}</h2><span>DEMO · {dataset.rowCount} 筆</span></header>
  <p className={styles.meta}>{dataset.sourceId} · {dataset.parameters.line_id} · {dataset.parameters.start_date} – {dataset.parameters.end_date}（不含）</p>
  {error?<p role="alert">{error} <button onClick={()=>setRetry(v=>v+1)}>重試</button></p>:rows===null?<p>載入 SQL 查詢結果…</p>:
   <><DataGrid title="SQL 查詢結果" columns={dataset.columns.map(c=>c.name)} rows={rows.map(r=>dataset.columns.map(c=>String(r[c.name]??"")))}/>
   <div className={styles.widgets}>{widgets.map(w=>w.type==="kpi"?<section className={styles.card} key={w.id}><h3>{w.title}</h3><strong className={styles.kpi}>{w.value??"—"} {w.unit}</strong></section>:<Chart key={w.id} widget={w} dataset={dataset} rows={rows}/>)}</div></>}
 </section>;
}
function Workspace({reset}:{reset:()=>void}){
 const {agent,isReady}=useAgent({agentId:"default"});
 const {datasets,widgets}=projectWorkspace(agent.messages);
 useConfigureSuggestions({available:"before-first-message",suggestions:[
  {title:"設備效率趨勢",message:"查詢 UB-03 2026-12-07 到 2026-12-13（含）的每日 OEE 和停機時間，畫折線圖並新增最低 OEE KPI。"},
  {title:"產線良率",message:"查詢 PB-01 2026-12-01 到 2026-12-07（含）的每日良率，畫趨勢圖，計算加權整體良率。"},
  {title:"產量比較",message:"查詢 2026-12-13 全部產線產量，用長條圖比較各產線。"}]});
 useEffect(()=>{
  if(process.env.NEXT_PUBLIC_ONECHAT_P1_TEST_HOOK!=="1"||!isReady)return;
  const host=window as Window & {__onechatSqlTest?:(messages:Parameters<typeof agent.setMessages>[0])=>void};
  host.__onechatSqlTest=messages=>agent.setMessages(messages);
  return()=>{delete host.__onechatSqlTest;};
 },[agent,isReady]);
 return <main className={"onechat dark "+styles.workspace}>
  <header className={styles.top}><Link href="/">← PokéFactory</Link><span>AI 智慧報表 / SQL POC</span><button disabled={agent.isRunning} onClick={reset}>新報表</button></header>
  <div className={styles.layout}>
   <section className={styles.chat}><h1>製造分析助理</h1><p>單一 Main Agent · 虛構 SQL 資料</p><div className={styles.chatBody}><CopilotChat/></div></section>
   <section className={styles.canvas} aria-label="Analysis canvas"><header><h1>分析工作區</h1><span className={styles.tag}>SIMULATION</span></header>
    {!datasets.length?<div className={styles.empty}><h2>尚未查詢資料</h2><p>輸入產線及日期區間。SQL 結果先以表格呈現，AI 可接續新增圖表與 KPI。</p></div>:datasets.map(d=><DatasetView key={d.id} dataset={d} widgets={widgets.filter(w=>w.datasetId===d.id)}/>)}
   </section>
  </div>
 </main>;
}
export default function AnalyticsPage(){
 const [session,setSession]=useState(0);
 return <CopilotKitProvider key={session} runtimeUrl="/api/analytics/copilotkit" enableInspector={false}><Workspace reset={()=>setSession(n=>n+1)}/></CopilotKitProvider>;
}
