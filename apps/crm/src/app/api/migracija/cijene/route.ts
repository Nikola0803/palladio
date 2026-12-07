import { NextRequest, NextResponse } from "next/server";
import { request } from "https";
import { eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { products } from "@/lib/db/schema";
import { getSessionUser } from "@/lib/auth";

const LEGACY_IP = "91.234.46.99";
const HOST = "palladio.hr";

type LegacyProduct = { id: number; categories?: { name: string }[]; prices?: { regular_price?: string; sale_price?: string; price?: string; currency_minor_unit?: number } };
function legacyProducts(page: number): Promise<LegacyProduct[]> {
  return new Promise((resolve, reject) => {
    const req = request({ hostname: HOST, servername: HOST, port: 443, path: `/wp-json/wc/store/v1/products?per_page=100&page=${page}`, lookup: (_h, options, cb) => options.all ? cb(null, [{ address: LEGACY_IP, family: 4 }]) : cb(null, LEGACY_IP, 4) }, (res) => {
      const chunks: Buffer[] = []; res.on("data", (c) => chunks.push(Buffer.from(c))); res.on("end", () => { try { resolve(JSON.parse(Buffer.concat(chunks).toString())); } catch (e) { reject(e); } });
    }); req.on("error", reject); req.end();
  });
}

export async function POST(req: NextRequest) {
  const user = await getSessionUser(req);
  if (!user || user.uloga !== "admin") return NextResponse.json({ error: "Nije dozvoljeno." }, { status: 403 });
  const old = [...await legacyProducts(1), ...await legacyProducts(2)];
  let restored = 0;
  for (const item of old) {
    if (item.categories?.some((c) => /cad design/i.test(c.name))) continue;
    const p = item.prices; if (!p) continue;
    const divisor = 10 ** (p.currency_minor_unit ?? 2);
    const regular = Number(p.regular_price || p.price) / divisor;
    const sale = p.sale_price ? Number(p.sale_price) / divisor : null;
    if (!Number.isFinite(regular) || regular <= 0) continue;
    const updated = await db.update(products).set({ regularPrice: regular, salePrice: sale }).where(eq(products.id, item.id)).returning({ id: products.id });
    restored += updated.length;
  }
  return NextResponse.json({ ok: true, restored });
}
