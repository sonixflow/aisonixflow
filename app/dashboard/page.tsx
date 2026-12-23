import Link from "next/link";
import Buy from "./buy";
import { redirect } from "next/navigation";
import { userClient } from "@/lib/supabase";
export default async function Dashboard() {
  const db = await userClient();
  const { data: { user } } = await db.auth.getUser();
  if (!user) redirect("/login");
  const { data, error } = await db.from("releases").select("id,title,status").eq("owner_id", user.id);
  const now = new Date().toISOString();
  const { data: subs } = await db.from("subscriptions").select("subscription_plans(distribution_discount)").eq("status", "active").lte("current_period_start", now).gt("current_period_end", now).limit(1);
  const pct = Number((subs?.[0]?.subscription_plans as unknown as { distribution_discount: number } | undefined)?.distribution_discount ?? 0);
  async function signOut() { "use server"; await (await userClient()).auth.signOut(); redirect("/login"); }
  return (<main><h1>My releases</h1>
    <nav><Link href="/dashboard/artists">Artist profiles</Link> | <Link href="/dashboard/upload">Upload music</Link> | <Link href="/dashboard/subscription">Subscription</Link> | <Link href="/dashboard/payments">Payments</Link></nav>
    {error ? <p>Could not load releases.</p> : !data?.length ? <p>No releases yet.</p> :
      <ul>{data.map((r) => <li key={r.id}>{r.title}: {r.status} {["draft", "action_required"].includes(r.status) && <Link href={`/dashboard/releases/${r.id}`}>Edit</Link>}{["draft", "awaiting_payment"].includes(r.status) && <Buy releaseId={r.id} pct={pct} />}</li>)}</ul>}
    <p>Distribution partner: not configured.</p><form action={signOut}><button>Sign out</button></form></main>);
}
