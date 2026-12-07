/**
 * Client for the public WooCommerce Store API (cart). Cookie-based cart
 * sessions, no API keys required — safe to call from the browser.
 * Docs: https://developer.woocommerce.com/docs/apis/store-api/
 */
import { crmUrl } from "./env";

// palladio.hr now serves the Vercel storefront, while WooCommerce remains on
// the legacy host. The CRM proxy keeps Store API requests and cart sessions
// talking to the correct Woo origin.
const STORE_API_BASE = `${crmUrl(import.meta.env.VITE_CRM_URL)}/api/store`;
let storeNonce = "";
let cartToken = "";

async function storeApiFetch(path: string, options: RequestInit = {}) {
  const res = await fetch(`${STORE_API_BASE}${path}`, {
    ...options,
    credentials: "include",
    headers: {
      "Content-Type": "application/json",
      ...(storeNonce ? { Nonce: storeNonce } : {}),
      ...(cartToken ? { "Cart-Token": cartToken } : {}),
      ...(options.headers || {}),
    },
  });
  const nextNonce = res.headers.get("Nonce");
  const nextCartToken = res.headers.get("Cart-Token");
  if (nextNonce) storeNonce = nextNonce;
  if (nextCartToken) cartToken = nextCartToken;
  if (!res.ok) {
    const body = await res.text();
    throw new Error(`Store API error ${res.status}: ${body}`);
  }
  return res.json();
}

export const CART_EVENT = "palladio:cart-changed";
const notify = <T,>(v: T): T => {
  window.dispatchEvent(new Event(CART_EVENT));
  return v;
};

export function getCart() {
  return storeApiFetch("/cart");
}

export function addToCart(
  id: number,
  quantity = 1,
  variation?: { attribute: string; value: string }[]
) {
  // Woo Store API protects mutations with a nonce returned from /cart. Prime
  // it on the first add; later calls reuse the fresh header returned by Woo.
  const ensureNonce = storeNonce || cartToken ? Promise.resolve() : getCart().then(() => undefined);
  const payload: Record<string, unknown> = { id, quantity };
  if (variation?.length) payload.variation = variation;
  return ensureNonce.then(() => storeApiFetch("/cart/add-item", {
    method: "POST",
    body: JSON.stringify(payload),
  })).then(notify);
}

export async function getStoreProduct(
  id: number
): Promise<{ id: number; type: string; attributes: import("../types/catalog").StoreProductAttribute[]; variations?: import("../types/catalog").StoreProductVariation[] } | null> {
  try {
    return await storeApiFetch(`/products/${id}`);
  } catch {
    return null;
  }
}

export function updateCartItem(key: string, quantity: number) {
  return storeApiFetch("/cart/update-item", {
    method: "POST",
    body: JSON.stringify({ key, quantity }),
  }).then(notify);
}

export function removeCartItem(key: string) {
  return storeApiFetch("/cart/remove-item", {
    method: "POST",
    body: JSON.stringify({ key }),
  }).then(notify);
}
