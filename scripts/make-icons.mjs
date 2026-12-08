// Generates the PNG app icons (no image dependencies, plain zlib + CRC).
import { deflateSync } from "node:zlib";
import { writeFileSync, mkdirSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const outDir = resolve(root, "public/icons");
mkdirSync(outDir, { recursive: true });

const crcTable = (() => {
  const t = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    t[n] = c >>> 0;
  }
  return t;
})();

function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) c = crcTable[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

function chunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length);
  const body = Buffer.concat([Buffer.from(type, "ascii"), data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(body));
  return Buffer.concat([len, body, crc]);
}

function encodePng(width, height, rgba) {
  const stride = width * 4;
  const raw = Buffer.alloc((stride + 1) * height);
  for (let y = 0; y < height; y++) {
    raw[y * (stride + 1)] = 0;
    rgba.copy(raw, y * (stride + 1) + 1, y * stride, (y + 1) * stride);
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // RGBA
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk("IHDR", ihdr),
    chunk("IDAT", deflateSync(raw, { level: 9 })),
    chunk("IEND", Buffer.alloc(0)),
  ]);
}

const clamp01 = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);
const smooth = (edge0, edge1, x) => {
  const t = clamp01((x - edge0) / (edge1 - edge0));
  return t * t * (3 - 2 * t);
};

// rounded rect signed distance
function sdRoundRect(px, py, cx, cy, hw, hh, r) {
  const qx = Math.abs(px - cx) - hw + r;
  const qy = Math.abs(py - cy) - hh + r;
  const outside = Math.hypot(Math.max(qx, 0), Math.max(qy, 0));
  return outside + Math.min(Math.max(qx, qy), 0) - r;
}

function draw(size, { maskable = false } = {}) {
  const buf = Buffer.alloc(size * size * 4);
  const s = size / 512; // design space is 512
  const pad = maskable ? 56 * s : 0; // keep art inside the maskable safe zone
  const inner = size - pad * 2;

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const u = (x - pad) / inner; // 0..1 design coords
      const v = (y - pad) / inner;

      // background: near-black with a violet/cyan glow
      const gx = u;
      const gy = v;
      const base = [7, 8, 12];
      const glow1 = Math.exp(-((gx - 0.18) ** 2 + (gy - 0.12) ** 2) * 9) * 0.85;
      const glow2 = Math.exp(-((gx - 0.92) ** 2 + (gy - 0.95) ** 2) * 7) * 0.7;
      let r = base[0] + glow1 * 96 + glow2 * 18;
      let g = base[1] + glow1 * 44 + glow2 * 96;
      let b = base[2] + glow1 * 216 + glow2 * 168;

      // stacked "deck" cards
      const cards = [
        { cx: 256, cy: 300, hw: 168, hh: 54, r: 30, col: [34, 211, 238], a: 0.55 },
        { cx: 256, cy: 236, hw: 148, hh: 46, r: 26, col: [196, 181, 253], a: 0.8 },
        { cx: 256, cy: 178, hw: 120, hh: 38, r: 22, col: [255, 255, 255], a: 1 },
      ];
      for (const c of cards) {
        const d = sdRoundRect(u * 512, (v * 512) * 1, c.cx, c.cy, c.hw, c.hh * 1, c.r);
        const cover = 1 - smooth(-1.5, 1.5, d);
        if (cover > 0) {
          const edge = smooth(0, 1, -d / 1.5);
          const a = cover * c.a;
          r = r * (1 - a) + c.col[0] * a;
          g = g * (1 - a) + c.col[1] * a;
          b = b * (1 - a) + c.col[2] * a;
          void edge;
        }
      }

      // circular "play" chip
      const dist = Math.hypot(u * 512 - 256, v * 512 - 86);
      const chip = 1 - smooth(38, 40.5, dist);
      if (chip > 0) {
        const inner2 = 1 - smooth(0, 1.2, Math.abs(dist - 38));
        r = r * (1 - chip) + 124 * chip * 0.0 + 12 * chip;
        g = g * (1 - chip) + 8 * chip;
        b = b * (1 - chip) + 22 * chip;
        void inner2;
        // triangle
        const tx = u * 512 - 256;
        const ty = v * 512 - 86;
        const tri =
          tx > -11 &&
          tx < 20 &&
          Math.abs(ty) < (20 - tx) * 0.85 &&
          tx < 20;
        if (tri) {
          r = 124;
          g = 92;
          b = 255;
        }
      }

      const idx = (y * size + x) * 4;
      buf[idx] = Math.max(0, Math.min(255, Math.round(r)));
      buf[idx + 1] = Math.max(0, Math.min(255, Math.round(g)));
      buf[idx + 2] = Math.max(0, Math.min(255, Math.round(b)));
      buf[idx + 3] = 255;
    }
  }
  return encodePng(size, size, buf);
}

const targets = [
  [180, "icon-180.png", {}],
  [192, "icon-192.png", {}],
  [512, "icon-512.png", {}],
  [512, "icon-maskable-512.png", { maskable: true }],
];

for (const [size, name, opts] of targets) {
  writeFileSync(resolve(outDir, name), draw(size, opts));
  console.log("icon:", name, size);
}

// simple SVG variant for browser tabs
writeFileSync(
  resolve(outDir, "icon.svg"),
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512">
  <defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1">
    <stop offset="0" stop-color="#1b1440"/><stop offset="1" stop-color="#05060a"/>
  </linearGradient></defs>
  <rect width="512" height="512" fill="url(#g)"/>
  <rect x="88" y="246" width="336" height="108" rx="30" fill="#22d3ee" opacity=".55"/>
  <rect x="108" y="190" width="296" height="92" rx="26" fill="#c4b5fd" opacity=".8"/>
  <rect x="136" y="140" width="240" height="76" rx="22" fill="#fff"/>
  <circle cx="256" cy="88" r="38" fill="#0c0816"/>
  <path d="M245 70v36l28-18z" fill="#7c5cff"/>
</svg>
`,
);
console.log("icon: icon.svg");
