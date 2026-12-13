import { NextResponse } from "next/server";
import { getDashboard } from "../../../lib/factory-data";
import { getOperationsDashboard } from "../../../lib/factory-operations";

/** Safe to expose: this endpoint contains only deterministic fake factory data. */
export const dynamic = "force-dynamic";

export function GET() {
  return NextResponse.json({
    ...getDashboard(),
    operations: getOperationsDashboard(),
  }, {
    headers: { "Cache-Control": "no-store" },
  });
}
