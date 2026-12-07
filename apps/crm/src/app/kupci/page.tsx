import { db } from "@/lib/db";
import { kupci, narudzbe } from "@/lib/db/schema";
import { desc, eq, sql } from "drizzle-orm";
import KupciClient from "@/components/KupciClient";

export default async function KupciPage() {
  const rows = await db.select({ id: kupci.id, ime: kupci.ime, email: kupci.email, telefon: kupci.telefon, grad: kupci.grad, kreiran: kupci.kreiran, brojNarudzbi: sql<number>`count(${narudzbe.id})::int`, ukupnoPotroseno: sql<number>`coalesce(sum(${narudzbe.iznos}), 0)` }).from(kupci).leftJoin(narudzbe, eq(narudzbe.kupacEmail, kupci.email)).groupBy(kupci.id).orderBy(desc(kupci.kreiran));
  return (
    <div className="p-4 sm:p-6 lg:p-8 max-w-[1400px]"><header className="mb-6"><h1 className="font-display text-3xl text-ink-100">Kupci</h1><p className="mt-1 text-sm text-ink-400">Kupci iz narudžbi, payment linkova i ručnog unosa.</p></header><KupciClient initial={rows.map((r) => ({ ...r, ukupnoPotroseno: Number(r.ukupnoPotroseno || 0) }))} /></div>
  );
}
