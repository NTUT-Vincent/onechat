import { CopilotRuntime, createCopilotRuntimeHandler } from "@copilotkit/runtime/v2";
import { analyticsAgent } from "../../../../../lib/sql-analytics-tools";
const runtime = new CopilotRuntime({agents:{default:analyticsAgent}});
const handler = createCopilotRuntimeHandler({runtime,basePath:"/api/analytics/copilotkit"});
export const GET=handler;
export const POST=handler;
export const PATCH=handler;
export const DELETE=handler;
