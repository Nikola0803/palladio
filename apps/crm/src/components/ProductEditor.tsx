"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import type { products } from "@/lib/db/schema";

type Product = typeof products.$inferSelect;

function parseImages(images: string | null) {
  try {
    const result = images ? JSON.parse(images) : [];
    return Array.isArray(result) ? result.filter((image): image is string => typeof image === "string") : [];
  } catch {
    return [];
  }
}

type GoldPrice = { vrijeme: string; cijenaEurPoGramu585: number | null; cijenaEurPoGramu750: number | null; cijenaEurPoGramu925: number | null };
const METAL_COLOURS = ["Yellow Gold", "White Gold", "Rose Gold", "Silver"];
type ColourVariation = { colour: string; price: string; images: string[] };

function colourOptions(attributes: unknown): string[] {
  if (!Array.isArray(attributes)) return [];
  const colour = attributes.find((item: any) => /colou?r|metal/i.test(String(item?.name || "")));
  return Array.isArray(colour?.options) ? colour.options.map(String).filter((value: string) => METAL_COLOURS.includes(value)) : [];
}

function nonColourAttributes(attributes: unknown) {
  return Array.isArray(attributes) ? attributes.filter((item: any) => !/colou?r|metal|palladio_colour_variations/i.test(String(item?.name || ""))) : [];
}

function colourVariations(attributes: unknown): ColourVariation[] {
  if (!Array.isArray(attributes)) return [];
  const saved = attributes.find((item: any) => item?.name === "PALLADIO_COLOUR_VARIATIONS")?.variations;
  if (!Array.isArray(saved)) return [];
  return saved.flatMap((item: any) => typeof item?.colour === "string" ? [{
    colour: item.colour,
    price: typeof item.price === "string" ? item.price : "",
    images: Array.isArray(item.images) ? item.images.filter((image: unknown): image is string => typeof image === "string") : [],
  }] : []);
}

