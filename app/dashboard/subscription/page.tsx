import { redirect } from "next/navigation";
import Link from "next/link";
import { adminClient, userClient } from "@/lib/supabase";
import { flw } from "@/lib/flutterwave";
async function subscribe(form: FormData) {
  "use server";
  const { data: { user } } = await (await userClient()).auth.getUser();
  if (!user) redirect("/login");
  let url = "/dashboard/subscription?failed=1";
  try {
    if (!process.env.FLW_SECRET_KEY) throw new Error("not configured");
    const { data, error } = await adminClient().rpc("create_subscription_payment", { p_user: user.id, p_plan: String(form.get("plan")) });
    if (error) throw error;
    url = (await flw("/payments", { tx_ref: data[0].payment_id, amount: Number(data[0].amount), currency: "USD", redirect_url: `${process.env.APP_URL}/dashboard/payments`, customer: { email: user.email } })).link;
  } catch {}
  redirect(url);
}
export default async function Subscription({ searchParams }: { searchParams: Promise<{ failed?: string }> }) {
  const { failed } = await searchParams;
  const db = await userClient();
  const now = new Date().toISOString();
  const [plans, subs, credits] = await Promise.all([
    db.from("subscription_plans").select("code,name,monthly_price,included_release_credits,artist_profiles,distribution_discount").order("monthly_price"),
    db.from("subscriptions").select("current_period_end,subscription_plans(name)").eq("status", "active").lte("current_period_start", now).gt("current_period_end", now),
    db.from("subscription_credits").select("credits_issued,credits_used,credits_expired,expires_at").lte("starts_at", now).gt("expires_at", now),
  ]);
  const sub = subs.data?.[0];
  const left = (credits.data ?? []).reduce((n, c) => n + c.credits_issued - c.credits_used - c.credits_expired, 0);
  return (<main><h1>Subscription</h1>{failed && <p role="alert">Could not start the payment. You may already have an active plan.</p>}
    {sub ? <p>{(sub.subscription_plans as unknown as { name: string }).name} until {sub.current_period_end.slice(0, 10)}. Credits left: {left}.</p> : <p>No active plan.</p>}
    <p>Each payment covers one month and does not renew automatically. Unused credits expire at the date shown on your plan unless stated otherwise.</p>
    {plans.data?.map((p) => <form key={p.code} action={subscribe}><input type="hidden" name="plan" value={p.code} />
      <h2>{p.name}: ${Number(p.monthly_price).toFixed(2)}</h2><p>{p.artist_profiles} artist profile(s), {p.included_release_credits} credits, {Number(p.distribution_discount)}% discount</p>
      {!sub && <button>Pay for one month</button>}</form>)}
    <p><Link href="/dashboard">Back to dashboard</Link></p></main>);
}
