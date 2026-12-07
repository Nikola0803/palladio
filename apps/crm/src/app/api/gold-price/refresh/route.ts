import { NextResponse } from "next/server";
import { refreshGoldPriceIfStale } from "@/lib/gold-price-refresh";

export const dynamic = "force-dynamic";

// Protected by the CRM middleware. This is the on-demand counterpart to the
// Vercel cron, useful immediately after entering/changing an API key.
export async function POST() {
  try {
    const result = await refreshGoldPriceIfStale(true);
    return NextResponse.json({ ok: true, ...result });
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : "Cijena zlata nije dohvaćena." }, { status: 502 });
  }
}