export default function ProductEditor({ product, goldPrice }: { product: Product; goldPrice: GoldPrice | null }) {
  const router = useRouter();
  const [form, setForm] = useState({
    name: product.name, slug: product.slug || "", sku: product.sku || "",
    shortDescription: product.shortDescription || "", description: product.description || "",
    categories: product.categories || "", minimumPrice: (product.minimumPrice ?? product.regularPrice)?.toString() || "",
    salePrice: product.salePrice?.toString() || "", published: product.published ?? true,
    metalPurity: product.metalPurity || "585", totalWeight: product.totalWeight || "",
    metalColours: colourOptions(product.attributes),
    images: parseImages(product.images),
    colourVariations: colourVariations(product.attributes),
  });
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState("");
  const [error, setError] = useState("");
  const set = (field: keyof typeof form, value: string | boolean) => setForm((current) => ({ ...current, [field]: value }));
  const input = "mt-1 w-full rounded-md border border-ink-600 bg-ink-900 px-3 py-2 text-sm text-ink-100 outline-none focus:border-gold";
  const label = "block text-sm font-medium text-ink-200";
  const goldPerGram = form.metalPurity === "925" ? goldPrice?.cijenaEurPoGramu925 : form.metalPurity === "750" ? goldPrice?.cijenaEurPoGramu750 : goldPrice?.cijenaEurPoGramu585;
  const metalValue = goldPerGram && Number(form.totalWeight) > 0 ? Math.round(goldPerGram * Number(form.totalWeight) * 100) / 100 : null;
  const minimumPrice = Number(form.minimumPrice) || 0;
  const calculatedPrice = metalValue && metalValue > minimumPrice * 1.05 ? metalValue : minimumPrice;

  async function upload(file: File, target: "product" | string) {
    setUploading(target);
    setError("");
    const data = new FormData();
    data.set("file", file);
    const response = await fetch("/api/uploads", { method: "POST", body: data });
    const body = await response.json().catch(() => ({}));
    setUploading("");
    if (!response.ok || !body.url) { setError(body.error || "Upload slike nije uspio."); return null; }
    return body.url as string;
  }

  function toggleColour(colour: string) {
    setForm((current) => {
      const enabled = current.metalColours.includes(colour);
      return {
        ...current,
        metalColours: enabled ? current.metalColours.filter((value) => value !== colour) : [...current.metalColours, colour],
        colourVariations: enabled ? current.colourVariations.filter((variation) => variation.colour !== colour) : [...current.colourVariations, { colour, price: "", images: [] }],
      };
    });
  }

  function updateVariation(colour: string, update: Partial<ColourVariation>) {
    setForm((current) => ({ ...current, colourVariations: current.colourVariations.map((variation) => variation.colour === colour ? { ...variation, ...update } : variation) }));
  }

  async function save(event: React.FormEvent) {
    event.preventDefault();
    setSaving(true); setError("");
    const response = await fetch(`/api/admin/products/${product.id}`, {
      method: "PUT", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ...form, attributes: [...nonColourAttributes(product.attributes), ...(form.metalColours.length ? [{ name: "COLOR", value: form.metalColours.join(", "), options: form.metalColours }, { name: "PALLADIO_COLOUR_VARIATIONS", value: "", variations: form.colourVariations }] : [])] }),
    });
    if (!response.ok) {
      const body = await response.json().catch(() => ({}));
      setError(body.error || "Greška pri spremanju proizvoda."); setSaving(false); return;
    }
    router.push("/proizvodi"); router.refresh();
  }

  return <form onSubmit={save} className="max-w-5xl p-4 sm:p-6 lg:p-8">
    <header className="mb-8 flex flex-wrap items-start justify-between gap-4">
      <div><p className="text-xs uppercase tracking-wide text-gold">Katalog proizvoda</p><h1 className="mt-1 font-display text-3xl text-ink-100">Uredi proizvod</h1><p className="mt-1 text-sm text-ink-400">ID #{product.id}</p></div>
      <div className="flex gap-3"><button type="button" onClick={() => router.push("/proizvodi")} className="rounded-md border border-ink-600 px-4 py-2 text-sm text-ink-200">Odustani</button><button disabled={saving} className="rounded-md bg-gold px-4 py-2 text-sm font-semibold text-ink-900 disabled:opacity-60">{saving ? "Spremanje…" : "Spremi promjene"}</button></div>
    </header>
    {error && <p className="mb-5 rounded-md border border-red-500/40 bg-red-500/10 px-4 py-3 text-sm text-red-300">{error}</p>}
    <div className="grid gap-6 lg:grid-cols-2">
      <section className="space-y-5 rounded-md border border-ink-700 bg-ink-800 p-5 shadow-card"><h2 className="font-display text-xl text-ink-100">Osnovno</h2>
        <label className={label}>Naziv<input required value={form.name} onChange={(e) => set("name", e.target.value)} className={input} /></label>
        <div className="grid gap-4 sm:grid-cols-2"><label className={label}>Slug<input value={form.slug} onChange={(e) => set("slug", e.target.value)} className={input} /></label><label className={label}>SKU<input value={form.sku} onChange={(e) => set("sku", e.target.value)} className={input} /></label></div>
        <label className={label}>Kategorije <span className="font-normal text-ink-400">(zarezom)</span><input value={form.categories} onChange={(e) => set("categories", e.target.value)} className={input} /></label>
        <label className="flex cursor-pointer items-center gap-2 text-sm text-ink-200"><input type="checkbox" checked={form.published} onChange={(e) => set("published", e.target.checked)} className="h-4 w-4 accent-gold" /> Prikazuj proizvod na sajtu</label>
      </section>
      <section className="space-y-5 rounded-md border border-ink-700 bg-ink-800 p-5 shadow-card"><h2 className="font-display text-xl text-ink-100">Cijene</h2>
        <div className="grid gap-4 sm:grid-cols-2"><label className={label}>Ručna minimalna cijena (€)<input inputMode="decimal" value={form.minimumPrice} onChange={(e) => set("minimumPrice", e.target.value)} className={input} /><span className="mt-1 block text-xs font-normal text-ink-400">Ova cijena se nikad ne spušta automatski.</span></label><label className={label}>Akcijska cijena (€)<input inputMode="decimal" value={form.salePrice} onChange={(e) => set("salePrice", e.target.value)} className={input} /><span className="mt-1 block text-xs font-normal text-ink-400">Ostavi prazno ako nema akcije.</span></label></div>
      </section>
    </div>
    <section className="mt-6 space-y-4 rounded-md border border-gold/30 bg-gold/5 p-5 shadow-card"><h2 className="font-display text-xl text-ink-100">Kalkulacija cijene metala</h2><p className="text-sm text-ink-400">Formula je: gramaža × trenutna cijena odabrane čistoće. Ručni minimum ostaje dok tržišna kalkulacija nije barem 5% veća.</p><div className="grid gap-4 sm:grid-cols-2"><label className={label}>Čistoća<select value={form.metalPurity} onChange={(e) => set("metalPurity", e.target.value)} className={input}><option value="585">585 — 14K zlato (58,5%)</option><option value="750">750 — 18K zlato (75%)</option><option value="925">925 — sterling srebro (92,5%)</option></select></label><label className={label}>Gramaža proizvoda<input inputMode="decimal" placeholder="npr. 12.5" value={form.totalWeight} onChange={(e) => set("totalWeight", e.target.value)} className={input} /></label></div>{goldPerGram ? <div className="rounded bg-ink-900/60 px-4 py-3 text-sm text-ink-100">Tržište: <strong>€{goldPerGram.toFixed(2)} / g</strong>{goldPrice && <span className="ml-2 text-ink-400">(ažurirano {new Date(goldPrice.vrijeme).toLocaleString("hr-HR")})</span>} {metalValue ? <><br />Kalkulacija: <strong>{form.totalWeight} g × €{goldPerGram.toFixed(2)} = €{metalValue.toFixed(2)}</strong><br />Cijena na sajtu nakon spremanja: <strong>€{calculatedPrice.toFixed(2)}</strong>{metalValue <= minimumPrice * 1.05 && <span className="ml-2 text-ink-400">(ostaje ručni minimum)</span>}</> : <p className="mt-1 text-ink-400">Unesi gramažu da uključiš tržišnu kalkulaciju.</p>}</div> : <p className="text-sm text-rose">Tržišna cijena još nije spremljena. Cron će je dohvatiti automatski.</p>}</section>
    <section className="mt-6 space-y-4 rounded-md border border-ink-700 bg-ink-800 p-5 shadow-card"><h2 className="font-display text-xl text-ink-100">Dostupni metali / boje</h2><p className="text-sm text-ink-400">Kupac vidi samo označene opcije. Prazna cijena nasljeđuje cijenu proizvoda, tako da su sve boje iste dok ne uneseš posebnu cijenu.</p><div className="flex flex-wrap gap-3">{METAL_COLOURS.map((colour) => <label key={colour} className="flex cursor-pointer items-center gap-2 rounded-md border border-ink-600 px-3 py-2 text-sm text-ink-100"><input type="checkbox" checked={form.metalColours.includes(colour)} onChange={() => toggleColour(colour)} className="accent-gold" />{colour}</label>)}</div>{form.metalColours.length > 0 && <div className="space-y-3 border-t border-ink-700 pt-4">{form.metalColours.map((colour) => { const variation = form.colourVariations.find((item) => item.colour === colour) || { colour, price: "", images: [] }; return <div key={colour} className="rounded-md border border-ink-700 bg-ink-900/60 p-4"><div className="grid gap-3 sm:grid-cols-[1fr_180px]"><p className="self-center text-sm font-medium text-ink-100">{colour}</p><label className={label}>Cijena za {colour} (€)<input inputMode="decimal" value={variation.price} onChange={(event) => updateVariation(colour, { price: event.target.value })} placeholder={`Nasljeđuje €${calculatedPrice.toFixed(2)}`} className={input} /></label></div><div className="mt-3"><p className="text-sm font-medium text-ink-200">Slike za {colour}</p><p className="mt-1 text-xs text-ink-400">Dodaj slike direktno sa računara. Prva postaje glavna kada kupac odabere ovu boju.</p><input type="file" accept="image/*" multiple disabled={uploading === colour} onChange={async (event) => { const files = Array.from(event.target.files || []); const uploaded = (await Promise.all(files.map((file) => upload(file, colour)))).filter((url): url is string => Boolean(url)); if (uploaded.length) updateVariation(colour, { images: [...variation.images, ...uploaded] }); event.currentTarget.value = ""; }} className="mt-3 block w-full text-sm text-ink-300 file:mr-3 file:rounded file:border-0 file:bg-gold file:px-3 file:py-2 file:text-sm file:font-semibold file:text-ink-900" />{uploading === colour && <p className="mt-2 text-xs text-gold">Upload slike…</p>}<div className="mt-3 flex flex-wrap gap-2">{variation.images.map((url) => <div key={url} className="relative"><img src={url} alt={`${colour} pregled`} className="h-20 w-20 rounded object-cover" /><button type="button" onClick={() => updateVariation(colour, { images: variation.images.filter((image) => image !== url) })} className="absolute -right-2 -top-2 rounded-full bg-rose px-2 py-0.5 text-xs text-white">×</button></div>)}</div></div></div>; })}</div>}</section>
    <section className="mt-6 space-y-5 rounded-md border border-ink-700 bg-ink-800 p-5 shadow-card"><h2 className="font-display text-xl text-ink-100">Opis</h2><label className={label}>Kratki opis<textarea value={form.shortDescription} onChange={(e) => set("shortDescription", e.target.value)} rows={3} className={input} /></label><label className={label}>Puni opis<textarea value={form.description} onChange={(e) => set("description", e.target.value)} rows={10} className={input} /></label></section>
    <section className="mt-6 space-y-3 rounded-md border border-ink-700 bg-ink-800 p-5 shadow-card"><h2 className="font-display text-xl text-ink-100">Opće slike proizvoda</h2><p className="text-sm text-ink-400">Dodaj slike direktno sa računara. Za slike specifične po boji koristi sekcije iznad.</p><input type="file" accept="image/*" multiple disabled={uploading === "product"} onChange={async (event) => { const files = Array.from(event.target.files || []); const uploaded = (await Promise.all(files.map((file) => upload(file, "product")))).filter((url): url is string => Boolean(url)); if (uploaded.length) setForm((current) => ({ ...current, images: [...current.images, ...uploaded] })); event.currentTarget.value = ""; }} className="block w-full text-sm text-ink-300 file:mr-3 file:rounded file:border-0 file:bg-gold file:px-3 file:py-2 file:text-sm file:font-semibold file:text-ink-900" />{uploading === "product" && <p className="text-xs text-gold">Upload slike…</p>}<div className="flex flex-wrap gap-3">{form.images.map((url) => <div key={url} className="relative"><img src={url} alt="Pregled proizvoda" className="h-20 w-20 rounded object-cover bg-ink-900" /><button type="button" onClick={() => setForm((current) => ({ ...current, images: current.images.filter((image) => image !== url) }))} className="absolute -right-2 -top-2 rounded-full bg-rose px-2 py-0.5 text-xs text-white">×</button></div>)}</div></section>
  </form>;
}
