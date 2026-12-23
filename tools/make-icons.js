/* آیکون‌های PNG افزونه بدون هیچ کتابخانه‌ی بیرونی (خروجی PNG با zlib داخلی Node) */
const fs = require('fs');
const path = require('path');
const zlib = require('zlib');

const outDir = path.join(__dirname, '..', 'icons');
fs.mkdirSync(outDir, { recursive: true });

// ---------- CRC32 ----------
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
  len.writeUInt32BE(data.length, 0);
  const t = Buffer.from(type, 'ascii');
  const body = Buffer.concat([t, data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(body), 0);
  return Buffer.concat([len, body, crc]);
}

function writePng(file, w, h, rgba) {
  const sig = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(w, 0);
  ihdr.writeUInt32BE(h, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // RGBA
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;
  const raw = Buffer.alloc((w * 4 + 1) * h);
  for (let y = 0; y < h; y++) {
    raw[y * (w * 4 + 1)] = 0;
    rgba.copy(raw, y * (w * 4 + 1) + 1, y * w * 4, (y + 1) * w * 4);
  }
  const idat = zlib.deflateSync(raw, { level: 9 });
  fs.writeFileSync(file, Buffer.concat([sig, chunk('IHDR', ihdr), chunk('IDAT', idat), chunk('IEND', Buffer.alloc(0))]));
}

// ---------- رسم ----------
function render(size) {
  const SS = 4; // سوپرسمپلینگ
  const W = size * SS;
  const px = new Float32Array(W * W * 4);

  const set = (x, y, r, g, b, a) => {
    if (x < 0 || y < 0 || x >= W || y >= W) return;
    const i = (y * W + x) * 4;
    const ca = px[i + 3];
    const na = a + ca * (1 - a);
    if (na <= 0) return;
    px[i] = (r * a + px[i] * ca * (1 - a)) / na;
    px[i + 1] = (g * a + px[i + 1] * ca * (1 - a)) / na;
    px[i + 2] = (b * a + px[i + 2] * ca * (1 - a)) / na;
    px[i + 3] = na;
  };

  // پس‌زمینه: مربع گرد با گرادیان
  const radius = W * 0.235;
  const pad = W * 0.0;
  const inRounded = (x, y, x0, y0, x1, y1, r) => {
    const cx = Math.min(Math.max(x, x0 + r), x1 - r);
    const cy = Math.min(Math.max(y, y0 + r), y1 - r);
    const dx = x - cx,
      dy = y - cy;
    return dx * dx + dy * dy <= r * r || (x >= x0 && x <= x1 && y >= y0 && y <= y1 && (Math.abs(x - cx) <= r || Math.abs(y - cy) <= r));
  };
  const x0 = pad,
    y0 = pad,
    x1 = W - pad,
    y1 = W - pad;
  for (let y = 0; y < W; y++) {
    for (let x = 0; x < W; x++) {
      if (inRounded(x + 0.5, y + 0.5, x0, y0, x1, y1, radius)) {
        const t = y / W;
        const r = 0.07 + 0.06 * (1 - t);
        const g = 0.10 + 0.09 * (1 - t);
        const b = 0.16 + 0.14 * (1 - t);
        set(x, y, r, g, b, 1);
      }
    }
  }

  // حرف «ف» فارسی (نماد فونت فارسی) با شکل ساده و ضخیم
  // بدنه‌ی کشیده + نقطه
  const cx = W * 0.5;
  const cy = W * 0.56;
  const strokeW = W * 0.098;
  const accent = [0.42, 0.72, 1.0];

  // خط منحنی افقی «ف»: یک کاسه
  const bowlY = cy + W * 0.045;
  const bowlX0 = W * 0.225;
  const bowlX1 = W * 0.775;
  for (let x = bowlX0; x <= bowlX1; x += 0.35) {
    const u = (x - bowlX0) / (bowlX1 - bowlX0);
    const yy = bowlY + Math.sin(u * Math.PI) * -W * 0.085 + W * 0.0;
    for (let o = -strokeW / 2; o <= strokeW / 2; o += 0.35) set(Math.round(x), Math.round(yy + o), accent[0], accent[1], accent[2], 1);
  }
  // سر بالای کاسه (چوب عمودی کوتاه)
  for (let y = cy - W * 0.145; y <= bowlY - W * 0.02; y += 0.3) {
    for (let o = -strokeW / 2; o <= strokeW / 2; o += 0.3) set(Math.round(bowlX1 + o), Math.round(y), accent[0], accent[1], accent[2], 1);
  }
  // نقطه‌ی «ف» بالای خط
  const dotY = cy - W * 0.235;
  const dotR = strokeW * 0.62;
  for (let dy = -dotR; dy <= dotR; dy += 0.3) {
    for (let dx = -dotR; dx <= dotR; dx += 0.3) {
      if (dx * dx + dy * dy <= dotR * dotR) set(Math.round(cx + dx), Math.round(dotY + dy), accent[0], accent[1], accent[2], 1);
    }
  }
  // خط زیرین (کشیدگی) سبز
  const green = [0.09, 0.78, 0.55];
  const lineY = cy + W * 0.215;
  for (let x = W * 0.27; x <= W * 0.73; x += 0.3) {
    for (let o = -W * 0.026; o <= W * 0.026; o += 0.3) set(Math.round(x), Math.round(lineY + o), green[0], green[1], green[2], 0.95);
  }

  // downsample
  const out = Buffer.alloc(size * size * 4);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      let r = 0,
        g = 0,
        b = 0,
        a = 0;
      for (let sy = 0; sy < SS; sy++) {
        for (let sx = 0; sx < SS; sx++) {
          const i = ((y * SS + sy) * W + (x * SS + sx)) * 4;
          const al = px[i + 3];
          r += px[i] * al;
          g += px[i + 1] * al;
          b += px[i + 2] * al;
          a += al;
        }
      }
      const n = SS * SS;
      const i2 = (y * size + x) * 4;
      if (a > 0) {
        out[i2] = Math.round(Math.min(255, (r / a) * 255));
        out[i2 + 1] = Math.round(Math.min(255, (g / a) * 255));
        out[i2 + 2] = Math.round(Math.min(255, (b / a) * 255));
      }
      out[i2 + 3] = Math.round(Math.min(255, (a / n) * 255));
    }
  }
  return out;
}

for (const size of [16, 32, 48, 128]) {
  const rgba = render(size);
  writePng(path.join(outDir, `icon${size}.png`), size, size, rgba);
  console.log('icons/icon' + size + '.png');
}
