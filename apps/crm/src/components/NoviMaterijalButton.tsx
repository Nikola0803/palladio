"use client";

import { FormEvent, useState } from "react";
import { PackagePlus, X } from "lucide-react";
import { useRouter } from "next/navigation";

type MaterialType = "sirovina" | "kamen" | "potrosni";

const today = () => new Date().toISOString().slice(0, 10);

export default function NoviMaterijalButton() {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [form, setForm] = useState({
    type: "sirovina" as MaterialType, datum: today(), naziv: "", cistoca: "585", kolicina: "",
    jedinica: "kom", velicinaKarat: "", cijenaPoJed: "", smjer: "ulaz", status: "na_stanju",
    dobavljac: "", brojDokumenta: "", napomena: "",
  });
  const set = (key: keyof typeof form, value: string) => setForm((current) => ({ ...current, [key]: value }));

  async function submit(event: FormEvent) {
    event.preventDefault();
    setSaving(true); setError("");
    const response = await fetch("/api/materijali", {
      method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(form),
    });
    if (!response.ok) {
      const data = await response.json().catch(() => ({}));
      setError(data.error || "Unos nije sačuvan."); setSaving(false); return;
    }
    setOpen(false); setSaving(false); router.refresh();
  }

  return <>
    <button onClick={() => setOpen(true)} className="flex items-center gap-2 border border-gold/40 text-gold-light px-4 py-2.5 rounded-md text-sm hover:bg-gold/10 transition-colors">
      <PackagePlus size={16} strokeWidth={2} /> Novi unos
    </button>
    {open && <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
      <form onSubmit={submit} className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-md border border-ink-600 bg-ink-800 p-5 shadow-card">
        <div className="mb-5 flex items-center justify-between"><div><h2 className="font-display text-xl text-ink-100">Novi unos materijala</h2><p className="mt-1 text-sm text-ink-400">Zaliha se odmah prikazuje u evidenciji.</p></div><button type="button" onClick={() => setOpen(false)} className="text-ink-400 hover:text-ink-100" aria-label="Zatvori"><X /></button></div>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <Field label="Vrsta"><select value={form.type} onChange={(e) => set("type", e.target.value)} className={input}><option value="sirovina">Sirovina</option><option value="kamen">Kamen</option><option value="potrosni">Potrošni materijal</option></select></Field>
          <Field label="Datum"><input required type="date" value={form.datum} onChange={(e) => set("datum", e.target.value)} className={input} /></Field>
          <Field label={form.type === "sirovina" ? "Metal" : form.type === "kamen" ? "Vrsta kamena" : "Naziv materijala"}><input required value={form.naziv} onChange={(e) => set("naziv", e.target.value)} className={input} /></Field>
          {form.type === "sirovina" ? <Field label="Čistoća"><select value={form.cistoca} onChange={(e) => set("cistoca", e.target.value)} className={input}><option value="585">585</option><option value="750">750</option><option value="925">925</option></select></Field> : form.type === "kamen" ? <Field label="Veličina (ct)"><input value={form.velicinaKarat} onChange={(e) => set("velicinaKarat", e.target.value)} className={input} /></Field> : <Field label="Jedinica"><input value={form.jedinica} onChange={(e) => set("jedinica", e.target.value)} className={input} /></Field>}
          <Field label={form.type === "sirovina" ? "Količina (g)" : "Količina"}><input required min="0.01" step="0.01" type="number" value={form.kolicina} onChange={(e) => set("kolicina", e.target.value)} className={input} /></Field>
          <Field label="Cijena po jedinici (€)"><input min="0" step="0.01" type="number" value={form.cijenaPoJed} onChange={(e) => set("cijenaPoJed", e.target.value)} className={input} /></Field>
          <Field label="Smjer"><select value={form.smjer} onChange={(e) => set("smjer", e.target.value)} className={input}><option value="ulaz">Ulaz</option><option value="izlaz">Izlaz</option></select></Field>
          <Field label="Status"><select value={form.status} onChange={(e) => set("status", e.target.value)} className={input}><option value="na_stanju">Na stanju</option><option value="u_dolasku">U dolasku</option></select></Field>
          <Field label="Dobavljač"><input value={form.dobavljac} onChange={(e) => set("dobavljac", e.target.value)} className={input} /></Field>
          <Field label="Broj dokumenta"><input value={form.brojDokumenta} onChange={(e) => set("brojDokumenta", e.target.value)} className={input} /></Field>
          <div className="sm:col-span-2"><Field label="Napomena"><textarea value={form.napomena} onChange={(e) => set("napomena", e.target.value)} className={input} /></Field></div>
        </div>
        {error && <p className="mt-3 text-sm text-rose">{error}</p>}
        <div className="mt-5 flex justify-end gap-2"><button type="button" onClick={() => setOpen(false)} className="border border-ink-600 px-4 py-2 text-sm text-ink-200">Otkaži</button><button disabled={saving} className="bg-gold px-4 py-2 text-sm font-medium text-ink-900 disabled:opacity-60">{saving ? "Spremanje…" : "Sačuvaj unos"}</button></div>
      </form>
    </div>}
  </>;
}

const input = "mt-1 w-full rounded-md border border-ink-600 bg-ink-900 px-3 py-2 text-sm text-ink-100 outline-none focus:border-gold";
function Field({ label, children }: { label: string; children: React.ReactNode }) { return <label className="block text-xs text-ink-400">{label}{children}</label>; }
