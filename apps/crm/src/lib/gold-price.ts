const TROY_OUNCE_IN_GRAMS = 31.1035;

type GoldPriceResult = {
  eurPoUnci: number;
  eurPoGramu925: number | null;
  eurPoGramu750: number;
  eurPoGramu585: number;
};

/**
 * Fetches live XAU spot in EUR from api.goldprice.dev and derives per-gram
 * prices for 14K and 18K gold. Sterling silver is fetched separately as XAG;
 * it must never be derived from a gold spot quote.
 *
 * Works without a key (free anonymous tier, lower rate limit — 30/day per
 * their header notice). Pass a ga_live_... key (from goldprice.dev/onboarding)
 * for the higher quota; it's sent as a Bearer token, not a query param.
 *
 * NOTE: this is api.goldprice.dev — NOT the unrelated data-asg.goldprice.org
 * endpoint, which now blocks non-browser traffic with a 403 regardless of
 * any key. Easy to confuse since both are branded "goldprice".
 */
export async function fetchGoldPrice(apiKeyOverride?: string): Promise<GoldPriceResult> {
  const key = apiKeyOverride || process.env.GOLDPRICE_API_KEY;

  const headers = key ? { Authorization: `Bearer ${key}` } : undefined;
  const res = await fetch("https://api.goldprice.dev/v1/prices?symbol=XAU-EUR-SPOT", {
    cache: "no-store",
    headers,
  });

  if (!res.ok) {
    throw new Error(`goldprice.dev request failed: ${res.status}`);
  }

  const data = await res.json();
  const eurPoUnci: number = Number(data.symbols?.[0]?.price);

  if (!eurPoUnci) {
    throw new Error("Unexpected response shape from goldprice.dev");
  }

  const eurPoGramuCisto = eurPoUnci / TROY_OUNCE_IN_GRAMS;
  // Silver is optional so a temporary XAG provider failure never prevents
  // 14K/18K product prices from refreshing. Products with 925 configured then
  // keep their protected manual minimum until the next successful refresh.
  const silverRes = await fetch("https://api.goldprice.dev/v1/prices?symbol=XAG-EUR-SPOT", {
    cache: "no-store",
    headers,
  }).catch(() => null);
  let eurPoGramu925: number | null = null;
  if (silverRes?.ok) {
    const silverData = await silverRes.json();
    const eurPoUnciSrebra = Number(silverData.symbols?.[0]?.price);
    if (eurPoUnciSrebra > 0) eurPoGramu925 = round2((eurPoUnciSrebra / TROY_OUNCE_IN_GRAMS) * 0.925);
  }

  return {
    eurPoUnci,
    eurPoGramu925,
    eurPoGramu750: round2(eurPoGramuCisto * 0.75),
    eurPoGramu585: round2(eurPoGramuCisto * 0.585),
  };
}

function round2(n: number) {
  return Math.round(n * 100) / 100;
}

