import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { upiti } from "@/lib/db/schema";
import { sendEmail } from "@/lib/email";

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type",
};

const escapeHtml = (value: string) => value.replace(/[&<>"']/g, (character) => ({
  "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#039;",
}[character] || character));

export async function OPTIONS() {
  return new NextResponse(null, { status: 204, headers: CORS });
}

export async function POST(req: NextRequest) {
  const body = await req.json().catch(() => null);
  const firstName = typeof body?.firstName === "string" ? body.firstName.trim() : "";
  const lastName = typeof body?.lastName === "string" ? body.lastName.trim() : "";
  const email = typeof body?.email === "string" ? body.email.trim().toLowerCase() : "";
  const message = typeof body?.message === "string" ? body.message.trim() : "";
  const subject = typeof body?.subject === "string" ? body.subject.trim() : "General Inquiry";
  const phone = typeof body?.phone === "string" ? body.phone.trim() : "";
  const country = typeof body?.country === "string" ? body.country.trim() : "";
  const product = typeof body?.product === "string" ? body.product.trim() : "";
  const metal = typeof body?.metal === "string" ? body.metal.trim() : "";
  const image = body?.referenceImage;
  const customOrder = subject === "Custom Order / Design Request";

  if (!firstName || !lastName || !/^\S+@\S+\.\S+$/.test(email) || !message || message.length > 10000) {
    return NextResponse.json({ error: "Popuni obavezna polja ispravnim podacima." }, { status: 400, headers: CORS });
  }
  if (customOrder && (!image || typeof image.name !== "string" || typeof image.type !== "string" || typeof image.data !== "string" || !/^image\/(jpeg|png|webp)$/.test(image.type) || image.data.length > 4_000_000)) {
    return NextResponse.json({ error: "Custom order zahtijeva referentnu sliku (JPG, PNG ili WebP do 3 MB)." }, { status: 400, headers: CORS });
  }

  const name = `${firstName} ${lastName}`;
  // Always save a valid enquiry first; a mail-provider failure must not lose it.
  await db.insert(upiti).values({
    ime: name,
    email,
    telefon: phone || null,
    poruka: `[${subject}]${product ? ` Proizvod: ${product}${metal ? ` | Metal: ${metal}` : ""}.` : ""}${image?.name ? ` Slika: ${image.name}.` : ""} ${message}`,
    izvor: "kontakt_forma_web",
    kreiran: new Date().toISOString(),
  });

  await sendEmail({
    to: "office@palladio.hr",
    replyTo: email,
    subject: `[Kontakt] ${subject} — ${name}`,
    html: `<h2>Novi upit sa sajta</h2><p><strong>Predmet:</strong> ${escapeHtml(subject)}</p><p><strong>Ime:</strong> ${escapeHtml(name)}</p><p><strong>Email:</strong> ${escapeHtml(email)}</p><p><strong>Telefon:</strong> ${escapeHtml(phone || "—")}</p><p><strong>Država:</strong> ${escapeHtml(country || "—")}</p>${product ? `<p><strong>Proizvod:</strong> ${escapeHtml(product)}${metal ? ` (${escapeHtml(metal)})` : ""}</p>` : ""}<hr /><p style="white-space:pre-wrap">${escapeHtml(message)}</p>`,
    ...(image ? { attachments: [{ filename: image.name, content: image.data }] } : {}),
  });

  return NextResponse.json({ ok: true }, { headers: CORS });
}
