import { redirect } from "next/navigation";
import { userClient } from "@/lib/supabase";
async function auth(form: FormData) {
  "use server";
  const db = await userClient();
  const creds = { email: String(form.get("email")), password: String(form.get("password")) };
  if (form.get("intent") === "register") {
    const { error } = await db.auth.signUp({ ...creds, options: { emailRedirectTo: `${process.env.APP_URL}/auth/confirm` } });
    redirect("/login?msg=" + encodeURIComponent(error?.message ?? "Check your email to verify your account."));
  }
  const { error } = await db.auth.signInWithPassword(creds);
  redirect(error ? "/login?msg=" + encodeURIComponent("Sign-in failed") : "/dashboard");
}
export default async function Login({ searchParams }: { searchParams: Promise<{ msg?: string }> }) {
  const { msg } = await searchParams;
  return (<form action={auth} style={{ display: "grid", gap: 12 }}><h1>SonixFlow account</h1>{msg && <p role="status">{msg}</p>}
    <input name="email" type="email" required placeholder="Email" />
    <input name="password" type="password" required minLength={8} placeholder="Password" />
    <button name="intent" value="login">Sign in</button><button name="intent" value="register">Register</button><a href="/forgot" style={{ color: "#b99cff" }}>Forgot password?</a></form>);
}
