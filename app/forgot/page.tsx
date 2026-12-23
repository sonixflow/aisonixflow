import { redirect } from "next/navigation";
import { userClient } from "@/lib/supabase";
async function send(form: FormData) {
  "use server";
  await (await userClient()).auth.resetPasswordForEmail(String(form.get("email")), { redirectTo: `${process.env.APP_URL}/auth/confirm?next=/reset` });
  redirect("/forgot?sent=1"); // same answer whether or not the account exists
}
export default async function Forgot({ searchParams }: { searchParams: Promise<{ sent?: string }> }) {
  const { sent } = await searchParams;
  return (<form action={send}><h1>Reset password</h1>{sent && <p role="status">If that address has an account, a reset link is on its way.</p>}
    <input name="email" type="email" required placeholder="Email" /> <button>Send link</button></form>);
}
