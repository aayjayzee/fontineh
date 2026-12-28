/* Service worker: تحویل بایت‌های فونت به content script (دور زدن CSP صفحه)،
   تنها نویسنده‌ی chrome.storage.local، و پخش تغییرات به همه‌ی تب‌ها */
'use strict';

// ثابت‌های مشترک از src/constants.js:
// - Chrome: از طریق importScripts در همین service worker
// - Firefox: در بسته‌ی ساخته‌شده با tools/build.mjs، src/constants.js پیش از background.js در background.scripts قرار دارد
if (typeof importScripts === 'function' && !(globalThis.PFS && globalThis.PFS.C)) {
  importScripts('src/constants.js');
}
const C = globalThis.PFS && globalThis.PFS.C;
if (!C) throw new Error('[فونتینه] src/constants.js بارگذاری نشد');

const ST = C.STORAGE;
const DEFAULT_SETTINGS = C.DEFAULT_SETTINGS;
const FONT_CATALOG = C.FONT_CATALOG;
const FONT_OFF = C.FONT_OFF;

const isFontKey = (k) => typeof k === 'string' && Object.prototype.hasOwnProperty.call(FONT_CATALOG, k);

const fontCache = new Map(); // file -> base64 (فقط کش؛ با پایان SW پاک می‌شود و دوباره ساخته می‌شود)

// ---------- صف نوشتن ----------
// فقط برای سریال‌سازی نوشتن‌های هم‌زمان در طول عمر همین SW است؛ state واقعی در chrome.storage است.
let queue = Promise.resolve();
function serialize(fn) {
  const run = queue.then(fn, fn);
  queue = run.catch(() => {});
  return run;
}

// ---------- IO ----------
async function readAll() {
  const data = await chrome.storage.local.get([ST.SETTINGS, ST.RULES, ST.DOMAINS_OFF, ST.DOMAINS_ON, ST.SITE_FONTS]);
  const settings = Object.assign({}, DEFAULT_SETTINGS, data[ST.SETTINGS] || {});
  const rules = Array.isArray(data[ST.RULES]) ? data[ST.RULES] : [];
  const domainsOff = Array.isArray(data[ST.DOMAINS_OFF]) ? data[ST.DOMAINS_OFF] : [];
  const domainsOn = Array.isArray(data[ST.DOMAINS_ON]) ? data[ST.DOMAINS_ON] : [];
  const siteFonts = data[ST.SITE_FONTS] && typeof data[ST.SITE_FONTS] === 'object' ? data[ST.SITE_FONTS] : {};
  return { settings, rules, domainsOff, domainsOn, siteFonts };
}

function uid() {
  return 'r' + Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
}

function normalizePath(p) {
  if (!p) return '/';
  p = String(p).split('#')[0].split('?')[0];
  if (!p.startsWith('/')) p = '/' + p;
  if (p.length > 1 && p.endsWith('/')) p = p.slice(0, -1);
  return p || '/';
}

function sanitizeOrigins(list) {
  return Array.from(new Set((Array.isArray(list) ? list : []).filter((x) => typeof x === 'string' && /^(https?:|file:)/.test(x))));
}

function sanitizeSiteFonts(obj) {
  const clean = {};
  if (!obj || typeof obj !== 'object' || Array.isArray(obj)) return clean;
  for (const [origin, val] of Object.entries(obj)) {
    if (!/^(https?:|file:)/.test(origin)) continue;
    if (val === FONT_OFF || isFontKey(val)) clean[origin] = val;
  }
  return clean;
}

function sanitizeSettingsPatch(patch) {
  const clean = {};
  if (!patch || typeof patch !== 'object') return clean;
  if (typeof patch.enabled === 'boolean') clean.enabled = patch.enabled;
  if (typeof patch.fontEnabled === 'boolean') clean.fontEnabled = patch.fontEnabled;
  if (isFontKey(patch.fontFamily)) clean.fontFamily = patch.fontFamily;
  if (patch.lastScope === 'page' || patch.lastScope === 'domain') clean.lastScope = patch.lastScope;
  if (patch.panelPosition === null) {
    clean.panelPosition = null;
  } else if (patch.panelPosition && typeof patch.panelPosition === 'object') {
    const left = Number(patch.panelPosition.left);
    const top = Number(patch.panelPosition.top);
    if (isFinite(left) && isFinite(top)) clean.panelPosition = { left: Math.round(left), top: Math.round(top) };
  }
  return clean;
}

