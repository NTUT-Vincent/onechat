import {test,expect} from "@playwright/test";
test("SQL workspace auto table and chart from completed tool events",async({page})=>{
 await page.goto("/analytics");await expect(page.getByText("尚未查詢資料")).toBeVisible();
 await page.waitForFunction(()=>typeof window.__onechatSqlTest==="function");
 const id="daily_quality~2026-12-01~2026-12-04~UB-03";
 const option={xAxis:{type:"category"},yAxis:{type:"value"},series:[{type:"line",encode:{x:"REPORT_DATE",y:"YIELD_RATE"}}]};
 const tool=(i,event)=>({id:"tool-"+i,role:"tool",toolCallId:"call-"+i,content:JSON.stringify({protocol:"onechat.sql.v1",...event})});
 const d=tool(1,{kind:"dataset_ready",datasetId:id});
 await page.evaluate(m=>window.__onechatSqlTest(m),[d]);
 await expect(page.getByTestId("sql-dataset")).toBeVisible();
 await expect(page.getByRole("table")).toContainText("UB-03");
 const w=tool(2,{kind:"add_widget",widget:{id:"w",datasetId:id,type:"chart",title:"良率趨勢",option}});
 await page.evaluate(m=>window.__onechatSqlTest(m),[d,w]);
 await expect(page.getByRole("heading",{name:"良率趨勢"})).toBeVisible();
 await expect(page.locator("canvas").first()).toBeVisible();
});
