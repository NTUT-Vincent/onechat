"use client";

import { useEffect, useRef } from "react";
import { useAgentContext, useFrontendTool } from "@copilotkit/react-core/v2";
import { z } from "zod";
import { PageDOMBridge } from "../lib/page-dom-bridge";

const elementSchema = z.object({
  snapshot_id: z.string().min(1).max(100),
  index: z.number().int().nonnegative(),
});

export function PageAgentTools({
  reportOpen,
  onOpenReport,
}: {
  reportOpen: boolean;
  onOpenReport: () => void;
}) {
  const bridgeRef = useRef<PageDOMBridge | null>(null);
  if (!bridgeRef.current) bridgeRef.current = new PageDOMBridge();
  const bridge = bridgeRef.current;

  // Small semantic context, not the full DOM. The agent reads the DOM on demand.
  useAgentContext({
    description:
      "Current factory page state. PageAgent DOM controls are available through " +
      "getCurrentPageState, clickPageElement, inputPageText and selectPageOption. " +
      "Only the report panel is automatable. No second LLM is used.",
    value: { factoryReportOpen: reportOpen, demoData: true },
  });

  useEffect(() => {
    if (!reportOpen) bridge.dispose();
  }, [reportOpen, bridge]);

  // The browser smoke-test hook is compiled ONLY in the CI build.
  // Vercel production does not set NEXT_PUBLIC_ONECHAT_P1_TEST_HOOK.
  useEffect(() => {
    if (process.env.NEXT_PUBLIC_ONECHAT_P1_TEST_HOOK !== "1") return;
    const host = window as Window & { __onechatP1Bridge?: PageDOMBridge };
    host.__onechatP1Bridge = bridge;
    return () => {
      if (host.__onechatP1Bridge === bridge) delete host.__onechatP1Bridge;
    };
  }, [bridge]);

  useEffect(() => () => bridge.dispose(), [bridge]);

  useFrontendTool({
    name: "openFactoryReport",
    description:
      "Open the PokéFactory smart manufacturing report panel. " +
      "Use before getCurrentPageState if the panel is closed. " +
      "No equipment or factory data is changed.",
    parameters: z.object({}),
    handler: async () => {
      onOpenReport();
      return "已開啟智慧製造報表。接下來可呼叫 getCurrentPageState 取得目前可操作元素。";
    },
  });

  useFrontendTool({
    name: "getCurrentPageState",
    description:
      "Observe the current webpage using Alibaba PageController (DOM, no screenshot, " +
      "no secondary LLM). Returns only safe, indexed controls within the open factory " +
      "report, a short synthetic report text, and a snapshotId. " +
      "Call this before every new set of UI operations. Never guess DOM indexes.",
    parameters: z.object({}),
    handler: async () => JSON.stringify(await bridge.observe()),
  });

  useFrontendTool({
    name: "clickPageElement",
    description:
      "Click ONLY a safe indexed control from getCurrentPageState: report tabs, " +
      "bar/line toggles, grid sorting, pagination, or column visibility. " +
      "Use the exact snapshot_id and index returned by the latest observation. " +
      "This tool cannot click chat, navigation, Notes, Editor or download buttons.",
    parameters: elementSchema,
    handler: async ({ snapshot_id, index }) =>
      JSON.stringify(await bridge.act("click", index, snapshot_id)),
  });

  useFrontendTool({
    name: "inputPageText",
    description:
      "Enter search/filter text ONLY into the indexed report data-grid search box. " +
      "Only use an index from getCurrentPageState and its corresponding snapshot_id. " +
      "The existing input value is replaced. Does not write to equipment or MES.",
    parameters: elementSchema.extend({ text: z.string().max(200) }),
    handler: async ({ snapshot_id, index, text }) =>
      JSON.stringify(await bridge.act("input", index, snapshot_id, text)),
  });

  useFrontendTool({
    name: "selectPageOption",
    description:
      "Choose a displayed option ONLY in the safe report grid page-size selector. " +
      "Pass the latest snapshot_id, index, and visible option text, e.g. '5', '10', '20'.",
    parameters: elementSchema.extend({ option_text: z.string().min(1).max(80) }),
    handler: async ({ snapshot_id, index, option_text }) =>
      JSON.stringify(await bridge.act("select", index, snapshot_id, option_text)),
  });

  return null;
}
