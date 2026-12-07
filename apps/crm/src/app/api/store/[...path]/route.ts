import { NextRequest, NextResponse } from "next/server";
import { request } from "https";

export const dynamic = "force-dynamic";

const HOSTINGER_IP = "91.234.46.99";
const WORDPRESS_HOST = "palladio.hr";
const ALLOWED_ORIGIN = "https://www.palladio.hr";

function cors(req: NextRequest) {
  const origin = req.headers.get("origin");
  return {
    "Access-Control-Allow-Origin": origin === ALLOWED_ORIGIN ? origin : ALLOWED_ORIGIN,
    "Access-Control-Allow-Credentials": "true",
    "Access-Control-Allow-Methods": "GET, POST, PUT, PATCH, DELETE, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type, Cart-Token, Nonce",
    "Access-Control-Expose-Headers": "Nonce, Cart-Token",
    Vary: "Origin",
  };
}

export async function OPTIONS(req: NextRequest) {
  return new NextResponse(null, { status: 204, headers: cors(req) });
}

async function proxy(req: NextRequest, params: { path: string[] }) {
  const query = req.nextUrl.search;
  const body = ["GET", "HEAD"].includes(req.method) ? undefined : Buffer.from(await req.arrayBuffer());
  const response = await new Promise<{ status: number; headers: Record<string, string | string[] | undefined>; body: Buffer }>((resolve, reject) => {
    const upstream = request({
      hostname: WORDPRESS_HOST,
      port: 443,
      servername: WORDPRESS_HOST,
      method: req.method,
      path: `/wp-json/wc/store/v1/${params.path.map(encodeURIComponent).join("/")}${query}`,
      headers: {
        "Content-Type": req.headers.get("content-type") || "application/json",
        Accept: req.headers.get("accept") || "application/json",
        ...(req.headers.get("cookie") ? { Cookie: req.headers.get("cookie")! } : {}),
        ...(req.headers.get("cart-token") ? { "Cart-Token": req.headers.get("cart-token")! } : {}),
        ...(req.headers.get("nonce") ? { Nonce: req.headers.get("nonce")! } : {}),
        ...(body ? { "Content-Length": String(body.length) } : {}),
      },
      lookup: (_hostname, options, callback) => options.all
        ? callback(null, [{ address: HOSTINGER_IP, family: 4 }])
        : callback(null, HOSTINGER_IP, 4),
    }, (res) => {
      const chunks: Buffer[] = [];
      res.on("data", (chunk) => chunks.push(Buffer.from(chunk)));
      res.on("end", () => resolve({ status: res.statusCode || 502, headers: res.headers, body: Buffer.concat(chunks) }));
    });
    upstream.on("error", reject);
    if (body?.length) upstream.write(body);
    upstream.end();
  });

  const headers = new Headers({ ...cors(req), "Content-Type": String(response.headers["content-type"] || "application/json") });
  for (const [key, value] of Object.entries(response.headers)) {
    if (!value || ["content-type", "content-length", "set-cookie", "connection", "transfer-encoding", "access-control-allow-origin", "access-control-allow-credentials", "access-control-allow-methods", "access-control-allow-headers", "access-control-expose-headers"].includes(key.toLowerCase())) continue;
    headers.set(key, Array.isArray(value) ? value.join(", ") : value);
  }
  // Browser stores a host-only crm.palladio.hr cookie; this proxy forwards it
  // back to Woo on subsequent requests, keeping a guest cart session intact.
  const cookies = response.headers["set-cookie"];
  for (const cookie of (Array.isArray(cookies) ? cookies : cookies ? [cookies] : [])) {
    headers.append("Set-Cookie", cookie.replace(/;\s*domain=[^;]+/i, ""));
  }
  return new NextResponse(response.body, { status: response.status, headers });
}

export async function GET(req: NextRequest, ctx: { params: { path: string[] } }) { return proxy(req, ctx.params); }
export async function POST(req: NextRequest, ctx: { params: { path: string[] } }) { return proxy(req, ctx.params); }
export async function PUT(req: NextRequest, ctx: { params: { path: string[] } }) { return proxy(req, ctx.params); }
export async function PATCH(req: NextRequest, ctx: { params: { path: string[] } }) { return proxy(req, ctx.params); }
export async function DELETE(req: NextRequest, ctx: { params: { path: string[] } }) { return proxy(req, ctx.params); }
