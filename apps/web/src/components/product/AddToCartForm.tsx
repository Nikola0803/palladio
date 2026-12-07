import { useState } from "react";
import { addToCart } from "../../lib/store-api";

export default function AddToCartForm({
  productId,
  inStock,
  variation,
  requiresVariation = false,
}: {
  productId: number;
  inStock: boolean;
  variation?: { attribute: string; value: string }[];
  requiresVariation?: boolean;
}) {
  const [quantity, setQuantity] = useState(1);
  const [status, setStatus] = useState<"idle" | "loading" | "success" | "error">("idle");

  async function handleAddToCart() {
    if (requiresVariation && !variation?.length) { setStatus("error"); return; }
    setStatus("loading");
    const request = addToCart(productId, quantity, variation);
    // The cart badge and button acknowledge the click immediately; WooCommerce
    // continues syncing in the background rather than making the shopper wait.
    setStatus("success");
    try {
      await request;
    } catch (err) {
      console.error(err);
      setStatus("error");
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-4">
        <label htmlFor="qty" className="tracked-label text-sm">
          Quantity
        </label>
        <select
          id="qty"
          value={quantity}
          onChange={(e) => setQuantity(Number(e.target.value))}
          className="border border-black px-3 py-2 text-sm"
        >
          {[1, 2, 3, 4, 5].map((n) => (
            <option key={n} value={n}>
              {n}
            </option>
          ))}
        </select>
      </div>

      <button
        onClick={handleAddToCart}
        disabled={!inStock || status === "loading"}
        className="btn-solid w-full disabled:opacity-40 disabled:cursor-not-allowed"
      >
        {!inStock ? "Out of Stock" : status === "loading" ? "Adding..." : status === "success" ? "Added to Bag" : "Add to Bag"}
      </button>

      {status === "error" && (
        <p className="text-xs text-red-600">
          {requiresVariation && !variation?.length ? "Please select a metal colour before adding this piece." : "We couldn&apos;t add this item to the bag. Please try again in a moment."}
        </p>
      )}
    </div>
  );
}
