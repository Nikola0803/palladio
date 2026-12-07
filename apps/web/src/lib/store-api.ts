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
const CART_TOKEN_KEY = "palladio:woo-cart-token";
const CART_NONCE_KEY = "palladio:woo-cart-nonce";
const CART_SNAPSHOT_KEY = "palladio:woo-cart-snapshot";
let storeNonce = typeof window === "undefined" ? "" : window.localStorage.getItem(CART_NONCE_KEY) || "";
let cartToken = typeof window === "undefined" ? "" : window.localStorage.getItem(CART_TOKEN_KEY) || "";

export async function storeApiFetch<T = any>(path: string, options: RequestInit = {}): Promise<T> {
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
  if (nextNonce) {
    storeNonce = nextNonce;
    window.localStorage.setItem(CART_NONCE_KEY, nextNonce);
  }
  if (nextCartToken) {
    cartToken = nextCartToken;
    window.localStorage.setItem(CART_TOKEN_KEY, nextCartToken);
  }
  if (!res.ok) {
    const body = await res.text();
    throw new Error(`Store API error ${res.status}: ${body}`);
  }
  const data = await res.json() as T;
  if (path === "/cart" || path.startsWith("/cart/")) {
    window.localStorage.setItem(CART_SNAPSHOT_KEY, JSON.stringify(data));
  }
  return data;
}

export const CART_EVENT = "palladio:cart-changed";
export const CART_OPTIMISTIC_EVENT = "palladio:cart-optimistic";
const notify = <T,>(v: T): T => {
  window.dispatchEvent(new Event(CART_EVENT));
  return v;
};

export function getCart() {
  return storeApiFetch("/cart");
}

export function getCachedCart<T = any>(): T | null {
  try {
    const snapshot = window.localStorage.getItem(CART_SNAPSHOT_KEY);
    return snapshot ? JSON.parse(snapshot) as T : null;
  } catch {
    return null;
  }
}

export function addToCart(
  id: number,
  quantity = 1,
  variation?: { attribute: string; value: string }[]
) {
  // Update the interface immediately. The CRM proxy obtains a Woo nonce
  // server-side when needed, avoiding an extra browser round-trip on a first
  // add while the actual cart update finishes in the background.
  window.dispatchEvent(new CustomEvent(CART_OPTIMISTIC_EVENT, { detail: { quantity } }));
  const payload: Record<string, unknown> = { id, quantity };
  if (variation?.length) payload.variation = variation;
  return storeApiFetch("/cart/add-item", {
    method: "POST",
    body: JSON.stringify(payload),
  }).then(notify);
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
