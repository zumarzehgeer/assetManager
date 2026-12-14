/**
 * UUID version 7 (RFC 9562): the first 48 bits are the time in milliseconds, so IDs made
 * later sort later and indexes stay tidy. The caller supplies the time and 10 random bytes.
 */
export function uuidv7(ms: number, random: Uint8Array): string {
  const bytes = new Uint8Array(16);
  let time = ms;
  for (let i = 5; i >= 0; i--) {
    bytes[i] = time % 256;
    time = Math.floor(time / 256);
  }
  bytes.set(random.subarray(0, 10), 6);
  bytes[6] = ((bytes[6] ?? 0) & 0x0f) | 0x70; // version 7
  bytes[8] = ((bytes[8] ?? 0) & 0x3f) | 0x80; // variant

  return format(bytes);
}

function format(bytes: Uint8Array): string {
  const hex = Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}

/**
 * UUID version 5 (RFC 9562): the same namespace and name always give the same ID, so two
 * phones creating one repeating entry make one row (F8). `name` must be ASCII.
 */
export function uuidv5(namespace: string, name: string): string {
  const prefix = namespace.replaceAll('-', '').match(/../g) ?? [];
  const bytes = sha1(
    Uint8Array.from([
      ...prefix.map((pair) => parseInt(pair, 16)),
      ...Array.from(name, (c) => c.charCodeAt(0)),
    ]),
  ).slice(0, 16);
  bytes[6] = ((bytes[6] ?? 0) & 0x0f) | 0x50; // version 5
  bytes[8] = ((bytes[8] ?? 0) & 0x3f) | 0x80; // variant
  return format(bytes);
}

/* eslint-disable @typescript-eslint/no-non-null-assertion -- every index below is in range */
/** SHA-1, here only to make UUIDs; it protects nothing. Synchronous, unlike expo-crypto's. */
function sha1(message: Uint8Array): Uint8Array {
  const length = Math.ceil((message.length + 9) / 64) * 64;
  const padded = new Uint8Array(length);
  padded.set(message);
  padded[message.length] = 0x80;
  const view = new DataView(padded.buffer);
  view.setUint32(length - 4, message.length * 8);

  const h = [0x67452301, 0xefcdab89, 0x98badcfe, 0x10325476, 0xc3d2e1f0];
  const rotate = (x: number, by: number) => ((x << by) | (x >>> (32 - by))) >>> 0;
  const w = new Array<number>(80).fill(0);

  for (let block = 0; block < length; block += 64) {
    for (let i = 0; i < 80; i++) {
      w[i] =
        i < 16
          ? view.getUint32(block + i * 4)
          : rotate((w[i - 3]! ^ w[i - 8]! ^ w[i - 14]! ^ w[i - 16]!) >>> 0, 1);
    }
    let [a, b, c, d, e] = h as [number, number, number, number, number];
    for (let i = 0; i < 80; i++) {
      const f =
        i < 20 ? (b & c) | (~b & d) : i < 40 || i >= 60 ? b ^ c ^ d : (b & c) | (b & d) | (c & d);
      const k = [0x5a827999, 0x6ed9eba1, 0x8f1bbcdc, 0xca62c1d6][Math.floor(i / 20)]!;
      const next = (rotate(a, 5) + (f >>> 0) + e + k + w[i]!) >>> 0;
      [a, b, c, d, e] = [next, a, rotate(b, 30), c, d];
    }
    [a, b, c, d, e].forEach((x, i) => (h[i] = (h[i]! + x) >>> 0));
  }

  const digest = new Uint8Array(20);
  const out = new DataView(digest.buffer);
  h.forEach((x, i) => out.setUint32(i * 4, x));
  return digest;
}
/* eslint-enable @typescript-eslint/no-non-null-assertion */
