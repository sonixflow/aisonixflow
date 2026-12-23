import { flw } from "@/lib/flutterwave";
import { adminClient, userClient } from "@/lib/supabase";
import { PACKAGES, price, type PackageId } from "@/lib/pricing";
export async function POST(req: Request) {
  if (req.headers.get("origin") !== new URL(process.env.APP_URL!).origin) return Response.json({ error: "Bad origin" }, { status: 403 });
  if (!process.env.FLW_SECRET_KEY) return Response.json({ error: "Payments not configured" }, { status: 503 });
  const { data: { user } } = await (await userClient()).auth.getUser();
  if (!user) return Response.json({ error: "Sign in first" }, { status: 401 });
  const body = await req.json().catch(() => null);
  if (!body || !Object.hasOwn(PACKAGES, body.packageId)) return Response.json({ error: "Invalid request" }, { status: 400 });
  const db = adminClient();
  const { data: profile } = await db.from("profiles").select("suspended").eq("id", user.id).single();
  if (!profile || profile.suspended) return Response.json({ error: "Not allowed" }, { status: 403 });
  const { data: sub } = await db.from("subscriptions").select("subscription_plans(distribution_discount)").eq("user_id", user.id).eq("status", "active").lte("current_period_start", new Date().toISOString()).gt("current_period_end", new Date().toISOString()).maybeSingle();
  const pct = (sub?.subscription_plans as unknown as { distribution_discount: number } | null)?.distribution_discount ?? 0;
  const { data, error } = await db.rpc("create_order", { p_user: user.id, p_release: body.releaseId, p_package: body.packageId, p_total: price(body.packageId as PackageId, Number(pct), body.useCredit === true) / 100, p_credit: body.useCredit === true });
  const order = data?.[0];
  if (error || !order) return Response.json({ error: error?.message.includes("credit") ? "No credit available" : error?.message.includes("another package") ? "You already chose a different package" : "Release not available" }, { status: 409 });
  if (Number(order.amount) === 0) return Response.json({ url: `${process.env.APP_URL}/dashboard` });
  try {
    const data = await flw("/payments", { tx_ref: order.payment_id, amount: Number(order.amount), currency: "USD", redirect_url: `${process.env.APP_URL}/dashboard/payments`, customer: { email: user.email } });
    return Response.json({ url: data.link });
  } catch { return Response.json({ error: "Payment provider unavailable" }, { status: 502 }); }
}
