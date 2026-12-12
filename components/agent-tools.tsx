"use client";

import {
  useComponent,
  useFrontendTool,
  useHumanInTheLoop,
  useAgentContext,
  ToolCallStatus,
} from "@copilotkit/react-core/v2";

import { z } from "zod";
import { useMemo, useRef } from "react";

const metricSchema = z.object({
  title: z.string(),
  value: z.string(),
  detail: z.string(),
});

const chartSchema = z.object({
  title: z.string(),
  items: z.array(
    z.object({
      label: z.string(),
      value: z.number().nonnegative(),
    })
  ).max(20),
});

const planSchema = z.object({
  title: z.string(),
  steps: z.array(
    z.object({
      title: z.string(),
      description: z.string(),
    })
  ).max(20),
});

function MetricCard({
  title,
  value,
  detail,
}: z.infer<typeof metricSchema>) {
  return (
    <div className="gen-card">
      <div className="gen-caption">{title}</div>
      <div className="metric-value">{value ?? "—"}</div>
      <div className="gen-caption">{detail}</div>
    </div>
  );
}

function BarChart({
  title,
  items,
}: z.infer<typeof chartSchema>) {
  const data = (items ?? [])
    .filter((item) => Number.isFinite(item?.value));

  const max = Math.max(1, ...data.map((item) => item.value));

  return (
    <div className="gen-card">
      <h3>{title ?? "Chart"}</h3>

      <div className="bar-chart">
        {data.map((item, index) => (
          <div className="bar-row" key={index}>
            <div className="bar-label">
              <span>{item.label}</span>
              <strong>{item.value}</strong>
            </div>

            <div className="bar-track">
              <div
                className="bar-fill"
                style={{
                  width: `${Math.max(
                    0,
                    Math.min(100, item.value / max * 100)
                  )}%`,
                }}
              />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

function PlanCard({
  title,
  steps,
}: z.infer<typeof planSchema>) {
  return (
    <div className="gen-card">
      <h3>{title ?? "Plan"}</h3>

      <ol className="plan-steps">
        {(steps ?? []).map((step, index) => (
          <li key={index}>
            <span className="step-number">{index + 1}</span>

            <div>
              <strong>{step?.title}</strong>
              <p>{step?.description}</p>
            </div>
          </li>
        ))}
      </ol>
    </div>
  );
}

type Props = {
  theme: "light" | "dark";
  setTheme: (theme: "light" | "dark") => void;
  notes: string;
  setNotes: (notes: string) => void;
  openNotes: () => void;
};

export function AgentTools(props: Props) {
  const ref = useRef(props);
  ref.current = props;

  const context = useMemo(
    () => ({
      theme: props.theme,
      notes: props.notes,
    }),
    [props.theme, props.notes]
  );

  useAgentContext({
    description: "Current OneChat workspace settings and user notes",
    value: context,
  });

  useComponent({
    name: "displayMetric",
    description: "Display a single KPI metric or numeric summary.",
    parameters: metricSchema,
    render: MetricCard,
  });

  useComponent({
    name: "displayBarChart",
    description:
      "Visualize a comparison using nonnegative numeric values. " +
      "Never invent measurements unless explicitly using sample data.",
    parameters: chartSchema,
    render: BarChart,
  });

  useComponent({
    name: "displayPlan",
    description: "Display an ordered plan or timeline.",
    parameters: planSchema,
    render: PlanCard,
  });

  useFrontendTool({
    name: "changeTheme",
    description: "Change the appearance of OneChat when requested.",
    parameters: z.object({
      theme: z.enum(["light", "dark"]),
    }),
    handler: async ({ theme }) => {
      ref.current.setTheme(theme);
      return `Theme changed to ${theme}.`;
    },
  });

  useFrontendTool({
    name: "openNotes",
    description: "Open the workspace notes panel.",
    parameters: z.object({}),
    handler: async () => {
      ref.current.openNotes();
      return "Notes panel opened.";
    },
  });

  useFrontendTool({
    name: "updateNotes",
    description:
      "Replace the workspace notes only when the user explicitly " +
      "requests it. Preserve existing useful notes when appropriate.",
    parameters: z.object({
      content: z.string(),
    }),
    handler: async ({ content }) => {
      ref.current.setNotes(content);
      ref.current.openNotes();
      return "Workspace notes updated.";
    },
  });

  useHumanInTheLoop({
    name: "requestConfirmation",
    description:
      "Pause and ask the user to approve or reject a proposed action.",
    parameters: z.object({
      title: z.string(),
      description: z.string(),
    }),
    render: ({ args, status, respond, result }) => (
      <div className="gen-card">
        <h3>{args?.title ?? "Confirmation"}</h3>
        <p>{args?.description}</p>

        {status === ToolCallStatus.InProgress && (
          <div className="gen-caption">Preparing...</div>
        )}

        {status === ToolCallStatus.Executing && respond && (
          <div className="approval-actions">
            <button
              className="secondary-button"
              onClick={() => respond({ approved: false })}
            >
              Cancel
            </button>

            <button
              className="primary-button"
              onClick={() => respond({ approved: true })}
            >
              Approve
            </button>
          </div>
        )}

        {status === ToolCallStatus.Complete && (
          <div className="gen-caption">
            {result ?? "Completed"}
          </div>
        )}
      </div>
    ),
  });

  return null;
}
