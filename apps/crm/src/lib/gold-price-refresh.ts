import { desc } from "drizzle-orm";
import { db } from "@/lib/db";
import { cijenaZlataPovijest } from "@/lib/db/schema";
import { fetchGoldPrice } from "@/lib/gold-price";
import { repriceConfiguredCatalog } from "@/lib/gold-repricing";
import { getPostavka } from "@/lib/settings";
import { wooAzurirajCijeneVarijacija, wooAzurirajCijenuProizvoda } from "@/lib/woocommerce";

// A free goldprice.dev account allows a limited number of requests per day.
// Four-hour freshness keeps public product views current without spending a
// request for every shopper who opens a product page.
const REFRESH_INTERVAL_MS = 4 * 60 * 60 * 1000;

export async function refreshGoldPriceIfStale(force = false) {
  const [latest] = await db
    .select()
    .from(cijenaZlataPovijest)
    .orderBy(desc(cijenaZlataPovijest.vrijeme))
    .limit(1);

  const isFresh = latest && Date.now() - new Date(latest.vrijeme).getTime() < REFRESH_INTERVAL_MS;
  if (!force && isFresh) return { price: latest, refreshed: false };

  const price = await fetchGoldPrice((await getPostavka("GOLDPRICE_API_KEY")) || undefined);
  const [saved] = await db
    .insert(cijenaZlataPovijest)
    .values({
      vrijeme: new Date().toISOString(),
      cijenaEurPoUnci: price.eurPoUnci,
      cijenaEurPoGramu925: price.eurPoGramu925,
      cijenaEurPoGramu750: price.eurPoGramu750,
      cijenaEurPoGramu585: price.eurPoGramu585,
    })
    .returning();

  const changed = await repriceConfiguredCatalog({
    cijenaEurPoGramu585: price.eurPoGramu585,
    cijenaEurPoGramu750: price.eurPoGramu750,
    cijenaEurPoGramu925: price.eurPoGramu925,
  });
  const siteUrl = (await getPostavka("WC_SITE_URL")) || await getPostavka("WP_SITE_URL");
  const consumerKey = await getPostavka("WOOCOMMERCE_CONSUMER_KEY");
  const consumerSecret = await getPostavka("WOOCOMMERCE_CONSUMER_SECRET");

  if (siteUrl && consumerKey && consumerSecret) {
    await Promise.all(
      changed.map((product) =>
        Promise.all([
          wooAzurirajCijenuProizvoda({ siteUrl, consumerKey, consumerSecret }, product.id, product.price),
          wooAzurirajCijeneVarijacija({ siteUrl, consumerKey, consumerSecret }, product.id, product.price),
        ])
          // WooCommerce synchronization must not make the storefront stale.
          .catch(() => null)
      )
    );
  }

  return { price: saved, refreshed: true, repriced: changed.length };
}
