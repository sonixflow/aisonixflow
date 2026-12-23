import test from "node:test";
import assert from "node:assert/strict";
import { parseMetadata } from "../lib/metadata.ts";
const ok = { title: " T ", genre: "g", language: "l", date: "2999-01-01", copyright: "c", songwriters: "s", explicit: "no", ai: "none" };
test("metadata", () => {
  assert.equal((parseMetadata(ok) as { title: string }).title, "T");
  assert.ok("error" in parseMetadata({ ...ok, date: "2000-01-01" }));
  assert.ok("error" in parseMetadata({ ...ok, ai: "" }));
});
