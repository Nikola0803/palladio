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
  const { id, datum, sadrzaj, slika, videoUrl } = await req.json();

  if (!datum || typeof sadrzaj !== "string") {
    return NextResponse.json({ error: "Nevažeći podaci" }, { status: 400 });
  }

  const values = { datum, sadrzaj, slika: typeof slika === "string" ? slika : null, videoUrl: typeof videoUrl === "string" ? videoUrl : null, azuriran: new Date().toISOString() };
  if (typeof id === "number") {
    const [zapis] = await db.update(dnevnikZapisi).set(values).where(eq(dnevnikZapisi.id, id)).returning();
    return NextResponse.json({ zapis });
  }
  const [zapis] = await db.insert(dnevnikZapisi).values(values).returning();
  return NextResponse.json({ zapis });
}

export async function DELETE(req: NextRequest) {
  await ensureOperationalFields();
  const { id } = await req.json();
  if (typeof id !== "number") return NextResponse.json({ error: "ID zapisa je obavezan" }, { status: 400 });
  await db.delete(dnevnikZapisi).where(eq(dnevnikZapisi.id, id));
  return NextResponse.json({ ok: true });
}
