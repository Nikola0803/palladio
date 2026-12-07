"use client";

import { useMemo, useState } from "react";
import { Check, ImagePlus, Loader2, PenLine, Plus, Trash2, Video } from "lucide-react";

type Zapis = { id: number; datum: string; sadrzaj: string; azuriran: string; slika?: string | null; videoUrl?: string | null };

const DANI_U_SEDMICI = [
  "nedjelja", "ponedjeljak", "utorak", "srijeda",
  "četvrtak", "petak", "subota",
];

function formatDatumPuno(iso: string) {
  const d = new Date(iso + "T00:00:00");
  const dan = DANI_U_SEDMICI[d.getDay()];
  const [g, m, dd] = iso.split("-");
  return `${dan}, ${dd}.${m}.${g}.`;
}

export default function DnevnikClient({
  pocetniZapisi,
  kompaktno = false,
}: {
  pocetniZapisi: Zapis[];
  kompaktno?: boolean;
}) {
  const [zapisi, setZapisi] = useState(pocetniZapisi);
  const danas = useMemo(() => new Date().toISOString().slice(0, 10), []);
  const [odabraniDatum, setOdabraniDatum] = useState(pocetniZapisi[0]?.datum ?? danas);
  const [odabraniId, setOdabraniId] = useState<number | null>(pocetniZapisi[0]?.id ?? null);
  const postojeciZapis = zapisi.find((z) => z.id === odabraniId);
  const [tekst, setTekst] = useState(postojeciZapis?.sadrzaj ?? "");
  const [slika, setSlika] = useState(postojeciZapis?.slika ?? "");
  const [videoUrl, setVideoUrl] = useState(postojeciZapis?.videoUrl ?? "");
  const [spremljeno, setSpremljeno] = useState(false);

  const [uploading, setUploading] = useState<"slika" | "video" | null>(null);
  const [greska, setGreska] = useState("");

  function odaberiZapis(zapis: Zapis) {
    setOdabraniId(zapis.id);
    setOdabraniDatum(zapis.datum);
    setTekst(zapis.sadrzaj);
    setSlika(zapis.slika ?? "");
    setVideoUrl(zapis.videoUrl ?? "");
    setSpremljeno(false);
    setGreska("");
  }

  function noviZapis() {
    setOdabraniId(null);
    setOdabraniDatum(danas);
    setTekst("");
    setSlika("");
    setVideoUrl("");
    setSpremljeno(false);
    setGreska("");
  }

  async function upload(file: File, vrsta: "slika" | "video") {
    if ((vrsta === "slika" && !file.type.startsWith("image/")) || (vrsta === "video" && !file.type.startsWith("video/"))) {
      setGreska(vrsta === "slika" ? "Odaberi datoteku slike." : "Odaberi video datoteku.");
      return;
    }
    setUploading(vrsta); setGreska("");
    const form = new FormData(); form.append("file", file);
    try {
      const res = await fetch("/api/uploads", { method: "POST", body: form });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Upload nije uspio.");
      if (vrsta === "slika") setSlika(data.url); else setVideoUrl(data.url);
    } catch (e) { setGreska(e instanceof Error ? e.message : "Upload nije uspio."); }
    finally { setUploading(null); }
  }

  async function sacuvaj() {
    if (!tekst.trim()) return;
    const res = await fetch("/api/dnevnik", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: odabraniId, datum: odabraniDatum, sadrzaj: tekst, slika, videoUrl }),
    });
    if (res.ok) {
      const { zapis } = await res.json() as { zapis: Zapis };
      setZapisi((prev) => {
        const bezStarog = prev.filter((z) => z.id !== zapis.id);
        return [zapis, ...bezStarog].sort((a, b) => b.datum.localeCompare(a.datum) || b.id - a.id);
      });
      setOdabraniId(zapis.id);
      setSpremljeno(true);
      setTimeout(() => setSpremljeno(false), 2000);
    }
  }

  async function obrisi() {
    if (!postojeciZapis || !confirm("Obrisati ovaj zapis?")) return;
    const res = await fetch("/api/dnevnik", { method: "DELETE", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id: postojeciZapis.id }) });
    if (res.ok) { setZapisi((prev) => prev.filter((z) => z.id !== postojeciZapis.id)); noviZapis(); }
  }

  return (
    <div className={kompaktno ? "" : "grid grid-cols-1 lg:grid-cols-[1fr_320px] gap-6"}>
      <div className="rounded-md border border-ink-700 bg-ink-800 shadow-card p-5">
        <div className="flex items-center justify-between mb-3">
          <div className="flex items-center gap-2">
            <PenLine size={15} className="text-gold" strokeWidth={1.75} />
            <span className="text-sm font-medium text-ink-100 capitalize">
              {formatDatumPuno(odabraniDatum)}
            </span>
          </div>
          {!kompaktno && (
            <div className="flex gap-2">
              <input type="date" value={odabraniDatum} max={danas} onChange={(e) => setOdabraniDatum(e.target.value)} className="text-xs bg-ink-900 border border-ink-700 rounded-md px-2 py-1 text-ink-100" />
              <button onClick={noviZapis} className="flex items-center gap-1 rounded-md border border-gold px-2 py-1 text-xs text-gold hover:bg-gold-dim"><Plus size={13} /> Novi</button>
            </div>
          )}
        </div>
        <textarea
          value={tekst}
          onChange={(e) => setTekst(e.target.value)}
          placeholder="Šta si radio danas, kakvi su bili problemi (ljevanje, itd.)..."
          rows={kompaktno ? 3 : 6}
          className="w-full bg-ink-900 border border-ink-700 rounded-md px-3 py-2 text-sm text-ink-100 placeholder:text-ink-400 focus:outline-none focus:ring-1 focus:ring-gold resize-none"
        />
        {!kompaktno && <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mt-3">
          {(["slika", "video"] as const).map((vrsta) => {
            const isImage = vrsta === "slika"; const value = isImage ? slika : videoUrl;
            return <label key={vrsta} onDragOver={(e) => e.preventDefault()} onDrop={(e) => { e.preventDefault(); const file = e.dataTransfer.files[0]; if (file) upload(file, vrsta); }} className="relative flex min-h-28 cursor-pointer flex-col items-center justify-center rounded-md border border-dashed border-ink-600 bg-ink-900 p-3 text-center hover:border-gold">
              <input type="file" accept={isImage ? "image/*" : "video/*"} className="sr-only" onChange={(e) => { const file = e.target.files?.[0]; if (file) upload(file, vrsta); }} />
              {uploading === vrsta ? <Loader2 className="animate-spin text-gold" size={22} /> : value ? (isImage ? <img src={value} alt="Odabrana slika" className="absolute inset-0 h-full w-full rounded-md object-cover" /> : <><Video size={22} className="text-gold" /><span className="mt-1 text-xs text-ink-100">Video je dodan</span></>) : <><ImagePlus size={22} className="text-gold" /><span className="mt-1 text-xs text-ink-100">{isImage ? "Povuci sliku ili klikni" : "Povuci video ili klikni"}</span><span className="mt-1 text-[10px] text-ink-400">{isImage ? "JPG, PNG, WEBP" : "MP4, MOV, WEBM"}</span></>}
              {value && isImage && <span className="absolute bottom-1 rounded bg-black/70 px-1.5 py-0.5 text-[10px] text-white">Promijeni sliku</span>}
            </label>;
          })}
        </div>}
        {greska && <p className="mt-2 text-xs text-rose">{greska}</p>}
        <div className="flex items-center justify-between mt-3">
          <span className="text-xs text-ink-400">
            {postojeciZapis ? "Uređuješ postojeći zapis" : "Novi zapis"}
          </span>
          <button
            onClick={sacuvaj}
            className="flex items-center gap-1.5 bg-gold text-white px-3 py-1.5 rounded-md text-xs font-medium hover:bg-gold-light transition-colors"
          >
            {spremljeno ? <Check size={13} /> : null}
            {spremljeno ? "Sačuvano" : "Sačuvaj"}
          </button>
          {postojeciZapis && !kompaktno && <button onClick={obrisi} className="text-xs text-rose hover:underline flex items-center gap-1"><Trash2 size={13} /> Obriši</button>}
        </div>
      </div>

      {!kompaktno && (
        <div className="rounded-md border border-ink-700 bg-ink-800 shadow-card overflow-hidden max-h-[480px] overflow-y-auto">
          <div className="px-4 py-3 border-b border-ink-700 sticky top-0 bg-ink-800">
            <div className="flex items-center justify-between"><span className="text-xs uppercase tracking-wide text-ink-400">Svi zapisi ({zapisi.length})</span><button onClick={noviZapis} className="text-xs text-gold hover:underline">+ Novi zapis</button></div>
          </div>
          {zapisi.length === 0 && (
            <div className="px-4 py-6 text-center text-sm text-ink-400">
              Nema zapisa još.
            </div>
          )}
          {zapisi.map((z) => (
            <button
              key={z.id}
              onClick={() => odaberiZapis(z)}
              className={`w-full text-left px-4 py-3 border-b border-ink-700 last:border-b-0 transition-colors ${
                z.id === odabraniId
                  ? "bg-gold-dim"
                  : "hover:bg-ink-900"
              }`}
            >
              <div className="text-xs font-medium text-ink-100 capitalize">
                {formatDatumPuno(z.datum)}
              </div>
              <div className="text-xs text-ink-400 mt-0.5 line-clamp-2">
                {z.sadrzaj}
              </div>
              {(z.slika || z.videoUrl) && <div className="text-[10px] text-gold mt-1">{z.slika ? "slika" : ""}{z.slika && z.videoUrl ? " · " : ""}{z.videoUrl ? "video" : ""}</div>}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
