"use client";

import { useState, useMemo } from "react";
import {
  useComponent,
  useHumanInTheLoop,
  useAgentContext,
  ToolCallStatus,
} from "@copilotkit/react-core/v2";
import { z } from "zod";

export type InteractionMode =
  | "auto"
  | "quick"
  | "deep"
  | "collaborative";

const clarificationSchema = z.object({
  question: z.string(),
  options: z.array(z.string()).min(2).max(6),
  multiple: z.boolean(),
});

type Clarification = z.infer<typeof clarificationSchema>;

function ClarificationForm({
  question,
  options,
  multiple,
  submit,
}: Clarification & {
  submit: (answer: {
    skipped: boolean;
    selected: string[];
    additional: string;
  }) => void;
}) {
  const [selected, setSelected] = useState<string[]>([]);
  const [additional, setAdditional] = useState("");

  function toggle(option: string) {
    setSelected((current) =>
      multiple
        ? current.includes(option)
          ? current.filter((item) => item !== option)
          : [...current, option]
        : [option]
    );
  }

  return (
    <section className="gen-card">
      <h3>{question}</h3>

      <div className="clarification-options">
        {options.map((option, index) => (
          <label className="clarification-option" key={index}>
            <input
              type={multiple ? "checkbox" : "radio"}
              checked={selected.includes(option)}
              onChange={() => toggle(option)}
            />
            <span>{option}</span>
          </label>
        ))}
      </div>

      <textarea
        className="adaptive-textarea"
        aria-label="Additional information"
        placeholder="其他補充資訊（選填）"
        value={additional}
        onChange={(event) =>
          setAdditional(event.target.value)
        }
      />

      <div className="approval-actions">
        <button
          className="secondary-button"
          onClick={() =>
            submit({
              skipped: true,
              selected: [],
              additional,
            })
          }
        >
          跳過，直接分析
        </button>

        <button
          className="primary-button"
          disabled={!selected.length && !additional.trim()}
          onClick={() =>
            submit({
              skipped: false,
              selected,
              additional,
            })
          }
        >
          確認並繼續
        </button>
      </div>
    </section>
  );
}

const decisionSchema = z.object({
  title: z.string(),
  criteria: z.array(
    z.object({
      name: z.string(),
      weight: z.number().min(0).max(100),
    })
  ).min(2).max(8),
  alternatives: z.array(
    z.object({
      name: z.string(),
      description: z.string(),
      scores: z.array(z.number().min(0).max(100)),
    })
  ).min(2).max(8),
  assumptions: z.string(),
});

type Decision = z.infer<typeof decisionSchema>;

function DecisionMatrix(props: Decision) {
  const parsed = decisionSchema.safeParse(props);

  if (
    !parsed.success ||
    parsed.data.alternatives.some(
      (item) => item.scores.length !==
        parsed.data.criteria.length
    )
  ) {
    return (
      <div className="gen-card">
        正在準備決策資料，或資料格式不完整。
      </div>
    );
  }

  return (
    <DecisionControls
      key={JSON.stringify(parsed.data)}
      {...parsed.data}
    />
  );
}

function DecisionControls({
  title,
  criteria,
  alternatives,
  assumptions,
}: Decision) {
  const [weights, setWeights] = useState(
    criteria.map((item) => item.weight)
  );

  const total = weights.reduce((sum, value) => sum + value, 0);

  const results = useMemo(
    () =>
      alternatives
        .map((option) => ({
          ...option,
          score: total
            ? option.scores.reduce(
                (sum, score, index) =>
                  sum + score * weights[index],
                0
              ) / total
            : 0,
        }))
        .sort((a, b) => b.score - a.score),
    [alternatives, weights, total]
  );

  return (
    <section className="gen-card decision-matrix">
      <h3>{title}</h3>

      {criteria.map((criterion, index) => (
        <label className="weight-control" key={index}>
          <span>
            {criterion.name}
            <strong>
              {total
                ? Math.round(weights[index] / total * 100)
                : 0}%
            </strong>
          </span>

          <input
            type="range"
            min={0}
            max={100}
            step={5}
            value={weights[index]}
            onChange={(event) =>
              setWeights((previous) =>
                previous.map((value, i) =>
                  i === index
                    ? Number(event.target.value)
                    : value
                )
              )
            }
          />
        </label>
      ))}

      {!total && <p>請至少設定一項非零權重。</p>}

      {results.map((item, index) => (
        <div className="decision-result" key={index}>
          <div className="bar-label">
            <strong>{item.name}</strong>
            <strong>
              {total ? item.score.toFixed(1) : "—"}
            </strong>
          </div>
          <p>{item.description}</p>
          <div className="bar-track">
            <div
              className="bar-fill"
              style={{ width: `${item.score}%` }}
            />
          </div>
        </div>
      ))}

      <button
        className="secondary-button"
        onClick={() =>
          setWeights(criteria.map((item) => item.weight))
        }
      >
        重設條件
      </button>

      <details>
        <summary>評分依據與限制</summary>
        <p>{assumptions}</p>
      </details>
    </section>
  );
}

export function AdaptiveTools({
  mode,
}: {
  mode: InteractionMode;
}) {
  useAgentContext({
    description: "User-selected interaction depth",
    value: { interactionMode: mode },
  });

  useHumanInTheLoop({
    name: "requestClarification",
    description:
      "Ask an essential clarification using selectable options. " +
      "Allow the user to skip and continue with assumptions.",
    parameters: clarificationSchema,
    render: ({ args, status, respond, result }) => {
      const parsed = clarificationSchema.safeParse(args);

      if (
        status === ToolCallStatus.Executing &&
        parsed.success &&
        respond
      ) {
        return (
          <ClarificationForm
            {...parsed.data}
            submit={(answer) => respond(answer)}
          />
        );
      }

      return (
        <div className="gen-card">
          {status === ToolCallStatus.Complete
            ? result ?? "已完成需求確認"
            : "正在準備問題..."}
        </div>
      );
    },
  });

  useComponent({
    name: "displayDecisionMatrix",
    description:
      "Display an interactive weighted decision analysis. " +
      "Scores must be between 0 and 100. " +
      "Higher scores must always indicate better performance. " +
      "Clearly describe evidence, assumptions and limitations.",
    parameters: decisionSchema,
    render: DecisionMatrix,
  });

  return null;
}
