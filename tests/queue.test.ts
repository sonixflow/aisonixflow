import test from "node:test";
import assert from "node:assert/strict";
import { processJob, type Release } from "../lib/queue.ts";
const metadata = Object.fromEntries(["genre","language","releaseDate","copyright","songwriters","artworkPath","rightsConfirmedAt","aiContent"].map((k) => [k, "x"]));
const release: Release = { title: "T", artist: "A", audioPath: "a.wav", metadata };
const job = { order_id: "o1", attempts: 1, partner_release_id: null };
const save = async () => {};
const down: any = { createRelease: async () => { throw new Error("down"); } };
test("no partner: validated, never reported submitted", async () => {
  assert.equal((await processJob(job, release, null, save)).outcome, "ready");
});
test("bad metadata, retries, give up", async () => {
  assert.equal((await processJob(job, { ...release, metadata: {} }, null, save)).outcome, "action_required");
  assert.equal((await processJob(job, release, down, save)).outcome, "retry");
  assert.equal((await processJob({ ...job, attempts: 5 }, release, down, save)).outcome, "action_required");
});
