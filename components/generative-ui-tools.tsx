"use client";

import { useEffect, useId, useState } from "react";
import { DataGrid } from "./data-grid";
import { LineChart } from "./interactive-chart";
import { useComponent, useHumanInTheLoop, ToolCallStatus } from "@copilotkit/react-core/v2";
import { z } from "zod";

const tableSchema = z.object({
  title: z.string(),
  columns: z.array(z.string()).min(1).max(12),
  rows: z.array(z.array(z.string())).max(60),
});

const lineSchema = z.object({
  title: z.string(),
  points: z.array(
    z.object({ label: z.string(), value: z.number().finite() })
  ).min(2).max(50),
  unit: z.string(),
});

const timelineSchema = z.object({
  title: z.string(),
  items: z.array(z.object({ date: z.string(), title: z.string(), detail: z.string(), status: z.enum(["done", "current", "planned"]) })).min(1).max(30),
});

type TimelineProps = z.infer<typeof timelineSchema>;

function Timeline({ title, items = [] }: TimelineProps) {
  return <section className="gen-card gen-extended"><h3>{title}</h3><ol className="gen-timeline">
    {items.map((item, i) => <li key={i} data-status={item.status}><small>{item.date}</small><strong>{item.title}</strong><p>{item.detail}</p></li>)}
  </ol></section>;
}

const calculatorSchema = z.object({
  title: z.string(),
  operation: z.enum(["sum", "average", "product"]),
  inputs: z.array(z.object({ label: z.string(), value: z.number().finite() })).min(1).max(12),
  unit: z.string(),
});

type CalculatorProps = z.infer<typeof calculatorSchema>;

function Calculator({ title, operation, inputs, unit }: CalculatorProps) {
  const [values, setValues] = useState(() => inputs.map((input) => String(input.value)));
  const nums = values.map(Number);
  const valid = values.every((value) => value.trim() !== "" && Number.isFinite(Number(value)));
  const result = !valid ? null : operation === "sum" ? nums.reduce((a, b) => a + b, 0)
    : operation === "product" ? nums.reduce((a, b) => a * b, 1)
    : nums.reduce((a, b) => a + b, 0) / nums.length;
  return <section className="gen-card gen-extended"><h3>{title}</h3>
    <div className="gen-calculator">{inputs.map((field, i) => <label key={i}>{field.label}<input type="number" step="any" value={values[i]} onChange={(event) => setValues((old) => old.map((v, j) => j === i ? event.target.value : v))} /></label>)}</div>
    <div className="gen-calc-total"><small>即時計算結果</small><strong aria-live="polite">{result === null ? "請輸入有效數字" : `${Number(result.toPrecision(10))} ${unit}`}</strong></div>
    <button className="secondary-button" onClick={() => setValues(inputs.map((field) => String(field.value)))}>重設</button>
  </section>;
}

const mermaidSchema = z.object({ title: z.string(), diagram: z.string().min(1).max(12000) });

type MermaidProps = z.infer<typeof mermaidSchema>;

function Diagram({ title, diagram }: MermaidProps) {
  const uid = useId().replace(/[^a-zA-Z0-9]/g, "");
  const [svg, setSvg] = useState("");
  const [error, setError] = useState("");
  useEffect(() => {
    let cancelled = false;
    setSvg("");
    setError("");
    (async () => {
      try {
        const { default: mermaid } = await import("mermaid");
        mermaid.initialize({ startOnLoad: false, securityLevel: "strict", theme: "neutral", flowchart: { htmlLabels: false } });
        const rendered = await mermaid.render(`onechat${uid}`, diagram);
        if (!cancelled) setSvg(rendered.svg);
      } catch {
        if (!cancelled) setError("無法解析這張 Mermaid 圖，請調整圖表語法。");
      }
    })();
    return () => { cancelled = true; };
  }, [diagram, uid]);
  return <section className="gen-card gen-extended"><h3>{title}</h3>
    {error ? <p role="alert">{error}</p> : svg ? <div className="gen-mermaid" dangerouslySetInnerHTML={{ __html: svg }} /> : <p className="gen-caption">正在渲染圖表…</p>}
    <details><summary>查看 Mermaid 原始碼</summary><pre>{diagram}</pre></details>
  </section>;
}

const formSchema = z.object({
  title: z.string(),
  description: z.string(),
  fields: z.array(z.object({ name: z.string().min(1), label: z.string(), type: z.enum(["text", "number", "select"]), options: z.array(z.string()) })).min(1).max(8),
});

type FormProps = z.infer<typeof formSchema>;

function InteractiveForm({ title, description, fields, respond }: FormProps & { respond: (values: Record<string, string>) => void }) {
  const [values, setValues] = useState<Record<string, string>>({});
  return <form className="gen-card gen-extended" onSubmit={(event) => { event.preventDefault(); respond(values); }}>
    <h3>{title}</h3><p className="gen-caption">{description}</p>
    <div className="gen-form-fields">{fields.map((field) => <label key={field.name}>{field.label}
      {field.type === "select" ? <select required value={values[field.name] ?? ""} onChange={(event) => setValues((old) => ({ ...old, [field.name]: event.target.value }))}>
        <option value="">請選擇</option>{field.options.map((option) => <option key={option} value={option}>{option}</option>)}
      </select> : <input required type={field.type} value={values[field.name] ?? ""} onChange={(event) => setValues((old) => ({ ...old, [field.name]: event.target.value }))} />}
    </label>)}</div>
    <button type="submit" className="primary-button">送出並繼續</button>
  </form>;
}

export function GenerativeUITools() {
  useComponent({
    name: "displayDataTable",
    description:
      "Display an interactive data grid with global search, " +
      "numeric/text sorting, pagination, column visibility, " +
      "row selection and CSV export. " +
      "Columns and rows must align.",
    parameters: tableSchema,
    render: DataGrid,
  });
  useComponent({
    name: "displayLineChart",
    description:
      "Display a numeric trend using an interactive ECharts chart. " +
      "Users can inspect values, zoom, change chart type and export. " +
      "Do not fabricate measurements.",
    parameters: lineSchema,
    render: LineChart,
  });
  useComponent({ name: "displayTimeline", description: "Show dated steps and their actual status.", parameters: timelineSchema, render: Timeline });
  useComponent({ name: "displayCalculator", description: "Show a client-side editable calculator using sum, average or product only; do not invent formulas.", parameters: calculatorSchema, render: Calculator });
  useComponent({ name: "displayMermaid", description: "Draw a safe Mermaid flowchart, sequence or architecture diagram. Use valid Mermaid syntax.", parameters: mermaidSchema, render: Diagram });
  useHumanInTheLoop({
    name: "requestInteractiveForm",
    description: "Collect structured user input via an inline interactive form, pausing the current run until submitted.",
    parameters: formSchema,
    render: ({ args, status, respond, result }) => {
      const parsed = formSchema.safeParse(args);
      if (status === ToolCallStatus.Executing && parsed.success && respond) {
        return <InteractiveForm {...parsed.data} respond={(values) => respond({ values })} />;
      }
      return <section className="gen-card">{status === ToolCallStatus.Complete ? (typeof result === "string" ? result : "已提交表單") : "正在準備表單…"}</section>;
    },
  });
  return null;
}
