import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { kupci } from "@/lib/db/schema";

export async function POST(req: NextRequest) {
  const body = await req.json().catch(() => null);
  const ime = String(body?.ime || "").trim();
  const email = String(body?.email || "").trim().toLowerCase();
  if (!ime || !/^\S+@\S+\.\S+$/.test(email)) return NextResponse.json({ error: "Ime i ispravan email su obavezni." }, { status: 400 });
  const [kupac] = await db.insert(kupci).values({
    ime, email, telefon: String(body?.telefon || "").trim() || null,
    grad: String(body?.grad || "").trim() || null, napomena: String(body?.napomena || "").trim() || null,
    kreiran: new Date().toISOString(),
  }).onConflictDoUpdate({ target: kupci.email, set: { ime, telefon: String(body?.telefon || "").trim() || null, grad: String(body?.grad || "").trim() || null } }).returning();
  return NextResponse.json({ kupac }, { status: 201 });
}
