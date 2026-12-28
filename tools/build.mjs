#!/usr/bin/env node
/* ساخت بسته‌های انتشار بدون وابستگی خارجی:
   - dist/fontineh-v<version>-desktop.zip  (Chrome/Edge: فقط service_worker)
   - dist/fontineh-v<version>-firefox.zip  (Firefox: background.scripts + browser_specific_settings)
   اجرا: node tools/build.mjs
*/
import { readFileSync, writeFileSync, existsSync, readdirSync, statSync, mkdirSync } from 'node:fs';
import { deflateRawSync } from 'node:zlib';
import { join, dirname, relative, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const DIST = join(ROOT, 'dist');

// فقط فایل‌های لازم برای اجرای افزونه (بدون README، CHROMEWEBSTORE، tools و dist)
const INCLUDE_DIRS = ['_locales', 'fonts', 'icons', 'options', 'popup', 'src', 'ui'];
const INCLUDE_FILES = ['manifest.json', 'background.js', 'LICENSE'];

// Firefox 128 حداقل نسخه برای world:"MAIN" و match_origin_as_fallback در content_scripts است.
// data_collection_permissions برای ارسال به addons.mozilla.org (از نوامبر 2025) الزامی است؛ افزونه هیچ داده‌ای جمع‌آوری نمی‌کند.
const FIREFOX_SETTINGS = {
  gecko: {
    id: 'fontineh@aayjayzee.github.io',
    strict_min_version: '128.0',
    data_collection_permissions: {
      required: ['none']
    }
  }
};

// ---------- اعتبارسنجی manifest ----------
function validateManifest(m) {
  const missing = [];
  const need = (p) => {
    if (typeof p !== 'string' || !p) return;
    if (!existsSync(join(ROOT, p))) missing.push(p);
  };
  for (const icon of Object.values(m.icons || {})) need(icon);
  for (const icon of Object.values((m.action && m.action.default_icon) || {})) need(icon);
  need(m.action && m.action.default_popup);
  need(m.options_ui && m.options_ui.page);
  need(m.background && m.background.service_worker);
  for (const cs of m.content_scripts || []) for (const js of cs.js || []) need(js);
  for (const war of m.web_accessible_resources || []) for (const r of war.resources || []) if (!r.includes('*')) need(r);
  if (missing.length) {
    throw new Error('فایل‌های ارجاع‌شده در manifest.json پیدا نشدند:\n  - ' + missing.join('\n  - '));
  }
}

// ---------- ZIP (deflate) ----------
const CRC_TABLE = (() => {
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
  for (let i = 0; i < buf.length; i++) c = CRC_TABLE[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

function dosDateTime(d) {
  const time = (d.getHours() << 11) | (d.getMinutes() << 5) | Math.floor(d.getSeconds() / 2);
  const date = ((d.getFullYear() - 1980) << 9) | ((d.getMonth() + 1) << 5) | d.getDate();
  return { time, date };
}

function makeZip(entries) {
  const { time, date } = dosDateTime(new Date());
  const chunks = [];
  const central = [];
  let offset = 0;

  for (const e of entries) {
    const name = Buffer.from(e.name, 'utf8');
    const raw = e.data;
    const crc = crc32(raw);
    const deflated = deflateRawSync(raw, { level: 9 });
    const useDeflate = deflated.length < raw.length;
    const body = useDeflate ? deflated : raw;
    const method = useDeflate ? 8 : 0;
    const flags = 0x0800; // UTF-8 filename

    const local = Buffer.alloc(30);
    local.writeUInt32LE(0x04034b50, 0);
    local.writeUInt16LE(20, 4);
    local.writeUInt16LE(flags, 6);
    local.writeUInt16LE(method, 8);
    local.writeUInt16LE(time, 10);
    local.writeUInt16LE(date, 12);
    local.writeUInt32LE(crc, 14);
    local.writeUInt32LE(body.length, 18);
    local.writeUInt32LE(raw.length, 22);
    local.writeUInt16LE(name.length, 26);
    local.writeUInt16LE(0, 28);
    chunks.push(local, name, body);

    const cd = Buffer.alloc(46);
    cd.writeUInt32LE(0x02014b50, 0);
    cd.writeUInt16LE(0x031e, 4); // made by: unix, v3.0
    cd.writeUInt16LE(20, 6);
    cd.writeUInt16LE(flags, 8);
    cd.writeUInt16LE(method, 10);
    cd.writeUInt16LE(time, 12);
    cd.writeUInt16LE(date, 14);
    cd.writeUInt32LE(crc, 16);
    cd.writeUInt32LE(body.length, 20);
    cd.writeUInt32LE(raw.length, 24);
    cd.writeUInt16LE(name.length, 28);
    cd.writeUInt16LE(0, 30);
    cd.writeUInt16LE(0, 32);
    cd.writeUInt16LE(0, 34);
    cd.writeUInt16LE(0, 36);
    cd.writeUInt32LE((0o100644 << 16) >>> 0, 38);
    cd.writeUInt32LE(offset, 42);
    central.push(cd, name);

    offset += local.length + name.length + body.length;
  }

  const cdBuf = Buffer.concat(central);
  const end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50, 0);
  end.writeUInt16LE(0, 4);
  end.writeUInt16LE(0, 6);
  end.writeUInt16LE(entries.length, 8);
  end.writeUInt16LE(entries.length, 10);
  end.writeUInt32LE(cdBuf.length, 12);
  end.writeUInt32LE(offset, 16);
  end.writeUInt16LE(0, 20);

  return Buffer.concat([...chunks, cdBuf, end]);
}

// ---------- جمع‌آوری فایل‌ها ----------
function walk(dir, out) {
  for (const name of readdirSync(dir).sort()) {
    if (name.startsWith('.')) continue;
    const full = join(dir, name);
    if (statSync(full).isDirectory()) walk(full, out);
    else out.push(full);
  }
}

function collectFiles() {
  const files = [];
  for (const f of INCLUDE_FILES) {
    const full = join(ROOT, f);
    if (!existsSync(full)) throw new Error('فایل لازم پیدا نشد: ' + f);
    files.push(full);
  }
  for (const d of INCLUDE_DIRS) {
    const full = join(ROOT, d);
    if (!existsSync(full)) throw new Error('پوشه‌ی لازم پیدا نشد: ' + d);
    walk(full, files);
  }
  return files.map((full) => relative(ROOT, full).split(sep).join('/'));
}

function toEntry(relPath, data) {
  return { name: relPath, data };
}

// ---------- main ----------
const manifest = JSON.parse(readFileSync(join(ROOT, 'manifest.json'), 'utf8'));
validateManifest(manifest);
const version = manifest.version;
const relFiles = collectFiles();

const firefoxManifest = Object.assign({}, manifest, {
  background: { scripts: ['src/constants.js', 'background.js'] },
  browser_specific_settings: FIREFOX_SETTINGS
});
delete firefoxManifest.minimum_chrome_version;

mkdirSync(DIST, { recursive: true });

function buildZip(target, manifestObj) {
  const entries = relFiles.map((rel) => {
    if (rel === 'manifest.json') return toEntry(rel, Buffer.from(JSON.stringify(manifestObj, null, 2) + '\n', 'utf8'));
    return toEntry(rel, readFileSync(join(ROOT, rel)));
  });
  const zip = makeZip(entries);
  const out = join(DIST, `fontineh-v${version}-${target}.zip`);
  writeFileSync(out, zip);
  return { out, count: entries.length, size: zip.length };
}

const results = [
  buildZip('desktop', manifest),
  buildZip('firefox', firefoxManifest)
];
for (const r of results) {
  console.log(`${relative(ROOT, r.out)}  (${r.count} files, ${(r.size / 1024).toFixed(1)} KB)`);
}
