import { adminClient } from "@/lib/supabase";
import { validHash } from "@/lib/flutterwave";
import { processJob } from "@/lib/queue";
import { partner } from "@/lib/distribution";
export const maxDuration = 60;
export async function GET(req: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret || !validHash(req.headers.get("authorization"), `Bearer ${secret}`)) return new Response("Unauthorized", { status: 401 });
  const db = adminClient();
  const adapter = partner();
  const counts: Record<string, number> = {};
  // One at a time, so a timeout strands at most one job (its lock expires).
  for (let i = 0; i < 10; i++) {
    const { data: jobs, error } = await db.rpc("claim_jobs", { p_limit: 1, p_submit: !!adapter });
    if (error) return new Response("Queue unavailable", { status: 500 });
    const job = jobs?.[0];
    if (!job) break;
    const { data, error: loadError } = await db.from("distribution_orders").select("releases(title,metadata,artist_profiles(name),release_tracks(songs(storage_path)))").eq("id", job.order_id).single();
    if (loadError) continue; // lock expires and the job is picked up again
    const r = data.releases as any;
    const result = await processJob(job, { title: r.title, metadata: r.metadata, artist: r.artist_profiles.name, audioPath: r.release_tracks[0]?.songs.storage_path ?? "" }, adapter,
      async (id) => { const { error } = await db.from("distribution_jobs").update({ partner_release_id: id }).eq("id", job.id); if (error) throw new Error("could not save partner id"); });
    await db.rpc("finish_job", { p_job: job.id, p_attempt: job.attempts, p_outcome: result.outcome, p_error: result.error });
    counts[result.outcome] = (counts[result.outcome] ?? 0) + 1;
  }
  return Response.json({ partnerConfigured: !!adapter, processed: counts });
}
