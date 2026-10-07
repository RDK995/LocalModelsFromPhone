// Generates the Ken-GPT app icon and splash PNGs (FR57/FR58), dependency-free.
// Run from mobile/:  bun scripts/make-brand-images.ts
// Geometry: Direction D board (.harness/design/ken-brand-direction-d.dc.html), viewBox 0 0 120 120:
//   <rect width="120" height="120" rx="28" fill="#0F766E"/>
//   <path d="M38 30v60M84 30L48 60l36 30" stroke="#FFFFFF" stroke-width="13" stroke-linecap="round" .../>
import { deflateSync } from 'node:zlib';
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';

export const TEAL: [number, number, number] = [0x0f, 0x76, 0x6e];
const WHITE: [number, number, number] = [255, 255, 255];
const BOX = 120;
const RADIUS = 28;
const HALF_STROKE = 6.5;
const SEGMENTS: [number, number, number, number][] = [
  [38, 30, 38, 90],
  [84, 30, 48, 60],
  [48, 60, 84, 90],
];
const SS = 4;

function distToSegment(px: number, py: number, [x1, y1, x2, y2]: [number, number, number, number]): number {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const t = Math.max(0, Math.min(1, ((px - x1) * dx + (py - y1) * dy) / (dx * dx + dy * dy)));
  return Math.hypot(px - (x1 + t * dx), py - (y1 + t * dy));
}

function insideRounded(x: number, y: number): boolean {
  if (x < 0 || y < 0 || x > BOX || y > BOX) return false;
  const cx = x < RADIUS ? RADIUS : x > BOX - RADIUS ? BOX - RADIUS : x;
  const cy = y < RADIUS ? RADIUS : y > BOX - RADIUS ? BOX - RADIUS : y;
  return Math.hypot(x - cx, y - cy) <= RADIUS;
}

/** RGBA pixels (size x size) of the logo. roundedCorners=false fills the whole canvas with teal. */
export function drawLogo(size: number, roundedCorners: boolean): Uint8Array {
  const out = new Uint8Array(size * size * 4);
  const scale = BOX / size;
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      let r = 0, g = 0, b = 0, a = 0;
      for (let sy = 0; sy < SS; sy++) {
        for (let sx = 0; sx < SS; sx++) {
          const px = (x + (sx + 0.5) / SS) * scale;
          const py = (y + (sy + 0.5) / SS) * scale;
          if (roundedCorners && !insideRounded(px, py)) continue;
          const white = SEGMENTS.some((s) => distToSegment(px, py, s) <= HALF_STROKE);
          const c = white ? WHITE : TEAL;
          r += c[0]; g += c[1]; b += c[2]; a++;
        }
      }
      const i = (y * size + x) * 4;
      if (a > 0) {
        out[i] = Math.round(r / a);
        out[i + 1] = Math.round(g / a);
        out[i + 2] = Math.round(b / a);
      }
      out[i + 3] = Math.round((a * 255) / (SS * SS));
    }
  }
  return out;
}

const CRC_TABLE = (() => {
  const t = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    t[n] = c >>> 0;
  }
  return t;
})();

function crc32(buf: Uint8Array): number {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) c = CRC_TABLE[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

function chunk(type: string, data: Uint8Array): Uint8Array {
  const out = new Uint8Array(12 + data.length);
  const view = new DataView(out.buffer);
  view.setUint32(0, data.length);
  for (let i = 0; i < 4; i++) out[4 + i] = type.charCodeAt(i);
  out.set(data, 8);
  view.setUint32(8 + data.length, crc32(out.subarray(4, 8 + data.length)));
  return out;
}

export function encodePng(size: number, rgba: Uint8Array): Uint8Array {
  const ihdr = new Uint8Array(13);
  const v = new DataView(ihdr.buffer);
  v.setUint32(0, size);
  v.setUint32(4, size);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // RGBA
  const stride = size * 4;
  const raw = new Uint8Array((stride + 1) * size); // filter byte 0 per row
  for (let y = 0; y < size; y++) raw.set(rgba.subarray(y * stride, (y + 1) * stride), y * (stride + 1) + 1);
  const idat = deflateSync(raw, { level: 9 });
  const parts = [
    Uint8Array.from([137, 80, 78, 71, 13, 10, 26, 10]),
    chunk('IHDR', ihdr),
    chunk('IDAT', idat),
    chunk('IEND', new Uint8Array(0)),
  ];
  const total = parts.reduce((n, p) => n + p.length, 0);
  const png = new Uint8Array(total);
  let off = 0;
  for (const p of parts) {
    png.set(p, off);
    off += p.length;
  }
  return png;
}

/** icon: full-bleed teal square (the OS masks it); splash: rounded logo, contained on white by app.json. */
export function makeIcon(): Uint8Array {
  return encodePng(1024, drawLogo(1024, false));
}
export function makeSplash(): Uint8Array {
  return encodePng(1024, drawLogo(1024, true));
}

if (import.meta.main) {
  const assets = join(import.meta.dir, '..', 'assets');
  writeFileSync(join(assets, 'icon.png'), makeIcon());
  writeFileSync(join(assets, 'splash.png'), makeSplash());
  console.log('wrote assets/icon.png and assets/splash.png');
}
