import { crmUrl } from "./env";

// WooCommerce serves "-1024x1024" style thumbnails; drop the suffix for the original.
export const fullSize = (url?: string | null) => url?.replace(/-\d+x\d+(?=\.\w+$)/, "");

// WordPress media lives on the Hostinger origin. Serve it through the CRM's
// image proxy (crm.palladio.hr/api/wp-image), which fetches the Hostinger IP
// server-side — so images work regardless of where palladio.hr DNS points.
const CRM = crmUrl(import.meta.env.VITE_CRM_URL);

export const wpImage = (pathInUploads: string) =>
  `${CRM}/api/wp-image?path=${pathInUploads.replace(/^\/+/, "")}`;

/**
 * Use WordPress' square thumbnail for collection grids, cards and navigation.
 * Those surfaces render images at 90–350px; requesting the original (often
 * multi-megabyte) upload made the menu noticeably slow on every open.
 */
export const thumbnail = (url?: string | null, size = 300): string => {
  if (!url) return "";
  const clean = url.replace(/[﻿​ ]/g, "").trim();
  const upload = clean.match(/\/wp-content\/uploads\/([^?#]+)/i)?.[1]
    || (/\/api\/wp-image/.test(clean) ? clean.match(/[?&]path=([^&]+)/)?.[1] : undefined);

  if (!upload) return proxied(clean);

  const path = decodeURIComponent(upload).replace(/-\d+x\d+(?=\.[a-z0-9]+$)/i, "");
  return wpImage(path.replace(/(\.[a-z0-9]+)$/i, `-${size}x${size}$1`));
};

/**
 * Rewrite a product/media image URL to the CRM image proxy. Strips a leading
 * BOM/zero-width char. Absolute palladio.hr upload URLs and relative
 * /wp-content/uploads paths both map to the proxy; anything else passes through.
 */
export const proxied = (url?: string | null): string => {
  if (!url) return "";
  const clean = url.replace(/[﻿​ ]/g, "").trim();
  const m = clean.match(/\/wp-content\/uploads\/(.+)$/i);
  if (m) return wpImage(m[1]);
  const q = clean.match(/[?&]path=([^&]+)$/); // already-proxied form
  if (q && /\/api\/wp-image/.test(clean)) return wpImage(decodeURIComponent(q[1]));
  return clean;
};
