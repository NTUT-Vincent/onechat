"use client";

import { useEffect, useState } from "react";
import {
  useAgent,
  useCopilotKit,
} from "@copilotkit/react-core/v2";

type Activity = {
  id: number;
  label: string;
  time: number;
};

export function ActivityPanel() {
  const { agent, isReady } = useAgent({
    agentId: "default",
  });

  const { copilotkit } = useCopilotKit();
  const [events, setEvents] = useState<Activity[]>([]);

  useEffect(() => {
    if (!isReady) return;

    let sequence = 0;
    let receivedText = false;

    function append(label: string) {
      const item = {
        id: ++sequence,
        label,
        time: Date.now(),
      };

      setEvents((previous) =>
        [...previous, item].slice(-40)
      );
    }

    const { unsubscribe } = agent.subscribe({
      onRunStartedEvent: () => {
        receivedText = false;
        append("Agent 開始執行");
      },

      onStepStartedEvent: ({ event }) => {
        append(`開始階段：${event.stepName}`);
      },

      onStepFinishedEvent: ({ event }) => {
        append(`完成階段：${event.stepName}`);
      },

      onToolCallStartEvent: ({ event }) => {
        append(`呼叫工具：${event.toolCallName}`);
      },

      onToolCallResultEvent: () => {
        append("已收到工具結果");
      },

      onTextMessageContentEvent: () => {
        if (!receivedText) {
          receivedText = true;
          append("已收到串流文字");
        }
      },

      onRunFinishedEvent: () => {
        append("收到 Run Finished 事件");
      },

      onRunErrorEvent: () => {
        append("執行發生錯誤");
      },
    });

    return unsubscribe;
  }, [agent, isReady]);

  if (!events.length && !agent.isRunning) {
    return null;
  }

  return (
    <section className="activity-panel">
      <div className="activity-heading">
        <strong>工作進度</strong>

        {agent.isRunning && (
          <button
            className="secondary-button"
            onClick={() =>
              copilotkit.stopAgent({ agent })
            }
          >
            停止
          </button>
        )}
      </div>

      <details open={agent.isRunning}>
        <summary>
          {agent.isRunning ? "處理中" : "執行紀錄"}
        </summary>

        <ol>
          {events.map((event) => (
            <li key={event.id}>
              <span>{event.label}</span>
              <time>
                {new Date(event.time).toLocaleTimeString()}
              </time>
            </li>
          ))}
        </ol>
      </details>
    </section>
  );
}
