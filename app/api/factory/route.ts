import { NextResponse } from "next/server";
import { getDashboard } from "../../../lib/factory-data";

/** Safe to expose: this endpoint contains only deterministic fake factory data. */
export const dynamic = "force-dynamic";

export function GET() {
  return NextResponse.json(getDashboard(), {
    headers: { "Cache-Control": "no-store" },
  });
}
