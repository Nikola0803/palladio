import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { products } from "@/lib/db/schema";
import { and, eq, notIlike } from "drizzle-orm";

export const dynamic = "force-dynamic";

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type",
};

export async function OPTIONS() {
  return new NextResponse(null, { status: 204, headers: CORS });
}

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const parentOnly = searchParams.get("parent_only") === "1";

  // Pull all published parent products to extract unique categories
  const rows = await db
    .select({ categories: products.categories, images: products.images })
    .from(products)
    .where(and(eq(products.published, true), notIlike(products.categories, "%CAD Design%")));

  // Count products per category
  const counts = new Map<string, number>();
  const categoryImages = new Map<string, string>();
  for (const row of rows) {
    if (!row.categories) continue;
    for (const cat of row.categories.split(",")) {
      const name = cat.trim();
      if (name) {
        counts.set(name, (counts.get(name) || 0) + 1);
        if (!categoryImages.has(name) && row.images) {
          try {
            const image = JSON.parse(row.images)?.find((url: unknown) => typeof url === "string");
            if (image) categoryImages.set(name, image);
          } catch {}
        }
      }
    }
  }

  const categories = Array.from(counts.entries())
    .sort((a, b) => b[1] - a[1])
    .map(([name, count], i) => ({
      id: i + 1,
      name,
      slug: name.toLowerCase().replace(/\s+/g, "-").replace(/[^a-z0-9-]/g, ""),
      description: "",
      count,
      image: categoryImages.get(name) || null,
      parent: 0,
    }));

  return NextResponse.json(categories, {
    headers: {
      ...CORS,
      "Cache-Control": "public, s-maxage=600, stale-while-revalidate=86400",
    },
  });
}
