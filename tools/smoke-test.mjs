#!/usr/bin/env node
/* تست دود افزونه (Smoke test) روی Chromium/Edge به‌صورت headless.
   نیازمند puppeteer-core است (در وابستگی‌های افزونه نیست):
     npm i --no-save puppeteer-core
     node tools/smoke-test.mjs
   انتخاب مرورگر: متغیر محیطی PFS_BROWSER (مسیر کامل exe) یا جست‌وجوی خودکار Edge/Chrome.
   این فایل داخل بسته‌ی انتشار قرار نمی‌گیرد (tools در build.mjs include نشده است).
*/
import puppeteer from 'puppeteer-core';
import http from 'node:http';
import { existsSync, readFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const EXT = ROOT;
const MANIFEST_VERSION = JSON.parse(readFileSync(join(ROOT, 'manifest.json'), 'utf8')).version;
const BROWSER_CANDIDATES = [
  'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
  'C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe',
  'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
  'C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe'
];
const CHROME = process.env.PFS_BROWSER || BROWSER_CANDIDATES.find((p) => existsSync(p));
if (!CHROME) {
  console.error('مرورگر Chromium/Edge پیدا نشد. مسیر آن را در PFS_BROWSER تنظیم کنید.');
  process.exit(2);
}

const results = [];
const check = (name, cond, extra = '') => {
  results.push({ name, ok: !!cond, extra });
  console.log((cond ? 'PASS ' : 'FAIL ') + name + (extra ? '  -> ' + extra : ''));
};
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// ---------- fixture server ----------
const HTML = `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>Fixture Page</title></head>
<body>
<h1 id="title">Hello Fixture</h1>
<p id="para">سلام دنیا، این یک متن آزمایشی فارسی است.</p>
<pre id="pre"><code id="code">const x = 1;</code></pre>
<div id="box"><span class="item">آیتم اول</span><span class="item">آیتم دوم</span></div>
<button id="btn">دکمه آزمایشی</button>
</body></html>`;
const server = http.createServer((req, res) => {
  res.writeHead(200, { 'content-type': 'text/html; charset=utf-8' });
  res.end(HTML);
});
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const PORT = server.address().port;
const ORIGIN = `http://127.0.0.1:${PORT}`;

const browser = await puppeteer.launch({
  executablePath: CHROME,
  headless: true,
  protocolTimeout: 30000,
  args: [
    `--disable-extensions-except=${EXT}`,
    `--load-extension=${EXT}`,
    '--no-first-run',
    '--no-default-browser-check',
    '--disable-features=DisableLoadExtensionCommandLineSwitch'
  ]
});

const errors = [];
try {
  const swTarget = await browser.waitForTarget((t) => t.type() === 'service_worker' && t.url().endsWith('/background.js'), { timeout: 20000 });
  const extId = new URL(swTarget.url()).host;
  console.log('SW target:', swTarget.url());
  const worker = await swTarget.worker();
  const swErrors = [];
  const cdp = await swTarget.createCDPSession();
  await cdp.send('Runtime.enable');
  cdp.on('Runtime.exceptionThrown', (e) => swErrors.push('EXC: ' + (e.exceptionDetails.exception?.description || e.exceptionDetails.text)));
  cdp.on('Runtime.consoleAPICalled', (e) => { if (e.type === 'error' || e.type === 'warning') swErrors.push(e.type + ': ' + e.args.map((a) => a.value || a.description || '').join(' ')); });

  // SW sanity (onInstalled writes default settings asynchronously)
  for (let i = 0; i < 30; i++) { const ok = await worker.evaluate(async () => !!(await chrome.storage.local.get('pfs:settings'))['pfs:settings']); if (ok) break; await sleep(100); }
  const swInfo = await worker.evaluate(async () => {
    const m = chrome.runtime.getManifest();
    const st = await chrome.storage.local.get(['pfs:settings']);
    return { version: m.version, hasSettings: !!st['pfs:settings'], settings: st['pfs:settings'], defaults: PFS.C.DEFAULT_SETTINGS };
  });
  check('SW loaded with shared constants (importScripts)', swInfo.version === MANIFEST_VERSION && !!swInfo.hasSettings, JSON.stringify(swInfo));
  check('DEFAULT_SETTINGS shared with SW', swInfo.defaults && swInfo.defaults.fontFamily === 'vazirmatn');

  const watch = (page, label) => {
    page.on('pageerror', (e) => errors.push(`[${label}] pageerror: ${e.message}`));
    page.on('console', (m) => { if (m.type() === 'error') errors.push(`[${label}] console.error: ${m.text()}`); });
  };

  // ---------- options page ----------
  const options = await browser.newPage();
  watch(options, 'options');
  await options.goto(`chrome-extension://${extId}/options/options.html`, { waitUntil: 'load' });
  await sleep(300);
  const optInfo = await options.evaluate(() => ({ title: document.title, hasUI: !!PFS.uiShared, hasOptions: !!PFS.options }));
  check('options page loads', optInfo.hasUI && optInfo.hasOptions, JSON.stringify(optInfo));

  const mutate = (op, payload) => options.evaluate((op, payload) => PFS.uiShared.send({ type: 'pfs:mutate', op, payload }), op, payload);
  const getState = () => options.evaluate(() => PFS.uiShared.send({ type: 'pfs:get-state' }));

  // ---------- fixture page ----------
  const page = await browser.newPage();
  watch(page, 'fixture');
  await page.goto(`${ORIGIN}/`, { waitUntil: 'load' });
  await sleep(600);
  const before = await page.evaluate(() => ({ h1: getComputedStyle(document.getElementById('title')).fontFamily, applied: !!document.getElementById('title').style.fontFamily }));
  check('font NOT applied before enabling site (default off)', !/Vazirmatn/.test(before.h1), JSON.stringify(before));

  // enable domain via mutate
  const en = await mutate('set-domain-enabled', { origin: ORIGIN, on: true });
  check('set-domain-enabled works', en.ok === true && en.state.domainsOn.includes(ORIGIN));
  await sleep(1200);
  const after = await page.evaluate(() => ({
    para: getComputedStyle(document.getElementById('para')).fontFamily,
    title: getComputedStyle(document.getElementById('title')).fontFamily,
    code: getComputedStyle(document.getElementById('code')).fontFamily,
    pre: getComputedStyle(document.getElementById('pre')).fontFamily,
    fonts: Array.from(document.fonts).map((f) => f.family + ' ' + f.weight + ' ' + f.status)
  }));
  check('Vazirmatn RD applied to paragraph text', /Vazirmatn RD/.test(after.para), after.para.slice(0, 60));
  check('code/pre untouched', !/Vazirmatn RD/.test(after.code) && !/Vazirmatn RD/.test(after.pre), after.code.slice(0, 60));
  check('only Vazirmatn faces loaded (not Dastkhat)', after.fonts.length === 2 && after.fonts.every((f) => /Vazirmatn/.test(f)), after.fonts.join(' | '));

  // save a rule, check style applies
  const saved = await mutate('save-target', {
    origin: ORIGIN, pagePath: '/', scope: 'page', frame: '', title: 'Fixture',
    target: { selector: '#para', similar: false, props: { fontSize: 22, direction: 'rtl', lineHeight: 1.8 } }
  });
  check('save-target works', saved.ok === true && saved.result.rules.length === 1, JSON.stringify(saved.error || ''));
  await sleep(500);
  const styled = await page.evaluate(() => {
    const cs = getComputedStyle(document.getElementById('para'));
    return { fs: cs.fontSize, dir: cs.direction, lh: cs.lineHeight };
  });
  check('saved rule applied (22px, rtl, 1.8 line-height)', styled.fs === '22px' && styled.dir === 'rtl' && styled.lh === '39.6px', JSON.stringify(styled));

  const ruleId = saved.result.rules[0].id;
  const offTarget = await mutate('set-target-enabled', { id: ruleId, selector: '#para', rootChain: [], enabled: false });
  await sleep(400);
  const afterOff = await page.evaluate(() => getComputedStyle(document.getElementById('para')).fontSize);
  check('set-target-enabled(false) reverts only that target', offTarget.ok === true && afterOff !== '22px', 'fontSize=' + afterOff);
  await mutate('set-target-enabled', { id: ruleId, selector: '#para', rootChain: [], enabled: true });
  await sleep(300);

  // ---------- popup ----------
  const tabId = await options.evaluate(async (o) => {
    const tabs = await chrome.tabs.query({ url: o + '/*' });
    return tabs[0] && tabs[0].id;
  }, ORIGIN);
  check('found fixture tab id from extension page', tabId != null, String(tabId));
  const popup = await browser.newPage();
  watch(popup, 'popup');
  await popup.goto(`chrome-extension://${extId}/popup/popup.html?tabId=${tabId}`, { waitUntil: 'load' });
  await sleep(700);
  const popInfo = await popup.evaluate(() => ({
    site: document.getElementById('siteName').textContent,
    siteOn: document.getElementById('swSiteOn').classList.contains('on'),
    fontOn: document.getElementById('swFont').classList.contains('on'),
    fontDisabled: document.getElementById('swFont').disabled,
    rules: document.querySelectorAll('#rulesList .rule').length,
    fam: document.getElementById('fontFamily').value
  }));
  check('popup shows site enabled + font on + 1 rule row', popInfo.siteOn && popInfo.fontOn && !popInfo.fontDisabled && popInfo.rules === 1, JSON.stringify(popInfo));

  // toggle font switch -> per-site off (__off__), global stays on
  await popup.click('#swFont');
  await sleep(900);
  let st = await getState();
  const popAfterMute = await popup.evaluate(() => ({ fontOn: document.getElementById('swFont').classList.contains('on') }));
  const mutedFamily = await page.evaluate(() => getComputedStyle(document.getElementById('para')).fontFamily);
  check('popup font switch mutes font for THIS site only', st.siteFonts[ORIGIN] === '__off__' && st.settings.fontEnabled !== false && popAfterMute.fontOn === false, JSON.stringify({ siteFont: st.siteFonts[ORIGIN], global: st.settings.fontEnabled }));
  check('muted site no longer gets web font', !/Vazirmatn RD/.test(mutedFamily), mutedFamily.slice(0, 60));
  // while muted, saved rule styles still apply
  const stillStyled = await page.evaluate(() => getComputedStyle(document.getElementById('para')).fontSize);
  check('element styles still apply while font muted', stillStyled === '22px', stillStyled);

  await popup.click('#swFont');
  await sleep(900);
  st = await getState();
  const popUnmuted = await popup.evaluate(() => document.getElementById('swFont').classList.contains('on'));
  check('popup font switch turns font back on for site', st.siteFonts[ORIGIN] === undefined && popUnmuted === true, JSON.stringify(st.siteFonts));

  // popup target toggle (eye button) -> target disabled
  await popup.click('#rulesList .rule [data-act="toggle"]');
  await sleep(700);
  st = await getState();
  check('popup eye toggles single target (not whole rule)', st.rules[0].enabled === true && st.rules[0].targets[0].enabled === false, JSON.stringify({ rule: st.rules[0].enabled, target: st.rules[0].targets[0].enabled }));
  await popup.click('#rulesList .rule [data-act="toggle"]');
  await sleep(700);
  st = await getState();
  check('popup eye re-enables target', st.rules[0].targets[0].enabled === true);

  // ---------- backup validate + import + reset-all ----------
  const backup = {
    app: 'fontineh', schema: 1,
    settings: { enabled: true, fontEnabled: true, fontFamily: 'dastkhat', lastScope: 'domain' },
    domainsOff: [], domainsOn: [ORIGIN], siteFonts: { [ORIGIN]: 'vazirmatn', 'https://bad.example': 'nope-font' },
    rules: st.rules
  };
  const validated = await options.evaluate((raw) => PFS.options.validateBackup(raw), JSON.stringify(backup));
  check('validateBackup accepts domainsOn/siteFonts and drops invalid font', validated.ok && validated.data.domainsOn.length === 1 && validated.data.siteFonts[ORIGIN] === 'vazirmatn' && !validated.data.siteFonts['https://bad.example'] && validated.warnings.length > 0, JSON.stringify({ w: validated.warnings, fonts: validated.data.siteFonts, s: validated.data.settings }));

  const imp = await mutate('import-backup', { rules: st.rules, domainsOff: [], domainsOn: [ORIGIN], siteFonts: { [ORIGIN]: '__off__' }, settings: { enabled: true, fontEnabled: true, fontFamily: 'dastkhat', lastScope: 'page' } });
  check('import-backup restores domainsOn/siteFonts/settings.fontFamily', imp.ok === true && imp.state.domainsOn.includes(ORIGIN) && imp.state.siteFonts[ORIGIN] === '__off__' && imp.state.settings.fontFamily === 'dastkhat', JSON.stringify(imp.error || imp.state.settings));

  const badFont = await options.evaluate(async () => {
    try {
      return await PFS.uiShared.send({ type: 'pfs:mutate', op: 'set-site-font', payload: { origin: 'http://127.0.0.1:1', fontFamily: 'evil' } });
    } catch (e) {
      return { ok: false, err: e.message };
    }
  });
  check('set-site-font rejects unknown font', badFont.ok === false || badFont.err, JSON.stringify(badFont).slice(0, 120));

  const badSetting = await mutate('update-setting', { patch: { fontFamily: 'comic-sans', evilKey: 1, enabled: 'yes' } });
  check('update-setting sanitizes patch', badSetting.ok === true && badSetting.state.settings.fontFamily !== 'comic-sans' && !('evilKey' in badSetting.state.settings) && badSetting.state.settings.enabled !== 'yes', JSON.stringify(badSetting.state.settings));

  // reset-all via UI button (confirm auto-accepted via stub)
  await options.evaluate(() => { window.confirm = () => true; });
  const beforeReset = await getState();
  check('pre-reset state has data', beforeReset.rules.length === 1 && beforeReset.domainsOn.includes(ORIGIN));
  await options.evaluate(() => { document.getElementById('btnResetAll').click(); });
  await sleep(800);
  const afterReset = await getState();
  check('reset-all button works (bug fix)', afterReset.ok !== false && afterReset.rules.length === 0 && afterReset.domainsOn.length === 0 && afterReset.domainsOff.length === 0 && Object.keys(afterReset.siteFonts || {}).length === 0 && afterReset.settings.fontFamily === 'vazirmatn' && afterReset.settings.enabled === true, JSON.stringify(afterReset).slice(0, 200));

  await sleep(500);
  const afterResetPage = await page.evaluate(() => ({ ff: getComputedStyle(document.getElementById('para')).fontFamily, fs: getComputedStyle(document.getElementById('para')).fontSize }));
  check('after reset-all, site disabled and styles removed', !/Vazirmatn RD/.test(afterResetPage.ff) && afterResetPage.fs !== '22px', JSON.stringify(afterResetPage));

  // ---------- errors ----------
  await sleep(300);
  check('no service worker exceptions/warnings', swErrors.length === 0, swErrors.join(' || '));
  check('no page errors in options/popup/fixture', errors.length === 0, errors.join(' || '));
} catch (e) {
  console.error('TEST CRASH:', e && e.stack || e);
  results.push({ name: 'test-run', ok: false, extra: String(e && e.message) });
} finally {
  await browser.close().catch(() => {});
  server.close();
}

const failed = results.filter((r) => !r.ok);
console.log(`\n${results.length - failed.length}/${results.length} passed`);
process.exit(failed.length ? 1 : 0);
