import test from "node:test";
import assert from "node:assert/strict";
import { price } from "../lib/pricing.ts";
test("credits", () => {
  assert.equal(price("basic", 0, true), 0);
  assert.equal(price("pro", 0, true), 1000);
  assert.equal(price("premier", 0, true), 3000);
});
test("discounts", () => {
  assert.equal(price("pro", 10), 1800);
  assert.equal(price("premier", 15), 3400);
});
