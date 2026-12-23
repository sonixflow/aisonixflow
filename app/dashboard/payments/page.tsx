import { redirect } from "next/navigation";
import Link from "next/link";
import { adminClient, userClient } from "@/lib/supabase";
import { settle } from "@/lib/verify";
async function cancel(form: FormData) {
  "use server";
  const { data: { user } } = await (await userClient()).auth.getUser();
  if (!user) redirect("/login");
  await adminClient().rpc("cancel_order", { p_user: user.id, p_payment: String(form.get("id")) });
  redirect("/dashboard/payments");
}
export default async function Payments({ searchParams }: { searchParams: Promise<{ transaction_id?: string }> }) {
  const { transaction_id: id } = await searchParams;
  let notice = "";
  if (id && /^\d+$/.test(id)) {
    try { await settle(Number(id)); } catch { notice = "We could not confirm your payment yet. Do not pay again; refresh this page shortly."; }
  }
  const { data, error } = await (await userClient()).from("payments").select("id,amount,status,order_id,created_at").order("created_at", { ascending: false });
  return (<main><h1>Payments</h1>{notice && <p role="alert">{notice}</p>}
    {error ? <p>Could not load payments.</p> : !data?.length ? <p>No payments yet.</p> : <ul>{data.map((p) =>
      <li key={p.id}>{p.created_at.slice(0, 10)}: ${Number(p.amount).toFixed(2)} for {p.order_id ? "distribution" : "subscription"}, {p.status}
        {p.status === "pending" && p.order_id && <form action={cancel}><input type="hidden" name="id" value={p.id} /><button>Cancel order and return credit</button></form>}</li>)}</ul>}
    <p><Link href="/dashboard">Back to dashboard</Link></p></main>);
}