function sanitizeProps(props) {
  const clean = {};
  if (!props || typeof props !== 'object') return clean;
  if (props.fontSize != null && isFinite(Number(props.fontSize))) {
    const v = Number(props.fontSize);
    if (v >= 2 && v <= 400) clean.fontSize = Math.round(v * 100) / 100;
  }
  if (props.lineHeight != null && isFinite(Number(props.lineHeight))) {
    const v = Number(props.lineHeight);
    if (v >= 0.5 && v <= 6) clean.lineHeight = Math.round(v * 100) / 100;
  }
  if (props.direction === 'rtl' || props.direction === 'ltr') clean.direction = props.direction;
  if (['right', 'left', 'center', 'justify', 'start'].includes(props.textAlign)) clean.textAlign = props.textAlign;
  if (props.noFont) clean.noFont = true;
  if (props.hidden) clean.hidden = true;
  return clean;
}

function sanitizeTarget(t) {
  if (!t || typeof t !== 'object' || typeof t.selector !== 'string' || !t.selector.trim()) return null;
  const props = sanitizeProps(t.props);
  const target = {
    selector: String(t.selector).trim().slice(0, 1200),
    similar: !!t.similar,
    classSignature: typeof t.classSignature === 'string' && t.classSignature ? t.classSignature.slice(0, 600) : null,
    rootChain: Array.isArray(t.rootChain) ? t.rootChain.filter((s) => typeof s === 'string' && s).slice(0, 12) : [],
    enabled: t.enabled !== false,
    props
  };
  // اگر هیچ پراپی ندارد ولی hidden یا noFont هم نیست → بی‌ارزش
  if (!Object.keys(props).length) return null;
  return target;
}

function sanitizeRule(r) {
  if (!r || typeof r !== 'object') return null;
  if (typeof r.origin !== 'string' || !/^(https?:|file:)/.test(r.origin)) return null;
  const targets = Array.isArray(r.targets) ? r.targets.map(sanitizeTarget).filter(Boolean) : [];
  if (!targets.length) return null;
  return {
    id: typeof r.id === 'string' && r.id ? r.id.slice(0, 80) : uid(),
    origin: r.origin,
    scope: r.scope === 'domain' ? 'domain' : 'page',
    pagePath: normalizePath(r.pagePath),
    frame: typeof r.frame === 'string' ? r.frame.slice(0, 80) : '',
    title: typeof r.title === 'string' ? r.title.slice(0, 120) : '',
    enabled: r.enabled !== false,
    order: Number.isFinite(r.order) ? r.order : Date.now(),
    createdAt: Number.isFinite(r.createdAt) ? r.createdAt : Date.now(),
    updatedAt: Date.now(),
    targets
  };
}

async function writeRules(rules) {
  await chrome.storage.local.set({ [ST.RULES]: rules });
}

// ---------- پخش ----------
async function broadcast(payload) {
  const msg = Object.assign({ type: 'pfs:state-changed' }, payload);
  const tabs = await chrome.tabs.query({});
  await Promise.allSettled(
    tabs.map((tab) => {
      if (!tab.id) return Promise.resolve();
      return chrome.tabs.sendMessage(tab.id, msg).catch(() => { /* تب بدون content script */ });
    })
  );
  try {
    await chrome.runtime.sendMessage(msg);
  } catch (e) { /* هیچ listener باز نیست */ }
}

