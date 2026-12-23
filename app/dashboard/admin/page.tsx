import { redirect } from "next/navigation";
import { requireAdmin } from "@/lib/admin";
export const dynamic = "force-dynamic";
async function act(form: FormData) {
  "use server";
  const { db, userId } = await requireAdmin();
  const { error } = await db.rpc("admin_action", { p_actor: userId, p_action: String(form.get("action")), p_target: String(form.get("target")) });
  redirect("/dashboard/admin" + (error ? "?failed=1" : ""));
}
function Act({ action, target, label }: { action: string; target: string; label: string }) {
  return (<form action={act} style={{ display: "inline" }}><input type="hidden" name="action" value={action} /><input type="hidden" name="target" value={target} /> <button>{label}</button></form>);
}
export default async function Admin({ searchParams }: { searchParams: Promise<{ failed?: string }> }) {
  const { db } = await requireAdmin();
  const { failed } = await searchParams;
  const [stats, jobs, flags, payments, users] = await Promise.all([
    db.rpc("admin_overview"),
    db.from("distribution_jobs").select("id,status,priority,attempts,last_error").neq("status", "submitted").order("priority", { ascending: false }).limit(50),
    db.from("payment_flags").select("tx,reason,payment_id").is("resolved_at", null).limit(50),
    db.from("payments").select("id,amount,status,created_at").order("created_at", { ascending: false }).limit(20),
    db.from("profiles").select("id,full_name,role,suspended").limit(50),
  ]);
  if ([stats, jobs, flags, payments, users].some((r) => r.error)) return <p role="alert">Could not load the dashboard. Check that all migrations have run.</p>;
  return (<main><h1>Administration</h1>{failed && <p role="alert">That action was not applied.</p>}
    <h2>Overview</h2><ul>{(stats.data as { label: string; value: number }[]).map((s) => <li key={s.label}>{s.label}: {Number(s.value)}</li>)}</ul>
    <h2>Queue (first 50)</h2>{jobs.data!.length ? <ul>{jobs.data!.map((j) => <li key={j.id}>{["", "Basic", "Pro", "Premier"][j.priority]}, {j.status}, attempts {j.attempts}{j.last_error && `: ${j.last_error}`}
      {j.status === "action_required" && <Act action="requeue" target={j.id} label="Requeue" />}</li>)}</ul> : <p>Empty.</p>}
    <h2>Refunds to review</h2>{flags.data!.length ? <ul>{flags.data!.map((f) => <li key={f.tx}>Transaction {f.tx}, {f.reason}<Act action="resolve_flag" target={f.tx} label="Mark resolved" /></li>)}</ul> : <p>None.</p>}
    <h2>Recent payments</h2><ul>{payments.data!.map((p) => <li key={p.id}>{p.created_at.slice(0, 10)}: ${Number(p.amount).toFixed(2)}, {p.status}</li>)}</ul>
    <h2>Users (first 50)</h2><ul>{users.data!.map((u) => <li key={u.id}>{u.full_name ?? u.id.slice(0, 8)}, {u.role}{u.suspended && ", suspended"}
      <Act action={u.suspended ? "restore" : "suspend"} target={u.id} label={u.suspended ? "Restore" : "Suspend"} /></li>)}</ul></main>);
}
