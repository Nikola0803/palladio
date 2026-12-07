type WooKredencijali = {
  siteUrl: string;
  consumerKey: string;
  consumerSecret: string;
};

async function wooFetch(
  { siteUrl, consumerKey, consumerSecret }: WooKredencijali,
  putanja: string,
  options: RequestInit = {}
) {
  const url = new URL(
    `${siteUrl.replace(/\/$/, "")}/wp-json/wc/v3/${putanja}`
  );
  url.searchParams.set("consumer_key", consumerKey);
  url.searchParams.set("consumer_secret", consumerSecret);

  const res = await fetch(url.toString(), {
    headers: { Accept: "application/json" },
    cache: "no-store",
    ...options,
  });

  if (!res.ok) {
    const tijelo = await res.text();
    throw new Error(`WooCommerce API ${res.status}: ${tijelo.slice(0, 200)}`);
  }

  return res.json();
}

export async function wooDohvatiProizvode(kred: WooKredencijali, perPage = 20) {
  return wooFetch(kred, `products?per_page=${perPage}&status=publish`);
}

export async function wooDohvatiNarudzbe(kred: WooKredencijali, perPage = 20) {
  return wooFetch(kred, `orders?per_page=${perPage}`);
}

export async function wooDohvatiKupce(kred: WooKredencijali, perPage = 20) {
  return wooFetch(kred, `customers?per_page=${perPage}`);
}

export async function wooOznaciNarudzbuPlacenom(kred: WooKredencijali, orderId: number, transactionId: string) {
  return wooFetch(kred, `orders/${orderId}`, {
    method: "PUT",
    headers: { "Content-Type": "application/json", Accept: "application/json" },
    body: JSON.stringify({ status: "processing", transaction_id: transactionId }),
  });
}

export async function wooAzurirajCijenuProizvoda(kred: WooKredencijali, productId: number, price: number) {
  return wooFetch(kred, `products/${productId}`, {
    method: "PUT",
    headers: { "Content-Type": "application/json", Accept: "application/json" },
    body: JSON.stringify({ regular_price: price.toFixed(2), sale_price: "" }),
  });
}

/** Keep every Woo variation at the parent product's published price. This is
 * used while Palladio offers metal colours at one price, so cart/checkout can
 * never show a different amount after a colour is selected. */
export async function wooAzurirajCijeneVarijacija(kred: WooKredencijali, productId: number, price: number, pricesByColour: Record<string, number> = {}) {
  const variations = await wooFetch(kred, `products/${productId}/variations?per_page=100`) as Array<{ id: number; attributes?: Array<{ option?: string }> }>;
  await Promise.all(variations.map((variation) => {
    const colour = variation.attributes?.map((attribute) => attribute.option || "").find((option) => Object.keys(pricesByColour).some((candidate) => candidate.toLowerCase() === option.toLowerCase()));
    const variationPrice = colour ? pricesByColour[colour] : price;
    return wooFetch(kred, `products/${productId}/variations/${variation.id}`, {
    method: "PUT",
    headers: { "Content-Type": "application/json", Accept: "application/json" },
    body: JSON.stringify({ regular_price: variationPrice.toFixed(2), sale_price: "" }),
  });
  }));
}
