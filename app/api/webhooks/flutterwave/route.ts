import { validHash } from "@/lib/flutterwave";
import { settle } from "@/lib/verify";
export async function POST(req: Request) {
  const { FLW_SECRET_KEY: key, FLW_SECRET_HASH: hash } = process.env;
  if (!key || !hash) return new Response("Not configured", { status: 503 });
  if (!validHash(req.headers.get("verif-hash"), hash)) return new Response("Unauthorized", { status: 401 });
  const id = (await req.json().catch(() => null))?.data?.id;
  if (!Number.isInteger(id)) return Response.json({ ignored: true });
  try { await settle(id); } catch { return new Response("Retry", { status: 500 }); }
  return Response.json({ received: true });
}
