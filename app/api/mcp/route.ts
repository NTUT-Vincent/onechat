import { createMcpHandler, McpServer } from "@modelcontextprotocol/server";
import { z } from "zod";
import {
  getFactoryOverview, getLineDetail, getTrend, getQualityReport,
  listAlarms, listOrders, traceBatch,
} from "../../../lib/factory-data";

/**
 * Real, stateless, read-only Streamable HTTP MCP endpoint.
 * The data behind every tool is synthetic. It does NOT control equipment.
 * Compatible with CopilotKit's per-run MCP connection.
 */
export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const lineId = z.enum(["PB-01", "GB-02", "UB-03", "MB-04"]);
const result = (data: object) => ({
  content: [{ type: "text" as const, text: JSON.stringify(data) }],
  structuredContent: data,
});

const handler = createMcpHandler(() => {
  const server = new McpServer({
    name: "pokeball-factory-demo",
    version: "1.0.0",
  });

  server.registerTool("factory_get_overview", {
    title: "工廠戰情概覽（模擬）",
    description: "Read synthetic Poké Ball factory KPIs: OEE, FPY, target vs actual, active production lines and alarm counts. Never describe these values as real-time measurements.",
    inputSchema: z.object({}),
  }, async () => result(getFactoryOverview()));

  server.registerTool("factory_get_line_detail", {
    title: "產線與設備詳情（模擬）",
    description: "Read synthetic line and equipment data, including yield, temperature, vibration, work batches, line alarms and 7-day production trend.",
    inputSchema: z.object({ line_id: lineId.describe("Production line: PB-01, GB-02, UB-03 or MB-04") }),
  }, async ({ line_id }) => result(getLineDetail(line_id)));

  server.registerTool("factory_get_throughput_trend", {
    title: "產量趨勢（模擬）",
    description: "Read synthetic production throughput trend with chart-ready label/value pairs. Optional line filter and daily/hourly granularity.",
    inputSchema: z.object({
      line_id: lineId.optional(),
      period: z.enum(["daily", "hourly"]).default("daily"),
    }),
  }, async ({ line_id, period }) => result(getTrend(line_id, period)));

  server.registerTool("factory_get_quality_report", {
    title: "品質與不良分析（模擬）",
    description: "Read synthetic first-pass yield, good/reject counts and defect category Pareto data. Optional production line.",
    inputSchema: z.object({ line_id: lineId.optional() }),
  }, async ({ line_id }) => result(getQualityReport(line_id)));

  server.registerTool("factory_list_alarms", {
    title: "設備異常告警（模擬）",
    description: "List synthetic open equipment alarms with severity, line ID, message and suggested troubleshooting direction.",
    inputSchema: z.object({
      severity: z.enum(["all","critical","warning","info"]).default("all"),
    }),
  }, async ({ severity }) => result(listAlarms(severity)));

  server.registerTool("factory_list_orders", {
    title: "工單進度（模擬）",
    description: "List synthetic work orders, quantity, completion progress and delivery risk.",
    inputSchema: z.object({}),
  }, async () => result(listOrders()));

  server.registerTool("factory_trace_batch", {
    title: "批次追溯（模擬）",
    description: "Look up a synthetic Poké Ball batch ID, material lot, inspection record and production status. Example: LOT-UB-1203.",
    inputSchema: z.object({ batch_id: z.string().min(3).max(80) }),
  }, async ({ batch_id }) => result(traceBatch(batch_id)));

  return server;
});

function serve(request: Request) {
  const origin = request.headers.get("origin");
  if (origin) {
    try {
      if (new URL(origin).host !== new URL(request.url).host) {
        return new Response("Cross-origin browser access disabled for this demo MCP.", { status: 403 });
      }
    } catch {
      return new Response("Invalid Origin", { status: 403 });
    }
  }
  return handler.fetch(request);
}

export const POST = serve;
export const GET = serve;
export const DELETE = serve;
