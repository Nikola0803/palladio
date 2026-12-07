import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { kamenje, potrosniMaterijal, sirovine } from "@/lib/db/schema";

const text = (value: unknown) => String(value ?? "").trim();
const number = (value: unknown) => Number(value);

export async function POST(req: NextRequest) {
  const body = await req.json();
  const type = text(body.type);
  const datum = text(body.datum);
  const smjer = text(body.smjer) || "ulaz";
  const status = text(body.status) || "na_stanju";

  if (!datum || !["sirovina", "kamen", "potrosni"].includes(type) || !["ulaz", "izlaz"].includes(smjer)) {
    return NextResponse.json({ error: "Neispravan unos materijala." }, { status: 400 });
  }

  if (type === "sirovina") {
    const kolicinaG = number(body.kolicina);
    const cistoca = number(body.cistoca);
    if (!text(body.naziv) || !Number.isFinite(kolicinaG) || kolicinaG <= 0 || !Number.isInteger(cistoca)) {
      return NextResponse.json({ error: "Unesite metal, čistoću i količinu u gramima." }, { status: 400 });
    }
    const [row] = await db.insert(sirovine).values({
      datum, vrstaMetala: text(body.naziv), cistoca, kolicinaG, smjer, status,
      dobavljac: text(body.dobavljac) || null, brojDokumenta: text(body.brojDokumenta) || null,
      cijenaPoG: Number.isFinite(number(body.cijenaPoJed)) ? number(body.cijenaPoJed) : null,
      ukupno: Number.isFinite(number(body.cijenaPoJed)) ? kolicinaG * number(body.cijenaPoJed) : null,
      napomena: text(body.napomena) || null,
    }).returning();
    return NextResponse.json({ row }, { status: 201 });
  }

  const kolicina = number(body.kolicina);
  if (!text(body.naziv) || !Number.isFinite(kolicina) || kolicina <= 0) {
    return NextResponse.json({ error: "Unesite naziv i količinu." }, { status: 400 });
  }
  const cijenaPoJed = Number.isFinite(number(body.cijenaPoJed)) ? number(body.cijenaPoJed) : null;
  const common = {
    datum, smjer, status, dobavljac: text(body.dobavljac) || null,
    brojDokumenta: text(body.brojDokumenta) || null, napomena: text(body.napomena) || null,
  };

  if (type === "kamen") {
    const [row] = await db.insert(kamenje).values({
      ...common, vrsta: text(body.naziv), kolicinaKom: kolicina,
      velicinaKarat: text(body.velicinaKarat) || null, cijenaPoKom: cijenaPoJed,
      ukupno: cijenaPoJed === null ? null : kolicina * cijenaPoJed,
    }).returning();
    return NextResponse.json({ row }, { status: 201 });
  }

  const [row] = await db.insert(potrosniMaterijal).values({
    ...common, nazivMaterijala: text(body.naziv), jedinica: text(body.jedinica) || "kom",
    kolicina, cijenaPoJed, ukupno: cijenaPoJed === null ? null : kolicina * cijenaPoJed,
  }).returning();
  return NextResponse.json({ row }, { status: 201 });
}
