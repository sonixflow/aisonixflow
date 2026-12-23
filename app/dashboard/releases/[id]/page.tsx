import { notFound, redirect } from "next/navigation";
import { adminClient, userClient } from "@/lib/supabase";
import { parseMetadata } from "@/lib/metadata";
async function save(id: string, form: FormData) {
  "use server";
  const { data: { user } } = await (await userClient()).auth.getUser();
  if (!user) redirect("/login");
  const parsed = parseMetadata(Object.fromEntries(form) as Record<string, string>);
  let problem = "error" in parsed ? parsed.error : "";
  if (!("error" in parsed)) {
    const { error } = await adminClient().rpc("update_release", { p_user: user.id, p_release: id, p_title: parsed.title, p_meta: parsed.meta });
    if (error) problem = "This release can no longer be edited here.";
  }
  redirect(problem ? `/dashboard/releases/${id}?problem=${encodeURIComponent(problem)}` : "/dashboard");
}
export default async function Edit({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ problem?: string }> }) {
  const { id } = await params;
  const { problem } = await searchParams;
  const db = await userClient();
  const { data: { user } } = await db.auth.getUser();
  if (!user) redirect("/login");
  const { data: r } = await db.from("releases").select("title,status,metadata").eq("id", id).eq("owner_id", user.id).maybeSingle();
  if (!r || !["draft", "action_required"].includes(r.status)) notFound();
  const m = r.metadata as Record<string, string | boolean>;
  const field = (name: string, label: string, value: unknown, type = "text") => <label>{label}<br /><input name={name} type={type} defaultValue={String(value ?? "")} required={name !== "featured"} /></label>;
  return (<form action={save.bind(null, id)} style={{ display: "grid", gap: 12 }}><h1>Edit release</h1>{problem && <p role="alert">{problem}</p>}
    {field("title", "Title", r.title)}{field("genre", "Genre", m.genre)}{field("language", "Language", m.language)}{field("date", "Release date", m.releaseDate, "date")}
    {field("copyright", "Copyright line", m.copyright)}{field("songwriters", "Songwriters", m.songwriters)}{field("featured", "Featured artists", m.featured)}
    <label>Explicit<br /><select name="explicit" defaultValue={m.explicit ? "yes" : "no"}><option value="no">No</option><option value="yes">Yes</option></select></label>
    <label>AI-generated content<br /><select name="ai" defaultValue={String(m.aiContent)}><option value="none">None</option><option value="partly">Partly</option><option value="fully">Fully</option></select></label>
    <button>Save</button></form>);
}
