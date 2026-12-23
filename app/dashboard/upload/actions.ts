"use server";
import { adminClient, userClient } from "@/lib/supabase";
import { parseMetadata } from "@/lib/metadata";
import { artworkOk, imageSize, isAudio } from "@/lib/media";
async function head(bucket: string, path: string) {
  const { data } = await adminClient().storage.from(bucket).createSignedUrl(path, 60);
  if (!data) throw new Error("missing");
  const res = await fetch(data.signedUrl, { headers: { Range: "bytes=0-262143" } });
  if (res.status !== 206 && !res.ok) throw new Error("unreadable");
  return new Uint8Array(await res.arrayBuffer()).slice(0, 262144);
}
export async function createRelease(f: Record<string, string>): Promise<string | null> {
  const { data: { user } } = await (await userClient()).auth.getUser();
  if (!user) return "Sign in first.";
  const own = (p?: string) => !!p && p.startsWith(user.id + "/") && !p.includes("..");
  const parsed = parseMetadata(f);
  if ("error" in parsed) return parsed.error ?? "Check the form.";
  if (!f.artist) return "Choose an artist.";
  if (f.rights !== "yes") return "You must confirm you own the rights.";
  if (!own(f.audio) || !own(f.art)) return "Upload both files.";
  try {
    if (!isAudio(await head("audio", f.audio))) return "Audio must be a real WAV, MP3 or FLAC file.";
    if (!artworkOk(imageSize(await head("artwork", f.art)))) return "Artwork must be square and at least 3000×3000 pixels.";
  } catch { return "Could not read the uploaded files."; }
  const meta = { ...parsed.meta, artworkPath: f.art, rightsConfirmedAt: new Date().toISOString() };
  const { error } = await adminClient().rpc("create_release", { p_user: user.id, p_artist: f.artist, p_title: parsed.title, p_audio: f.audio, p_meta: meta });
  return error ? "Could not save the release." : null;
}