// ---------- عملیات‌ها ----------
const OPS = {
  async 'save-target'(payload) {
    const { origin, pagePath, scope, frame, target, title } = payload;
    const t = sanitizeTarget(target);
    if (!origin || !t) throw new Error('ورودی نامعتبر');
    const { rules } = await readAll();
    const path = normalizePath(pagePath);
    const sc = scope === 'domain' ? 'domain' : 'page';
    const fr = String(frame || '').slice(0, 80);
    let rule = rules.find(
      (r) => r.origin === origin && r.scope === sc && normalizePath(r.pagePath) === path && (r.frame || '') === fr
    );
    const targetKey = (x) => x.selector + '\u0001' + (x.rootChain || []).join('>');
    if (!rule) {
      rule = sanitizeRule({
        id: uid(),
        origin,
        scope: sc,
        pagePath: path,
        frame: fr,
        title: title || '',
        enabled: true,
        order: Date.now(),
        targets: [t]
      });
      if (!rule) throw new Error('قانون نامعتبر');
      rules.push(rule);
    } else {
      const existing = rule.targets.find((x) => targetKey(x) === targetKey(t));
      if (existing) Object.assign(existing, { props: t.props, similar: t.similar, classSignature: t.classSignature, enabled: true });
      else rule.targets.push(t);
      rule.title = rule.title || title || '';
      rule.updatedAt = Date.now();
    }
    await writeRules(rules);
    return { ruleId: rule.id, rules };
  },

  // حذف یک هدف:
  // - با id (قانون مشخص): فقط همان قانون
  // - بدون id (سازگاری با نسخه‌ی قبل): همه‌ی قانون‌های منطبق با صفحه/دامنه
  // اگر rootChain آرایه باشد، هدف باید هم‌انتخابگر و هم‌زنجیره‌ی shadow باشد.
  async 'delete-target'(payload) {
    const { origin, pagePath, frame, selector, id, rootChain } = payload;
    const path = normalizePath(pagePath);
    const hasChain = Array.isArray(rootChain);
    const wantedChain = hasChain ? rootChain.join('\u0001') : '';
    const { rules } = await readAll();
    const out = [];
    for (const r of rules) {
      const sameRule = id
        ? r.id === id
        : r.origin === origin && (r.frame || '') === (frame || '') && (r.scope === 'domain' || normalizePath(r.pagePath) === path);
      if (sameRule) {
        r.targets = (r.targets || []).filter(
          (t) => !(t.selector === selector && (!hasChain || (t.rootChain || []).join('\u0001') === wantedChain))
        );
        if (r.targets.length) out.push(r);
      } else out.push(r);
    }
    await writeRules(out);
    return { rules: out };
  },

  async 'set-target-enabled'(payload) {
    const { rules } = await readAll();
    const r = rules.find((x) => x.id === payload.id);
    if (!r) throw new Error('قانون پیدا نشد');
    const wantedChain = Array.isArray(payload.rootChain) ? payload.rootChain.join('\u0001') : null;
    const t = (r.targets || []).find(
      (x) => x.selector === payload.selector && (wantedChain === null || (x.rootChain || []).join('\u0001') === wantedChain)
    );
    if (!t) throw new Error('هدف پیدا نشد');
    t.enabled = !!payload.enabled;
    r.updatedAt = Date.now();
    await writeRules(rules);
    return { rules };
  },

  async 'set-rule-enabled'(payload) {
    const { rules } = await readAll();
    const r = rules.find((x) => x.id === payload.id);
    if (r) {
      r.enabled = !!payload.enabled;
      r.updatedAt = Date.now();
    }
    await writeRules(rules);
    return { rules };
  },

  async 'delete-rule'(payload) {
    const { rules } = await readAll();
    const out = rules.filter((r) => r.id !== payload.id);
    await writeRules(out);
    return { rules: out };
  },

  async 'delete-rules'(payload) {
    const ids = new Set(payload.ids || []);
    const { rules } = await readAll();
    const out = rules.filter((r) => !ids.has(r.id));
    await writeRules(out);
    return { rules: out };
  },

  async 'clear-page'(payload) {
    const { origin, pagePath } = payload;
    const path = normalizePath(pagePath);
    const { rules } = await readAll();
    const out = rules.filter((r) => !(r.origin === origin && (r.scope === 'domain' || normalizePath(r.pagePath) === path)));
    await writeRules(out);
    return { rules: out, removed: rules.length - out.length };
  },

  async 'update-setting'(payload) {
    const { settings } = await readAll();
    const patch = sanitizeSettingsPatch(payload.patch);
    const next = Object.assign({}, settings, patch, { schema: 1 });
    await chrome.storage.local.set({ [ST.SETTINGS]: next });
    return { settings: next };
  },

  async 'set-domain-off'(payload) {
    const { domainsOff } = await readAll();
    const origin = String(payload.origin || '');
    if (!origin || !/^(https?:|file:)/.test(origin)) throw new Error('دامنه نامعتبر');
    const set = new Set(domainsOff);
    if (payload.off) set.add(origin);
    else set.delete(origin);
    const next = Array.from(set);
    await chrome.storage.local.set({ [ST.DOMAINS_OFF]: next });
    return { domainsOff: next };
  },

  // روشن کردن دامنه، آن را از لیست خاموش‌ها هم برمی‌دارد تا state ناسازگار نشود.
  async 'set-domain-enabled'(payload) {
    const { domainsOn, domainsOff } = await readAll();
    const origin = String(payload.origin || '');
    if (!origin || !/^(https?:|file:)/.test(origin)) throw new Error('دامنه نامعتبر');
    const onSet = new Set(domainsOn);
    const offSet = new Set(domainsOff);
    if (payload.on) {
      onSet.add(origin);
      offSet.delete(origin);
    } else {
      onSet.delete(origin);
    }
    const nextOn = Array.from(onSet);
    const nextOff = Array.from(offSet);
    const write = { [ST.DOMAINS_ON]: nextOn };
    if (payload.on) write[ST.DOMAINS_OFF] = nextOff;
    await chrome.storage.local.set(write);
    return { domainsOn: nextOn, domainsOff: nextOff };
  },

  // fontFamily: کلید فونت معتبر، '__off__' برای خاموش کردن فونت این سایت، یا ''/'__default__' برای حذف override
  async 'set-site-font'(payload) {
    const { siteFonts } = await readAll();
    const origin = String(payload.origin || '');
    const fontFamily = String(payload.fontFamily || '');
    if (!origin || !/^(https?:|file:)/.test(origin)) throw new Error('دامنه نامعتبر');
    if (fontFamily && fontFamily !== '__default__' && fontFamily !== FONT_OFF && !isFontKey(fontFamily)) {
      throw new Error('فونت نامعتبر');
    }
    const next = Object.assign({}, siteFonts);
    if (!fontFamily || fontFamily === '__default__') delete next[origin];
    else next[origin] = fontFamily;
    await chrome.storage.local.set({ [ST.SITE_FONTS]: next });
    return { siteFonts: next };
  },

  async 'replace-rules'(payload) {
    const list = (Array.isArray(payload.rules) ? payload.rules : []).map(sanitizeRule).filter(Boolean);
    await writeRules(list);
    return { rules: list };
  },

  async 'import-rules'(payload) {
    const incoming = (Array.isArray(payload.rules) ? payload.rules : []).map(sanitizeRule).filter(Boolean);
    const { rules } = await readAll();
    const map = new Map(rules.map((r) => [r.id, r]));
    let added = 0,
      updated = 0;
    for (const r of incoming) {
      if (map.has(r.id)) updated++;
      else added++;
      map.set(r.id, r);
    }
    const out = Array.from(map.values());
    await writeRules(out);
    return { rules: out, added, updated, total: out.length };
  },

  async 'import-backup'(payload) {
    const incoming = (Array.isArray(payload.rules) ? payload.rules : []).map(sanitizeRule).filter(Boolean);
    const domainsOff = sanitizeOrigins(payload.domainsOff);
    const domainsOn = sanitizeOrigins(payload.domainsOn);
    const siteFonts = sanitizeSiteFonts(payload.siteFonts);
    let settings = null;
    if (payload.settings && typeof payload.settings === 'object') {
      const { settings: cur } = await readAll();
      settings = Object.assign({}, cur, sanitizeSettingsPatch({
        enabled: payload.settings.enabled !== false,
        fontEnabled: payload.settings.fontEnabled !== false,
        lastScope: payload.settings.lastScope,
        fontFamily: payload.settings.fontFamily
      }), { schema: 1 });
    }
    const write = {
      [ST.RULES]: incoming,
      [ST.DOMAINS_OFF]: domainsOff,
      [ST.DOMAINS_ON]: domainsOn,
      [ST.SITE_FONTS]: siteFonts
    };
    if (settings) write[ST.SETTINGS] = settings;
    await chrome.storage.local.set(write);
    return { rules: incoming, domainsOff, domainsOn, siteFonts, settings };
  },

  async 'reset-all'() {
    const settings = Object.assign({}, DEFAULT_SETTINGS);
    await chrome.storage.local.set({
      [ST.SETTINGS]: settings,
      [ST.RULES]: [],
      [ST.DOMAINS_OFF]: [],
      [ST.DOMAINS_ON]: [],
      [ST.SITE_FONTS]: {}
    });
    try {
      const area = chrome.storage.session || chrome.storage.local;
      await area.set({ [ST.SESSION]: {} });
    } catch (e) { /* ignore */ }
    return { settings, rules: [], domainsOff: [], domainsOn: [], siteFonts: {} };
  }
};

