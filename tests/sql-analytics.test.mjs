import test from "node:test";
import assert from "node:assert/strict";
import {executeSql,getDataset,metric,validateChart,projectWorkspace,event} from "../lib/sql-analytics.ts";
const p={sql_id:"daily_quality",start_date:"2026-12-01",end_date:"2026-12-04",line_id:"ALL"};
test("SQL parameters, deterministic overlap, counts and yield",()=>{
 const d=executeSql(p);assert.equal(d.rows.length,12);assert.deepEqual(getDataset(d.metadata.id),d);
 const one=executeSql({...p,line_id:"UB-03",start_date:"2026-12-02",end_date:"2026-12-03"});
 assert.deepEqual(one.rows,d.rows.filter(r=>r.LINE_ID==="UB-03"&&r.REPORT_DATE==="2026-12-02"));
 for(const r of d.rows){assert.equal(r.GOOD+r.DEFECTS,r.PRODUCED);assert.equal(r.YIELD_RATE,Math.round(10000*r.GOOD/r.PRODUCED)/100);}
 assert.equal(metric(d.metadata.id,"YIELD_RATE","weighted_yield").value,Math.round(10000*d.rows.reduce((s,r)=>s+r.GOOD,0)/d.rows.reduce((s,r)=>s+r.PRODUCED,0))/100);
});
test("invalid params and aggregation rejected",()=>{
 for(const patch of [{sql_id:"DROP TABLE"},{line_id:"' OR 1=1"},{start_date:"2026-02-30"},{end_date:"2026-12-01"},{end_date:"2027-12-01"}])assert.throws(()=>executeSql({...p,...patch}));
 assert.throws(()=>metric(executeSql({...p,sql_id:"equipment_oee"}).metadata.id,"OEE","mean"));
});
test("replay successful tool results; table first, chart add/update/remove",()=>{
 const id=executeSql({...p,line_id:"UB-03"}).metadata.id;
 const opt={xAxis:{type:"category"},yAxis:{type:"value"},series:[{type:"line",encode:{x:"REPORT_DATE",y:"YIELD_RATE"}}]};
 assert.throws(()=>validateChart(id,{...opt,dataset:{source:[]}}));
 assert.throws(()=>validateChart(id,{...opt,series:[{type:"line",encode:{x:"REPORT_DATE",y:"FAKE"}}]}));
 const tool=v=>({role:"tool",content:JSON.stringify(v)});
 const d=tool(event({kind:"dataset_ready",datasetId:id}));
 const w=tool(event({kind:"add_widget",widget:{id:"w",datasetId:id,title:"Yield",type:"chart",option:opt}}));
 assert.equal(projectWorkspace([{role:"assistant",content:d.content}]).datasets.length,0);
 assert.equal(projectWorkspace([d]).datasets.length,1);assert.equal(projectWorkspace([d]).widgets.length,0);
 assert.equal(projectWorkspace([d,w]).widgets.length,1);
 const bar={...opt,series:[{...opt.series[0],type:"bar"}]};
 const u=tool(event({kind:"update_chart",widgetId:"w",datasetId:id,option:bar}));
 assert.deepEqual(projectWorkspace([d,w,u]).widgets[0].option,bar);
 assert.equal(projectWorkspace([d,w,u,tool(event({kind:"remove_widget",widgetId:"w"}))]).widgets.length,0);
 assert.equal(projectWorkspace([d,d]).datasets.length,1);
});
