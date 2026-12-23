"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { createBrowserClient } from "@supabase/ssr";
import { createRelease } from "./actions";
export default function UploadForm({ userId, artists }: { userId: string; artists: { id: string; name: string }[] }) {
  const [msg, setMsg] = useState(""), [busy, setBusy] = useState(false);
  const router = useRouter();
  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault(); setBusy(true); setMsg("Uploading…");
    try {
      const form = new FormData(e.currentTarget);
      const db = createBrowserClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!);
      const put = async (bucket: string, file: File) => {
        const path = `${userId}/${crypto.randomUUID()}.${file.name.split(".").pop()?.toLowerCase()}`;
        const { error } = await db.storage.from(bucket).upload(path, file);
        if (error) throw new Error(error.message);
        return path;
      };
      const fields = Object.fromEntries([...form].filter(([, v]) => typeof v === "string")) as Record<string, string>;
      fields.audio = await put("audio", form.get("audioFile") as File);
      fields.art = await put("artwork", form.get("artFile") as File);
      const problem = await createRelease(fields);
      if (problem) setMsg(problem); else router.push("/dashboard");
    } catch (err) { setMsg(err instanceof Error ? err.message : "Upload failed."); }
    setBusy(false);
  }
  const text = (name: string, label: string, type = "text", required = true) => <label>{label}<br /><input name={name} type={type} required={required} /></label>;
  return (<form onSubmit={submit} style={{ display: "grid", gap: 12 }}>
    <label>Artist<br /><select name="artist" required>{artists.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}</select></label>
    <label>Audio (WAV, MP3, FLAC)<br /><input name="audioFile" type="file" accept=".wav,.mp3,.flac" required /></label>
    <label>Cover art (square, 3000px or more)<br /><input name="artFile" type="file" accept=".jpg,.jpeg,.png" required /></label>
    {text("title", "Title")}{text("genre", "Genre")}{text("language", "Language")}{text("date", "Release date", "date")}
    {text("copyright", "Copyright line")}{text("songwriters", "Songwriters")}{text("featured", "Featured artists (optional)", "text", false)}
    <label>Explicit content<br /><select name="explicit" required defaultValue=""><option value="" disabled>Choose</option><option value="no">No</option><option value="yes">Yes</option></select></label>
    <label>AI-generated content<br /><select name="ai" required defaultValue=""><option value="" disabled>Choose</option><option value="none">None</option><option value="partly">Partly</option><option value="fully">Fully</option></select></label>
    <label><input type="checkbox" name="rights" value="yes" required /> I own or control the rights to this release</label>
    <button disabled={busy}>Create release</button><p role="status">{msg}</p></form>);
}