// ---------- پیام‌ها ----------
chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
  if (!msg || !msg.type) return;

  // فونت: برگرداندن base64
  if (msg.type === 'pfs:get-font') {
    (async () => {
      try {
        const file = String(msg.file || '');
        if (!/^fonts\/[A-Za-z0-9._-]+\.ttf$/.test(file)) throw new Error('مسیر فونت نامعتبر');
        if (fontCache.has(file)) {
          sendResponse({ ok: true, base64: fontCache.get(file), cached: true });
          return;
        }
        const res = await fetch(chrome.runtime.getURL(file));
        if (!res.ok) throw new Error('HTTP ' + res.status);
        const bytes = new Uint8Array(await res.arrayBuffer());
        let bin = '';
        const CHUNK = 0x8000;
        for (let i = 0; i < bytes.length; i += CHUNK) {
          bin += String.fromCharCode.apply(null, bytes.subarray(i, i + CHUNK));
        }
        const b64 = btoa(bin);
        fontCache.set(file, b64);
        sendResponse({ ok: true, base64: b64 });
      } catch (e) {
        sendResponse({ ok: false, error: (e && e.message) || 'خطا در خواندن فونت' });
      }
    })();
    return true;
  }

  if (msg.type === 'pfs:get-state') {
    (async () => {
      try {
        const data = await readAll();
        sendResponse(Object.assign({ ok: true }, data));
      } catch (e) {
        sendResponse({ ok: false, error: (e && e.message) || 'خطا در خواندن تنظیمات' });
      }
    })();
    return true;
  }

  if (msg.type === 'pfs:whoami') {
    sendResponse({ ok: true, tabId: sender.tab && sender.tab.id, frameId: sender.frameId });
    return;
  }

  // اطلاعات تب (popup)
  if (msg.type === 'pfs:tab-info') {
    (async () => {
      try {
        let tab = null;
        if (msg.tabId != null) {
          try { tab = await chrome.tabs.get(msg.tabId); } catch (e) { tab = null; }
        }
        if (!tab) tab = sender.tab || (await chrome.tabs.query({ active: true, currentWindow: true }))[0];
        const data = await readAll();
        let origin = '';
        let pathname = '/';
        let url = '';
        let hostname = '';
        try {
          const u = new URL(tab.url);
          origin = u.origin;
          pathname = normalizePath(u.pathname);
          url = u.href;
          hostname = u.hostname;
        } catch (e) { /* صفحه‌ی داخلی مرورگر */ }
        const session = await getSession();
        const rec = tab && tab.id != null ? session[tab.id] : null;
        sendResponse({
          ok: true,
          tabId: tab && tab.id,
          url,
          origin,
          hostname,
          pathname,
          supported: /^https?:|^file:/.test(url || ''),
          editorActive: !!(rec && rec.editor && rec.href === url),
          state: data
        });
      } catch (e) {
        sendResponse({ ok: false, error: (e && e.message) || 'خطا در خواندن اطلاعات تب' });
      }
    })();
    return true;
  }

  if (msg.type === 'pfs:session-set') {
    (async () => {
      const tabId = msg.tabId;
      if (tabId == null) return sendResponse({ ok: false });
      const session = await getSession();
      if (msg.editor) session[tabId] = { editor: true, href: msg.href || '', at: Date.now() };
      else delete session[tabId];
      await setSession(session);
      sendResponse({ ok: true });
    })();
    return true;
  }

  if (msg.type === 'pfs:session-get-editor') {
    (async () => {
      const session = await getSession();
      const rec = msg.tabId != null ? session[msg.tabId] : null;
      sendResponse({ ok: true, editor: !!(rec && rec.editor && rec.href === msg.href) });
    })();
    return true;
  }

  if (msg.type === 'pfs:mutate') {
    const op = msg.op;
    const fn = OPS[op];
    if (!fn) {
      sendResponse({ ok: false, error: 'عملیات ناشناخته: ' + op });
      return;
    }
    serialize(async () => {
      try {
        const result = await fn(msg.payload || {});
        const state = await readAll();
        sendResponse({ ok: true, result, state });
        broadcast({ source: 'mutation', op }).catch(() => {});
      } catch (e) {
        sendResponse({ ok: false, error: (e && e.message) || 'خطای ذخیره‌سازی' });
      }
    });
    return true;
  }
});

