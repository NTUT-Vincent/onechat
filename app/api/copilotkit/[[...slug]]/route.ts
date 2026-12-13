import {
  BuiltInAgent,
  CopilotRuntime,
  createCopilotRuntimeHandler,
} from "@copilotkit/runtime/v2";

import { interactionPolicy } from "../../../../lib/interaction-policy";

/**
 * The agent calls a REAL MCP endpoint. Only the underlying manufacturing
 * dataset is simulated. Keep it server-side: never fetch MCP from the browser.
 *
 * Optional override supports local development, separate deployments, and
 * future replacement with a production MES / CIM MCP server.
 */
const mcpUrl = process.env.MOCK_FACTORY_MCP_URL ||
  (process.env.VERCEL_PROJECT_PRODUCTION_URL
    ? "https://" + process.env.VERCEL_PROJECT_PRODUCTION_URL + "/api/mcp"
    : process.env.VERCEL_URL
      ? "https://" + process.env.VERCEL_URL + "/api/mcp"
      : "http://localhost:3000/api/mcp");

const agent = new BuiltInAgent({
  model: process.env.LLM_MODEL || "google:gemini-3.5-flash-lite",
  prompt: interactionPolicy,
  maxSteps: 12,
  mcpServers: [{ type: "http", url: mcpUrl }],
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
