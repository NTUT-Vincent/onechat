/** Stateless, deterministic, synthetic SQL registry. No live database or arbitrary SQL execution. */
export const LINES = ["PB-01","GB-02","UB-03","MB-04"] as const;
export const SQL_IDS = ["daily_production","daily_quality","equipment_oee"] as const;
export type SqlId = typeof SQL_IDS[number];
export type Line = "ALL" | typeof LINES[number];
export type Params = {sql_id:SqlId;start_date:string;end_date:string;line_id:Line};
export type Row = Record<string,string|number>;
export type Column = {name:string;type:"number"|"string"|"date";unit?:string;operations:string[]};
const where = " WHERE REPORT_DATE >= :start_date AND REPORT_DATE < :end_date AND (:line_id = 'ALL' OR LINE_ID = :line_id)";
const numeric = (name:string,unit:string,operations=["sum","min","max","mean"]):Column=>({name,type:"number",unit,operations});
const day:Column={name:"REPORT_DATE",type:"date",operations:[]};
const line:Column={name:"LINE_ID",type:"string",operations:[]};
const counts=[numeric("PRODUCED","顆"),numeric("GOOD","顆"),numeric("DEFECTS","顆")];
export const REGISTRY:Record<SqlId,{title:string;description:string;sql:string;columns:Column[]}>={
 daily_production:{title:"每日產量",description:"每線每日產量、良品、不良品",sql:"SELECT REPORT_DATE, LINE_ID, PRODUCED, GOOD, DEFECTS FROM DEMO_DAILY"+where,columns:[day,line,...counts]},
 daily_quality:{title:"每日良率",description:"每線每日品質；整體良率使用 GOOD / PRODUCED，不可直接平均",sql:"SELECT REPORT_DATE, LINE_ID, PRODUCED, GOOD, DEFECTS, YIELD_RATE FROM DEMO_DAILY"+where,columns:[day,line,...counts,numeric("YIELD_RATE","%",["min","max","weighted_yield"])]},
 equipment_oee:{title:"設備效率",description:"每線每日設備效率與停機分鐘；OEE 不可直接加總或平均",sql:"SELECT REPORT_DATE, LINE_ID, EQUIPMENT_ID, OEE, DOWNTIME_MINUTES FROM DEMO_DAILY"+where,columns:[day,line,{name:"EQUIPMENT_ID",type:"string",operations:[]},numeric("OEE","%",["min","max"]),numeric("DOWNTIME_MINUTES","min")]}
};
export function listSql(){return SQL_IDS.map(sql_id=>({sql_id,...REGISTRY[sql_id],parameters:{start_date:"YYYY-MM-DD inclusive",end_date:"YYYY-MM-DD exclusive, 1–90 days",line_id:"ALL or "+LINES.join(", ")}}));}
const DAY=86400000;
function time(value:string){
 if(typeof value!=="string"||!/^\d{4}-\d{2}-\d{2}$/.test(value)) throw new Error("日期須為 YYYY-MM-DD");
 const n=Date.parse(value+"T00:00:00Z");
 if(!Number.isFinite(n)||new Date(n).toISOString().slice(0,10)!==value)throw new Error("無效日期");
 return n;
}
export function validateParams(p:Params){
 if(!SQL_IDS.includes(p.sql_id))throw new Error("Unknown registered SQL ID");
 if(p.line_id!=="ALL"&&!LINES.includes(p.line_id))throw new Error("Unknown line ID");
 const start=time(p.start_date),end=time(p.end_date);
 if(end<=start||(end-start)/DAY>90)throw new Error("日期區間須為 1–90 天，end_date 不含當日");
 return {start,end};
}
function hash(value:string){let h=2166136261;for(let i=0;i<value.length;i++)h=Math.imul(h^value.charCodeAt(i),16777619);return h>>>0;}
const base=[[3000,96,92],[2600,95,89],[2150,91,78],[900,97,69]];
export function executeSql(p:Params){
 const {start,end}=validateParams(p), def=REGISTRY[p.sql_id];
 const id=[p.sql_id,p.start_date,p.end_date,p.line_id].join("~");
 const rows:Row[]=[];
 for(let date=start;date<end;date+=DAY){
  const reportDate=new Date(date).toISOString().slice(0,10);
  for(const [i,lineId] of LINES.entries()){
   if(p.line_id!=="ALL"&&p.line_id!==lineId)continue;
   const h=hash(reportDate+":"+lineId),[prod,yieldBase,oeeBase]=base[i];
   const produced=prod+h%301-150,good=Math.round(produced*(yieldBase+((h>>>8)%41-20)/10)/100);
   const oee=Math.round((oeeBase+((h>>>16)%81-40)/10)*10)/10;
   const raw:Row={REPORT_DATE:reportDate,LINE_ID:lineId,EQUIPMENT_ID:"EQ-"+lineId,PRODUCED:produced,GOOD:good,DEFECTS:produced-good,YIELD_RATE:Math.round(10000*good/produced)/100,OEE:oee,DOWNTIME_MINUTES:Math.round((100-oee)*4+(h>>>24)%21)};
   rows.push(Object.fromEntries(def.columns.map(c=>[c.name,raw[c.name]])));
  }
 }
 return {metadata:{id,title:def.title,sourceId:p.sql_id,parameters:p,columns:def.columns,rowCount:rows.length,isDemo:true as const},rows};
}
export type Dataset=ReturnType<typeof executeSql>["metadata"];
export function getDataset(id:string){
 if(typeof id!=="string"||id.length>100)throw new Error("Invalid dataset ID");
 const [sql_id,start_date,end_date,line_id,...extra]=id.split("~");
 if(extra.length||!line_id)throw new Error("Invalid dataset ID");
 return executeSql({sql_id:sql_id as SqlId,start_date,end_date,line_id:line_id as Line});
}
export function metric(id:string,column:string,operation:string){
 const {metadata,rows}=getDataset(id),c=metadata.columns.find(c=>c.name===column);
 if(!c?.operations.includes(operation))throw new Error("Unsupported metric or aggregation");
 const values=rows.map(r=>Number(r[column]));
 let value:number;
 if(operation==="weighted_yield")value=100*rows.reduce((s,r)=>s+Number(r.GOOD),0)/rows.reduce((s,r)=>s+Number(r.PRODUCED),0);
 else if(operation==="min")value=Math.min(...values);
 else if(operation==="max")value=Math.max(...values);
 else if(operation==="sum")value=values.reduce((s,v)=>s+v,0);
 else value=values.reduce((s,v)=>s+v,0)/values.length;
 return {value:Math.round(value*100)/100,unit:c.unit,column,operation};
}
export function inspectDataset(id:string){
 const {metadata,rows}=getDataset(id);
 return {...metadata,preview:rows.slice(0,5),statistics:Object.fromEntries(metadata.columns.filter(c=>c.operations.length).map(c=>[c.name,Object.fromEntries(c.operations.map(op=>[op,metric(id,c.name,op).value]))]))};
}
type Obj=Record<string,unknown>;
const obj=(x:unknown):x is Obj=>!!x&&typeof x==="object"&&!Array.isArray(x);
const only=(x:Obj,keys:string[])=>Object.keys(x).every(k=>keys.includes(k));
export function validateChart(id:string,option:unknown):Obj{
 const {metadata}=getDataset(id);
 if(!obj(option)||!only(option,["xAxis","yAxis","series"])||!Array.isArray(option.series)||option.series.length<1||option.series.length>6)throw new Error("Invalid chart option");
 for(const k of ["xAxis","yAxis"]){
  const a=option[k];if(a===undefined)continue;
  if(!obj(a)||!only(a,["type","name"])||!["category","value","time"].includes(String(a.type))||(a.name!==undefined&&typeof a.name!=="string"))throw new Error("Invalid axis");
 }
 const cols=new Map(metadata.columns.map(c=>[c.name,c.type]));
 for(const s of option.series){
  if(!obj(s)||!only(s,["type","name","encode"])||!["line","bar","scatter","pie"].includes(String(s.type))||(s.name!==undefined&&typeof s.name!=="string")||!obj(s.encode))throw new Error("Invalid series");
  const pie=s.type==="pie",enc=s.encode,keys=pie?["itemName","value"]:["x","y"];
  if(!only(enc,keys)||keys.some(k=>typeof enc[k]!=="string"||!cols.has(String(enc[k]))))throw new Error("Unknown encoding");
  if(cols.get(String(enc[pie?"value":"y"]))!=="number")throw new Error("Y/value must be numeric");
  if(!pie&&(!option.xAxis||!option.yAxis))throw new Error("Axes required");
  if(s.type==="scatter"&&cols.get(String(enc.x))!=="number")throw new Error("Scatter x must be numeric");
 }
 return option;
}
export type Widget={id:string;datasetId:string;type:"chart"|"kpi";title:string;option?:Obj;value?:number;unit?:string};
export type WorkspaceEvent={kind:"dataset_ready";datasetId:string}|{kind:"add_widget";widget:Widget}|{kind:"update_chart";widgetId:string;datasetId:string;option:Obj}|{kind:"remove_widget";widgetId:string};
export const event=(value:WorkspaceEvent)=>({protocol:"onechat.sql.v1",...value});
/** Decode completed tool results only; never use assistant text or unexecuted tool arguments. */
function unwrap(x:unknown,depth=0):Obj|null{
 if(depth>5)return null;
 if(typeof x==="string"){try{return unwrap(JSON.parse(x),depth+1);}catch{return null;}}
 if(Array.isArray(x)){for(const v of x){const e=unwrap(v,depth+1);if(e)return e;}return null;}
 if(!obj(x)||x.isError===true)return null;
 if(x.protocol==="onechat.sql.v1")return x;
 for(const k of ["structuredContent","content","text","result","output","value"]){const e=unwrap(x[k],depth+1);if(e)return e;}
 return null;
}
export function projectWorkspace(messages:readonly unknown[]){
 const datasets=new Map<string,Dataset>(),widgets=new Map<string,Widget>();
 for(const m of messages){
  if(!obj(m)||m.role!=="tool")continue;
  const e=unwrap(m.content);
  if(!e)continue;
  try{
   if(e.kind==="dataset_ready"){const d=getDataset(String(e.datasetId)).metadata;datasets.set(d.id,d);}
   else if(e.kind==="add_widget"&&obj(e.widget)){
    const w=e.widget,id=String(w.id),datasetId=String(w.datasetId);
    if(!datasets.has(datasetId)||typeof w.title!=="string"||!id)continue;
    if(w.type==="chart"){widgets.set(id,{id,datasetId,title:w.title,type:"chart",option:validateChart(datasetId,w.option)});}
    else if(w.type==="kpi"&&typeof w.value==="number"&&Number.isFinite(w.value)){widgets.set(id,{id,datasetId,title:w.title,type:"kpi",value:w.value,unit:typeof w.unit==="string"?w.unit:undefined});}
   }else if(e.kind==="update_chart"){
    const w=widgets.get(String(e.widgetId));if(w?.type==="chart"&&w.datasetId===e.datasetId)widgets.set(w.id,{...w,option:validateChart(w.datasetId,e.option)});
   }else if(e.kind==="remove_widget")widgets.delete(String(e.widgetId));
  }catch{/* Ignore invalid or incomplete events; retain prior valid state. */}
 }
 return {datasets:[...datasets.values()],widgets:[...widgets.values()]};
}
