import { sql } from "drizzle-orm";
import { db } from "@/lib/db";

let pending: Promise<void> | null = null;

/** Small additive upgrades, safe to run more than once on production. */
export function ensureOperationalFields() {
  if (!pending) pending = (async () => {
    await db.execute(sql`ALTER TABLE dnevnik_zapisi ADD COLUMN IF NOT EXISTS slika text`);
    await db.execute(sql`ALTER TABLE dnevnik_zapisi ADD COLUMN IF NOT EXISTS video_url text`);
    // A journal can have several entries on the same day; old installations
    // used a unique date constraint which made "new entry" overwrite a note.
    await db.execute(sql`ALTER TABLE dnevnik_zapisi DROP CONSTRAINT IF EXISTS dnevnik_zapisi_datum_key`);
    await db.execute(sql`ALTER TABLE radni_nalozi ADD COLUMN IF NOT EXISTS slika text`);
    await db.execute(sql`ALTER TABLE products ADD COLUMN IF NOT EXISTS minimum_price real`);
    // Existing manual price becomes the protected floor once, never overwritten.
    await db.execute(sql`UPDATE products SET minimum_price = regular_price WHERE minimum_price IS NULL AND regular_price IS NOT NULL`);
  })();
  return pending;
}
