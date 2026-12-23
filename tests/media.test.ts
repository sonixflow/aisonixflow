import test from "node:test";
import assert from "node:assert/strict";
import { isAudio, imageSize, artworkOk } from "../lib/media.ts";
test("audio signatures", () => {
  assert.equal(isAudio(new TextEncoder().encode("RIFF0000WAVE")), true);
  assert.equal(isAudio(new TextEncoder().encode("<html></html>")), false);
});
test("artwork size", () => {
  const jpg = new Uint8Array([0xff,0xd8,0xff,0xe0,0,4,0,0,0xff,0xc0,0,11,8,0x0b,0xb8,0x0b,0xb8,1,0,0,0]);
  assert.deepEqual(imageSize(jpg), [3000, 3000]);
  assert.equal(artworkOk([1400, 1400]), false);
});
