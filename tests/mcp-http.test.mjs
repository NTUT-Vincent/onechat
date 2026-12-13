import test from "node:test";
import assert from "node:assert/strict";
import { Client, StreamableHTTPClientTransport } from "@modelcontextprotocol/client";

const base = (process.env.P0_BASE_URL || "http://127.0.0.1:3000").replace(/\/$/, "");
const expected = [
  "factory_get_overview",
  "factory_get_line_detail",
  "factory_get_throughput_trend",
  "factory_get_quality_report",
  "factory_list_alarms",
  "factory_list_orders",
  "factory_trace_batch",
  "factory_get_equipment_history",
  "factory_get_maintenance_records",
  "factory_get_material_inventory",
  "factory_get_inspection_records",
  "factory_get_shift_handover",
];

async function demoDashboard() {
  const response = await fetch(base + "/api/factory", {
    signal: AbortSignal.timeout(12_000),
    headers: { Accept: "application/json" },
  });
  assert.equal(response.status, 200, "factory dashboard must return HTTP 200");
  assert.match(response.headers.get("content-type") ?? "", /application\/json/);
  assert.match(response.headers.get("cache-control") ?? "", /no-store/);
  return response.json();
}

async function connectMcp() {
  const client = new Client({ name: "onechat-p0-smoke", version: "1.0.0" });
  const transport = new StreamableHTTPClientTransport(new URL(base + "/api/mcp"));
  await client.connect(transport);
  return client;
}

function requireDemo(result) {
  assert.ok(!result.isError, "MCP tool must not return isError");
  const data = result.structuredContent || JSON.parse(result.content.find(x => x.type === "text").text);
  assert.equal(data.isDemo, true, "every MCP response must identify itself as synthetic");
  assert.match(data.disclaimer, /示範|虛構/);
  assert.ok(data.snapshotId);
  return data;
}

test("HTTP dashboard contract: read-only synthetic shared dataset", { timeout: 20_000 }, async () => {
  const value = await demoDashboard();
  assert.equal(value.isDemo, true);
  assert.equal(value.lines.length, 4);
  assert.equal(value.trend.length, 7);
  assert.equal(value.production.produced, value.lines.reduce((sum, line) => sum + line.produced, 0));
  assert.equal(value.quality.rejects, value.production.defects);
  assert.ok(value.alarms.length > 0);
  assert.ok(value.orders.length > 0);
  assert.equal(value.operations.maintenance.length, 5);
  assert.equal(value.operations.inventory.length, 8);
  assert.equal(value.operations.inspections.length, 4);
  assert.equal(value.operations.lowStockCount, 2);
});

test("MCP handshake, tool discovery and all twelve tool calls", { timeout: 90_000 }, async () => {
  const client = await connectMcp();
  try {
    const listed = await client.listTools();
    const names = listed.tools.map(tool => tool.name);
    for (const name of expected) assert.ok(names.includes(name), "missing MCP tool " + name);
    assert.ok(!names.some(name => /^(?:set_|update_|delete_|restart_|stop_)/.test(name)),
      "demo MCP endpoint must not expose write or equipment-control tools");

    const overview = requireDemo(await client.callTool({ name: "factory_get_overview", arguments: {} }));
    const line = requireDemo(await client.callTool({ name: "factory_get_line_detail", arguments: { line_id: "UB-03" } }));
    const trend = requireDemo(await client.callTool({ name: "factory_get_throughput_trend", arguments: { period: "daily" } }));
    const quality = requireDemo(await client.callTool({ name: "factory_get_quality_report", arguments: { line_id: "UB-03" } }));
    const alarms = requireDemo(await client.callTool({ name: "factory_list_alarms", arguments: { severity: "critical" } }));
    const orders = requireDemo(await client.callTool({ name: "factory_list_orders", arguments: {} }));
    const trace = requireDemo(await client.callTool({ name: "factory_trace_batch", arguments: { batch_id: "LOT-UB-1203" } }));
    const history = requireDemo(await client.callTool({ name: "factory_get_equipment_history", arguments: { line_id: "UB-03" } }));
    const maintenance = requireDemo(await client.callTool({ name: "factory_get_maintenance_records", arguments: { line_id: "UB-03" } }));
    const inventory = requireDemo(await client.callTool({ name: "factory_get_material_inventory", arguments: {} }));
    const qa = requireDemo(await client.callTool({ name: "factory_get_inspection_records", arguments: {} }));
    const handover = requireDemo(await client.callTool({ name: "factory_get_shift_handover", arguments: { line_id: "UB-03" } }));
    const dashboard = await demoDashboard();

    assert.equal(overview.production.produced, dashboard.production.produced);
    assert.equal(overview.snapshotId, dashboard.snapshotId);
    assert.equal(line.line.id, "UB-03");
    assert.equal(trend.points.length, 7);
    assert.equal(trend.points.at(-1).value, dashboard.production.produced);
    assert.equal(quality.rejects, dashboard.lines.find(item => item.id === "UB-03").defects);
    assert.ok(alarms.alarms.every(item => item.severity === "critical"));
    assert.ok(orders.orders.length > 0);
    assert.equal(trace.batch.id, "LOT-UB-1203");
    assert.equal(history.readings.length, 8);
    assert.ok(maintenance.records.some(item => item.id === "MT-401"));
    assert.equal(inventory.lowStockCount, 2);
    assert.equal(qa.inspections.length, 4);
    assert.ok(handover.notes.some(item => item.relatedRefs.includes("AL-241")));
    assert.equal(dashboard.operations.inventory.length, inventory.items.length);
  } finally {
    await client.close();
  }
});

test("MCP rejects invalid input instead of fabricating a line", { timeout: 25_000 }, async () => {
  const client = await connectMcp();
  try {
    let rejected = false;
    try {
      const invalid = await client.callTool({ name: "factory_get_line_detail", arguments: { line_id: "NOT-A-LINE" } });
      rejected = invalid.isError === true;
    } catch {
      // MCP servers may reject invalid parameters at the JSON-RPC layer.
      rejected = true;
    }
    assert.equal(rejected, true, "invalid line IDs must never return normal data");
  } finally {
    await client.close();
  }
});
