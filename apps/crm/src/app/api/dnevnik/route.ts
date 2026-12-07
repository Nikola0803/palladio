import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { dnevnikZapisi } from "@/lib/db/schema";
import { desc, eq } from "drizzle-orm";
import { ensureOperationalFields } from "@/lib/schema-upgrades";

export const dynamic = "force-dynamic";

export async function GET() {
  await ensureOperationalFields();
  const zapisi = await db
    .select()
    .from(dnevnikZapisi)
    .orderBy(desc(dnevnikZapisi.datum));
  return NextResponse.json({ zapisi });
}

export async function POST(req: NextRequest) {
  await ensureOperationalFields();
  const { datum, sadrzaj, slika, videoUrl } = await req.json();

  if (!datum || typeof sadrzaj !== "string") {
    return NextResponse.json({ error: "Nevažeći podaci" }, { status: 400 });
  }

  await db
    .insert(dnevnikZapisi)
    .values({ datum, sadrzaj, slika: typeof slika === "string" ? slika : null, videoUrl: typeof videoUrl === "string" ? videoUrl : null, azuriran: new Date().toISOString() })
    .onConflictDoUpdate({
      target: dnevnikZapisi.datum,
      set: { sadrzaj, slika: typeof slika === "string" ? slika : null, videoUrl: typeof videoUrl === "string" ? videoUrl : null, azuriran: new Date().toISOString() },
    });

  return NextResponse.json({ ok: true });
}

export async function DELETE(req: NextRequest) {
  await ensureOperationalFields();
  const { datum } = await req.json();
  if (!datum) return NextResponse.json({ error: "Datum je obavezan" }, { status: 400 });
  await db.delete(dnevnikZapisi).where(eq(dnevnikZapisi.datum, datum));
  return NextResponse.json({ ok: true });
}
