import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { cijenaZlataPovijest, products } from "@/lib/db/schema";
import { desc, eq } from "drizzle-orm";
import { ensureOperationalFields } from "@/lib/schema-upgrades";
import { getPostavka } from "@/lib/settings";
import { wooAzurirajCijeneVarijacija, wooAzurirajCijenuProizvoda } from "@/lib/woocommerce";

function optionalText(value: unknown) {
  return typeof value === "string" ? value.trim() || null : null;
}

function optionalNumber(value: unknown) {
  if (value === "" || value === null || value === undefined) return null;
  const number = Number(value);
  return Number.isFinite(number) && number >= 0 ? number : null;
}

function parseImages(value: unknown) {
  if (!Array.isArray(value)) return null;
  return value.filter((url): url is string => typeof url === "string" && url.trim().length > 0);
}

function parseAttributes(value: unknown) {
  return Array.isArray(value) ? value : null;
}

function perGram(purity: string | null, price: { cijenaEurPoGramu585: number | null; cijenaEurPoGramu750: number | null; cijenaEurPoGramu925: number | null } | undefined) {
  if (!price) return null;
  if (purity === "585") return price.cijenaEurPoGramu585;
  if (purity === "750") return price.cijenaEurPoGramu750;
  if (purity === "925") return price.cijenaEurPoGramu925;
  return null;
}

function effectivePrice(minimumPrice: number | null, totalWeight: string | null, purity: string | null, latestPrice: { cijenaEurPoGramu585: number | null; cijenaEurPoGramu750: number | null; cijenaEurPoGramu925: number | null } | undefined) {
  const grams = Number(totalWeight);
  const gramValue = perGram(purity, latestPrice);
  if (!gramValue || !Number.isFinite(grams) || grams <= 0) return minimumPrice;
  const marketPrice = Math.round(grams * gramValue * 100) / 100;
  // The manually entered amount is a protected floor. Spot pricing takes over
  // only after a meaningful (5%) increase, not on normal daily noise.
  return minimumPrice && marketPrice <= minimumPrice * 1.05 ? minimumPrice : marketPrice;
}

export async function GET(_req: NextRequest, { params }: { params: { id: string } }) {
  const id = Number(params.id);
  if (!Number.isInteger(id)) return NextResponse.json({ error: "Neispravan proizvod" }, { status: 400 });
  const [product] = await db.select().from(products).where(eq(products.id, id)).limit(1);
  if (!product) return NextResponse.json({ error: "Proizvod nije pronađen" }, { status: 404 });
  return NextResponse.json(product);
}

export async function PUT(req: NextRequest, { params }: { params: { id: string } }) {
  await ensureOperationalFields();
  const id = Number(params.id);
  if (!Number.isInteger(id)) return NextResponse.json({ error: "Neispravan proizvod" }, { status: 400 });

  const body = await req.json();
  const name = optionalText(body.name);
  if (!name) return NextResponse.json({ error: "Naziv proizvoda je obavezan" }, { status: 400 });
  const images = parseImages(body.images);
  if (!images) return NextResponse.json({ error: "Slike moraju biti lista URL-ova" }, { status: 400 });
  const attributes = parseAttributes(body.attributes);
  if (!attributes) return NextResponse.json({ error: "Varijacije moraju biti lista opcija" }, { status: 400 });
  const minimumPrice = optionalNumber(body.minimumPrice ?? body.regularPrice);
  const metalPurity = optionalText(body.metalPurity);
  const totalWeight = optionalText(body.totalWeight);
  const [latestPrice] = await db.select().from(cijenaZlataPovijest).orderBy(desc(cijenaZlataPovijest.vrijeme)).limit(1);
  const regularPrice = effectivePrice(minimumPrice, totalWeight, metalPurity, latestPrice);

  const [updated] = await db.update(products).set({
    name,
    slug: optionalText(body.slug),
    sku: optionalText(body.sku),
    shortDescription: optionalText(body.shortDescription),
    description: optionalText(body.description),
    categories: optionalText(body.categories),
    // `regular_price` is always the price published on the site.  The manual
    // input is stored separately so scheduled repricing never loses its floor.
    regularPrice,
    minimumPrice,
    salePrice: optionalNumber(body.salePrice),
    metalPurity,
    totalWeight,
    published: body.published === true,
    images: JSON.stringify(images),
    attributes,
  }).where(eq(products.id, id)).returning();

  if (!updated) return NextResponse.json({ error: "Proizvod nije pronađen" }, { status: 404 });
  // WooCommerce remains the checkout source. Mirror the effective parent
  // price to every existing colour variation so the bag cannot diverge from
  // the product page. A missing Woo configuration must not block CRM edits.
  if (regularPrice !== null) {
    const pricesByColour = Object.fromEntries(
      attributes
        .find((attribute: any) => attribute?.name === "PALLADIO_COLOUR_VARIATIONS")?.variations
        ?.flatMap((variation: any) => {
          const price = optionalNumber(variation?.price);
          return typeof variation?.colour === "string" && price !== null ? [[variation.colour, price]] : [];
        }) || []
    ) as Record<string, number>;
    const [siteUrl, consumerKey, consumerSecret] = await Promise.all([
      getPostavka("WC_SITE_URL").then((value) => value || getPostavka("WP_SITE_URL")),
      getPostavka("WOOCOMMERCE_CONSUMER_KEY"),
      getPostavka("WOOCOMMERCE_CONSUMER_SECRET"),
    ]);
    if (siteUrl && consumerKey && consumerSecret) {
      const credentials = { siteUrl, consumerKey, consumerSecret };
      await Promise.all([
        wooAzurirajCijenuProizvoda(credentials, id, regularPrice),
        wooAzurirajCijeneVarijacija(credentials, id, regularPrice, pricesByColour),
      ]).catch(() => null);
    }
  }
  return NextResponse.json(updated);
}