// ---------- session storage ----------
async function getSession() {
  try {
    const area = chrome.storage.session || chrome.storage.local;
    const d = await area.get([ST.SESSION]);
    return d[ST.SESSION] || {};
  } catch (e) {
    return {};
  }
}
async function setSession(obj) {
  try {
    const area = chrome.storage.session || chrome.storage.local;
    await area.set({ [ST.SESSION]: obj });
  } catch (e) { /* ignore */ }
}

// ---------- میان‌بر صفحه‌کلید ----------
chrome.commands.onCommand.addListener(async (command) => {
  if (command !== 'toggle-edit-mode') return;
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  if (!tab || !tab.id) return;
  try {
    await chrome.tabs.sendMessage(tab.id, { type: 'pfs:toggle-editor' });
  } catch (e) { /* صفحه‌ی داخلی مرورگر یا بدون content script */ }
});

// ---------- نصب ----------
chrome.runtime.onInstalled.addListener(async (details) => {
  const data = await chrome.storage.local.get([ST.SETTINGS]);
  if (!data[ST.SETTINGS]) {
    await chrome.storage.local.set({ [ST.SETTINGS]: Object.assign({}, DEFAULT_SETTINGS) });
  }
  if (details.reason === 'install') {
    await chrome.tabs.create({ url: chrome.runtime.getURL('options/options.html#welcome') });
  }
});
