const ascii = (b: Uint8Array, at: number, n: number) => String.fromCharCode(...b.slice(at, at + n));
export function isAudio(b: Uint8Array) {
  return (ascii(b, 0, 4) === "RIFF" && ascii(b, 8, 4) === "WAVE") || ascii(b, 0, 4) === "fLaC" ||
    ascii(b, 0, 3) === "ID3" || (b[0] === 0xff && (b[1] & 0xe0) === 0xe0 && (b[1] & 0x06) === 0x02);
}
export function imageSize(b: Uint8Array): [number, number] | null {
  const u16 = (i: number) => (b[i] << 8) | b[i + 1];
  if (b.length >= 24 && b[0] === 0x89 && ascii(b, 1, 3) === "PNG")
    return [u16(16) * 65536 + u16(18), u16(20) * 65536 + u16(22)];
  if (b[0] !== 0xff || b[1] !== 0xd8) return null;
  for (let i = 2; i + 9 < b.length && b[i] === 0xff; i += 2 + u16(i + 2)) {
    const m = b[i + 1];
    if (m >= 0xc0 && m <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(m)) return [u16(i + 7), u16(i + 5)];
  }
  return null;
}
export const artworkOk = (s: [number, number] | null) => !!s && s[0] === s[1] && s[0] >= 3000;
