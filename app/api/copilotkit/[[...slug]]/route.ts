import {
  BuiltInAgent,
  CopilotRuntime,
  createCopilotRuntimeHandler,
} from "@copilotkit/runtime/v2";

import { interactionPolicy } from "../../../../lib/interaction-policy";

const agent = new BuiltInAgent({
  model: process.env.LLM_MODEL || "google:gemini-3.5-flash-lite",
  prompt: interactionPolicy,
});

const runtime = new CopilotRuntime({
  agents: {
    default: agent,
  },
});

const handler = createCopilotRuntimeHandler({
  runtime,
  basePath: "/api/copilotkit",
});

export const GET = handler;
export const POST = handler;
export const PATCH = handler;
export const DELETE = handler;
