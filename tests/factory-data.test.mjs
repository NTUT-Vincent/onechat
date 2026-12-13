import test from "node:test";
import assert from "node:assert/strict";
import {
  DEMO_META, productionLines, alarms, batches, orders,
  getFactoryOverview, getLineDetail, getTrend, getQualityReport,
  listAlarms, listOrders, traceBatch, getDashboard,
} from "../lib/factory-data.ts";

test("demo snapshot must be explicitly labelled and deterministic", () => {
  const first = getFactoryOverview();
  assert.equal(first.isDemo, true);
  assert.equal(first.source, DEMO_META.source);
  assert.equal(first.snapshotId, DEMO_META.snapshotId);
  assert.match(first.disclaimer, /示範|虛構/);
  assert.deepEqual(first, getFactoryOverview());
});

test("overview production totals match individual lines", () => {
  const overview = getFactoryOverview();
  const sum = (field) => productionLines.reduce((total, line) => total + line[field], 0);
  for (const field of ["planned", "produced", "good", "defects"]) {
    assert.equal(overview.production[field], sum(field), field);
  }
  assert.equal(overview.production.produced, overview.production.good + overview.production.defects);
  assert.equal(overview.totalLines, productionLines.length);
  assert.equal(overview.activeLines, productionLines.filter((line) => line.status === "running").length);
  assert.equal(overview.openCriticalAlarms, alarms.filter((alarm) => alarm.severity === "critical").length);
  assert.equal(overview.openWarnings, alarms.filter((alarm) => alarm.severity === "warning").length);
  assert.ok(overview.oee >= 0 && overview.oee <= 100);
  assert.equal(overview.firstPassYield, Number((100 * overview.production.good / overview.production.produced).toFixed(2)));
});

test("each line is internally consistent", () => {
  assert.equal(productionLines.length, 4);
  for (const line of productionLines) {
    assert.equal(line.produced, line.good + line.defects, line.id);
    assert.equal(line.yieldRate, Number((100 * line.good / line.produced).toFixed(2)), line.id);
    assert.ok(line.oee >= 0 && line.oee <= 100);
    assert.ok(line.planned >= line.produced);
    const detail = getLineDetail(line.id);
    assert.equal(detail.isDemo, true);
    assert.equal(detail.line.id, line.id);
    assert.equal(detail.dailyTrend.length, 7);
    assert.ok(detail.alarms.every((alarm) => alarm.lineId === line.id));
    assert.ok(detail.batches.every((batch) => batch.lineId === line.id));
  }
});

test("daily and hourly trends match snapshot production", () => {
  const total = getFactoryOverview().production.produced;
  const daily = getTrend();
  assert.equal(daily.isDemo, true);
  assert.equal(daily.points.length, 7);
  assert.equal(daily.points.at(-1).value, total);
  const hourly = getTrend(undefined, "hourly");
  assert.equal(hourly.points.length, 8);
  assert.equal(hourly.points.reduce((sum, point) => sum + point.value, 0), total);
  for (const line of productionLines) {
    const specific = getTrend(line.id, "hourly");
    assert.equal(specific.points.reduce((sum, point) => sum + point.value, 0), line.produced, line.id);
    assert.equal(getTrend(line.id).points.at(-1).value, line.produced);
  }
});

test("quality, alarms, orders and batch traces keep demo provenance", () => {
  const quality = getQualityReport();
  const total = getFactoryOverview().production;
  assert.equal(quality.isDemo, true);
  assert.equal(quality.rejects, total.defects);
  for (const line of productionLines) {
    const selected = getQualityReport(line.id);
    assert.equal(selected.rejects, line.defects);
    assert.ok(selected.defects.every((defect) => defect.lineId === line.id));
  }
  for (const severity of ["critical", "warning", "info"]) {
    assert.ok(listAlarms(severity).alarms.every((alarm) => alarm.severity === severity));
  }
  assert.equal(listAlarms().alarms.length, alarms.length);
  assert.deepEqual(listOrders().orders, orders);
  for (const batch of batches) {
    const traced = traceBatch(batch.id.toLowerCase());
    assert.equal(traced.isDemo, true);
    assert.equal(traced.found, true);
    assert.equal(traced.batch.id, batch.id);
  }
  const missing = traceBatch("LOT-UNKNOWN");
  assert.equal(missing.found, false);
  assert.equal(missing.batch, null);
});

test("dashboard is composed from shared data source", () => {
  const dashboard = getDashboard();
  assert.deepEqual(dashboard.lines, getFactoryOverview().lines);
  assert.deepEqual(dashboard.trend, getTrend().points);
  assert.deepEqual(dashboard.quality, getQualityReport());
  assert.deepEqual(dashboard.alarms, alarms);
  assert.deepEqual(dashboard.orders, orders);
  assert.equal(dashboard.isDemo, true);
});
