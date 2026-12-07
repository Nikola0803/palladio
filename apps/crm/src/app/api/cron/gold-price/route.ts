import { NextRequest, NextResponse } from "next/server";
import { refreshGoldPriceIfStale } from "@/lib/gold-price-refresh";

export const dynamic = "force-dynamic";

// Runs on Vercel Cron (see vercel.json). Writes one row per fetch so the
// dashboard reads from the DB — never calls goldprice.dev on page load.
export async function GET(req: NextRequest) {
  const authHeader = req.headers.get("authorization");
  if (authHeader !== `Bearer ${process.env.CRON_SECRET}`) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const result = await refreshGoldPriceIfStale(true);
  return NextResponse.json({ ok: true, ...result });
}
