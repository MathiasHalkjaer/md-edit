// Writes the PNG icons from the same shape as icon.svg (no dependencies).
import { deflateSync } from 'node:zlib';
import { writeFileSync } from 'node:fs';
const crcT = new Uint32Array(256).map((_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c >>> 0; });
const crc = (b) => { let c = ~0; for (const x of b) c = crcT[(c ^ x) & 255] ^ (c >>> 8); return ~c >>> 0; };
const chunk = (t, d) => { const l = Buffer.alloc(4); l.writeUInt32BE(d.length); const td = Buffer.concat([Buffer.from(t), d]); const c = Buffer.alloc(4); c.writeUInt32BE(crc(td)); return Buffer.concat([l, td, c]); };
function inside(x, y) { // in 512 units: M and down arrow
  const M = (x >= 96 && x < 144 && y >= 160 && y < 352) || (x >= 240 && x < 288 && y >= 160 && y < 352) ||
    (y >= 160 && y < 304 && x >= 144 && x < 240 && Math.abs(y - (160 + 64 * (1 - Math.abs(x - 192) / 48))) < 26);
  const A = (x >= 336 && x < 384 && y >= 160 && y < 264) || (y >= 264 && y < 352 && Math.abs(x - 360) < 48 * (352 - y) / 88);
  return M || A;
}
function png(size) {
  const s = 512 / size, raw = Buffer.alloc(size * (size * 4 + 1));
  for (let y = 0; y < size; y++) {
    raw[y * (size * 4 + 1)] = 0;
    for (let x = 0; x < size; x++) {
      const X = (x + .5) * s, Y = (y + .5) * s, r = 96;
      const cx = Math.min(Math.max(X, r), 512 - r), cy = Math.min(Math.max(Y, r), 512 - r);
      const bg = (X - cx) ** 2 + (Y - cy) ** 2 <= r * r;
      const o = y * (size * 4 + 1) + 1 + x * 4, fg = inside(X, Y);
      raw[o] = fg ? 255 : 0x25; raw[o + 1] = raw[o + 2] = fg ? 255 : 0x24;
      raw[o + 3] = bg ? 255 : 0;
    }
  }
  const h = Buffer.alloc(13); h.writeUInt32BE(size); h.writeUInt32BE(size, 4); h[8] = 8; h[9] = 6;
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', h), chunk('IDAT', deflateSync(raw)), chunk('IEND', Buffer.alloc(0))]);
}
for (const n of [192, 512]) writeFileSync(`public/icon-${n}.png`, png(n));
