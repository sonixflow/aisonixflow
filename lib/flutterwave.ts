import { createHash, timingSafeEqual } from "node:crypto";
const BASE = "https://api.flutterwave.com/v3";
const digest = (s: string) => createHash("sha256").update(s).digest();
export const validHash = (given: string | null, secret: string) =>
  !!given && !!secret && timingSafeEqual(digest(given), digest(secret));
export async function flw(path: string, body?: unknown) {
  const res = await fetch(BASE + path, {
    method: body ? "POST" : "GET",
    headers: { Authorization: `Bearer ${process.env.FLW_SECRET_KEY}`, "Content-Type": "application/json" },
    body: body ? JSON.stringify(body) : undefined,
    signal: AbortSignal.timeout(15000),
  });
  const json = await res.json();
  if (!res.ok || json.status !== "success") throw new Error("Flutterwave request failed");
  return json.data;
}
