"use client";

import { useEffect, useRef, useState } from "react";
import type { EChartsType } from "echarts/core";

type Point = { label: string; value: number };
type ChartKind = "bar" | "line";

type Props = {
  title: string;
  points: Point[];
  unit?: string;
  initialKind: ChartKind;
};

function InteractiveChart({
  title,
  points,
  unit = "",
  initialKind,
}: Props) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [kind, setKind] = useState<ChartKind>(initialKind);
  const [selected, setSelected] = useState<Point | null>(null);
  const [error, setError] = useState("");

  const data = (points ?? []).filter((point) =>
    Number.isFinite(point?.value)
  );
  const dataKey = JSON.stringify(data);

  useEffect(() => {
    const element = containerRef.current;
    if (!element || !data.length) return;

    let cancelled = false;
    let chart: EChartsType | undefined;
    let observer: ResizeObserver | undefined;

    setError("");

    (async () => {
      const [echarts, charts, components, renderers] =
        await Promise.all([
          import("echarts/core"),
          import("echarts/charts"),
          import("echarts/components"),
          import("echarts/renderers"),
        ]);

      if (cancelled) return;

      echarts.use([
        charts.BarChart,
        charts.LineChart,
        components.GridComponent,
        components.TooltipComponent,
        components.DataZoomComponent,
        components.ToolboxComponent,
        renderers.SVGRenderer,
      ]);

      const styles = getComputedStyle(element);
      const brand =
        styles.getPropertyValue("--brand").trim() || "#365EC7";
      const subtle =
        styles.getPropertyValue("--subtle").trim() || "#586579";
      const border =
        styles.getPropertyValue("--line").trim() || "#DCE3EE";

      chart = echarts.init(element, undefined, {
        renderer: "svg",
      });

      chart.setOption({
        animationDuration: 200,
        color: [brand],
        grid: {
          top: 46,
          left: 18,
          right: 24,
          bottom: data.length > 10 ? 80 : 45,
          containLabel: true,
        },
        tooltip: {
          trigger: "axis",
          axisPointer: {
            type: kind === "bar" ? "shadow" : "line",
          },
        },
        toolbox: {
          top: 0,
          right: 8,
          feature: {
            restore: { title: "重設" },
            saveAsImage: {
              title: "匯出 SVG",
              type: "svg",
            },
          },
        },
        xAxis: {
          type: "category",
          data: data.map((point) => point.label),
          axisLabel: {
            color: subtle,
            hideOverlap: true,
            rotate: data.length > 8 ? 30 : 0,
          },
          axisLine: {
            lineStyle: { color: border },
          },
        },
        yAxis: {
          type: "value",
          name: unit,
          nameTextStyle: { color: subtle },
          axisLabel: { color: subtle },
          splitLine: {
            lineStyle: { color: border },
          },
        },
        dataZoom:
          data.length > 10
            ? [
                { type: "inside", xAxisIndex: 0 },
                {
                  type: "slider",
                  xAxisIndex: 0,
                  height: 18,
                  bottom: 8,
                },
              ]
            : [],
        series:
          kind === "line"
            ? [
                {
                  name: title,
                  type: "line",
                  data: data.map((point) => point.value),
                  smooth: true,
                  showSymbol: data.length <= 20,
                  symbolSize: 7,
                  areaStyle: { opacity: 0.08 },
                },
              ]
            : [
                {
                  name: title,
                  type: "bar",
                  data: data.map((point) => point.value),
                  barMaxWidth: 40,
                },
              ],
      });

      chart.on("click", (params) => {
        if (typeof params.dataIndex === "number") {
          setSelected(data[params.dataIndex] ?? null);
        }
      });

      observer = new ResizeObserver(() => chart?.resize());
      observer.observe(element);
    })().catch(() => {
      if (!cancelled) {
        setError("圖表載入失敗，請稍後再試。");
      }
    });

    return () => {
      cancelled = true;
      observer?.disconnect();
      chart?.dispose();
    };
  }, [dataKey, kind, title, unit]);

  return (
    <section className="gen-card gen-extended gen-chart-card">
      <div className="gen-widget-heading">
        <h3>{title}</h3>
        <div
          className="gen-chart-switch"
          role="group"
          aria-label="圖表類型"
        >
          <button
            type="button"
            aria-pressed={kind === "bar"}
            onClick={() => {
              setKind("bar");
              setSelected(null);
            }}
          >
            長條
          </button>
          <button
            type="button"
            aria-pressed={kind === "line"}
            onClick={() => {
              setKind("line");
              setSelected(null);
            }}
          >
            折線
          </button>
        </div>
      </div>

      {error && <p role="alert">{error}</p>}
      {!data.length && (
        <p className="gen-caption">正在準備資料…</p>
      )}

      <div
        ref={containerRef}
        className="gen-echart"
        role="img"
        aria-label={`${title} 的互動圖表`}
      />

      {selected && (
        <p className="gen-caption" aria-live="polite">
          已選取：{selected.label} · {selected.value}{unit}
        </p>
      )}

      <p className="gen-caption">
        滑鼠移入查看數值；點選資料點查看詳細數值；
        資料較多時可拖曳縮放。
      </p>

      <details>
        <summary>查看原始資料</summary>
        <ul>
          {data.map((point, index) => (
            <li key={index}>
              {point.label}：{point.value}{unit}
            </li>
          ))}
        </ul>
      </details>
    </section>
  );
}

export function BarChart({
  title,
  items,
}: {
  title: string;
  items: Point[];
}) {
  return (
    <InteractiveChart
      title={title || "長條圖"}
      points={items ?? []}
      initialKind="bar"
    />
  );
}

export function LineChart({
  title,
  points,
  unit,
}: {
  title: string;
  points: Point[];
  unit: string;
}) {
  return (
    <InteractiveChart
      title={title || "折線圖"}
      points={points ?? []}
      unit={unit ?? ""}
      initialKind="line"
    />
  );
}
