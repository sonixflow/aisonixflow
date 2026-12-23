import test from "node:test";
import assert from "node:assert/strict";
import { validHash } from "../lib/flutterwave.ts";
test("webhook hash", () => {
  assert.equal(validHash("s3cret", "s3cret"), true);
  assert.equal(validHash("wrong", "s3cret"), false);
  assert.equal(validHash(null, "s3cret"), false);
  assert.equal(validHash("", ""), false);
});
