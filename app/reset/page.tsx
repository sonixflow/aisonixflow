import { redirect } from "next/navigation";
import { userClient } from "@/lib/supabase";
async function save(form: FormData) {
  "use server";
  const password = String(form.get("password"));
  const { error } = await (await userClient()).auth.updateUser({ password });
  redirect(error || password.length < 8 ? "/reset?failed=1" : "/dashboard");
}
export default async function Reset({ searchParams }: { searchParams: Promise<{ failed?: string }> }) {
  const { failed } = await searchParams;
  const { data } = await (await userClient()).auth.getUser();
  if (!data.user) redirect("/forgot");
  return (<form action={save}><h1>Choose a new password</h1>{failed && <p role="alert">Could not update. Try a different password.</p>}
    <input name="password" type="password" required minLength={8} /> <button>Save</button></form>);
}
