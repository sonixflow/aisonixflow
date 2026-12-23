import { redirect } from "next/navigation";
import Link from "next/link";
import { userClient } from "@/lib/supabase";
async function add(form: FormData) {
  "use server";
  const name = String(form.get("name")).trim().slice(0, 100);
  if (!name) redirect("/dashboard/artists");
  const { error } = await (await userClient()).rpc("create_artist", { p_name: name });
  redirect("/dashboard/artists" + (error ? "?failed=1" : ""));
}
export default async function Artists({ searchParams }: { searchParams: Promise<{ failed?: string }> }) {
  const { failed } = await searchParams;
  const { data } = await (await userClient()).from("artist_profiles").select("id,name");
  return (<main><h1>Artist profiles</h1>{failed && <p role="alert">Could not add the profile. Your plan limit may be reached.</p>}
    {data?.length ? <ul>{data.map((a) => <li key={a.id}>{a.name}</li>)}</ul> : <p>No artist profiles yet.</p>}
    <form action={add}><input name="name" required maxLength={100} placeholder="Artist name" /> <button>Add</button></form>
    <p><Link href="/dashboard">Back to dashboard</Link></p></main>);
}
