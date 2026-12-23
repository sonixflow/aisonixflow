import { redirect } from "next/navigation";
import Link from "next/link";
import { userClient } from "@/lib/supabase";
import UploadForm from "./form";
export default async function Upload() {
  const db = await userClient();
  const { data: { user } } = await db.auth.getUser();
  if (!user) redirect("/login");
  const { data } = await db.from("artist_profiles").select("id,name").eq("owner_id", user.id);
  return (<main><h1>Upload a single</h1>{data?.length ? <UploadForm userId={user.id} artists={data} /> : <p><Link href="/dashboard/artists">Create an artist profile first.</Link></p>}</main>);
}
