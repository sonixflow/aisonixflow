import type { DistributionAdapter } from "./distribution.ts";
export type Release = { title: string; artist: string; audioPath: string; metadata: Record<string, unknown> };
export type Result = { outcome: "ready" | "submitted" | "retry" | "action_required"; error: string | null };
export const MAX_ATTEMPTS = 5;
export function problems(r: Release): string[] {
  const need = ["genre", "language", "releaseDate", "copyright", "songwriters", "artworkPath", "rightsConfirmedAt", "aiContent"];
  const missing = need.filter((k) => !r.metadata[k]).map((k) => `missing ${k}`);
  return r.audioPath ? missing : [...missing, "missing audio"];
}
export async function processJob(
  job: { order_id: string; attempts: number; partner_release_id: string | null },
  release: Release,
  adapter: DistributionAdapter | null,
  saveId: (id: string) => Promise<void>,
): Promise<Result> {
  const bad = problems(release);
  if (bad.length) return { outcome: "action_required", error: bad.join(", ") };
  if (!adapter) return { outcome: "ready", error: null };
  try {
    let id = job.partner_release_id;
    if (!id) {
      id = (await adapter.createRelease({ ...release, externalRef: job.order_id })).id;
      await saveId(id); // saved first so a retry does not create a second release
    }
    await adapter.uploadAudio(id, release.audioPath);
    await adapter.uploadArtwork(id, String(release.metadata.artworkPath));
    const rejected = await adapter.validateRelease(id);
    if (rejected.length) return { outcome: "action_required", error: rejected.join(", ") };
    await adapter.submitRelease(id, job.order_id);
    return { outcome: "submitted", error: null };
  } catch (e) {
    const error = e instanceof Error ? e.message.slice(0, 500) : "unknown error";
    return { outcome: job.attempts >= MAX_ATTEMPTS ? "action_required" : "retry", error };
  }
}
