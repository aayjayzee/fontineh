/* دسترسی به state و ارتباط با service worker (تنها نویسنده‌ی storage) */
(function () {
  'use strict';
  const PFS = (globalThis.PFS = globalThis.PFS || {});

  const store = {
    settings: { enabled: true, fontEnabled: true, fontFamily: 'vazirmatn', panelPosition: null, lastScope: 'page' },
    rules: [],
    domainsOff: [],
    domainsOn: [],
    siteFonts: {},
    ctx: { origin: location.origin, pathname: '/', framePrefix: '', href: location.href },
    ready: null,
    listeners: new Set()
  };

  function computeFramePrefix() {
    try {
      if (window.top === window) return '';
      const idx = [];
      let w = window;
      let guard = 0;
      while (w !== w.top && guard++ < 10) {
        const fe = w.frameElement; // در حالت cross-origin خطا می‌دهد
        if (!fe || !fe.parentElement) break;
        idx.unshift(Array.prototype.indexOf.call(fe.parentElement.children, fe) + 1);
        w = w.parent;
      }
      return idx.length ? 'f' + idx.join('-') : '';
    } catch (e) {
      return '';
    }
  }

  function computeCtx() {
    store.ctx = {
      origin: location.origin,
      pathname: PFS.rules ? PFS.rules.normalizePath(location.pathname) : location.pathname,
      framePrefix: computeFramePrefix(),
      href: location.href
    };
    return store.ctx;
  }

  function updateCtx() {
    const c = computeCtx();
    if (typeof PFS.__onCtxChange === 'function') PFS.__onCtxChange(c);
    return c;
  }

  store.updateCtx = updateCtx;

  function applyState(state) {
    if (!state) return;
    if (state.settings) store.settings = Object.assign({}, store.settings, state.settings);
    if (Array.isArray(state.rules)) store.rules = state.rules;
    if (Array.isArray(state.domainsOff)) store.domainsOff = state.domainsOff;
    if (Array.isArray(state.domainsOn)) store.domainsOn = state.domainsOn;
    if (state.siteFonts && typeof state.siteFonts === 'object') store.siteFonts = state.siteFonts;
    for (const fn of store.listeners) {
      try { fn(store); } catch (e) { /* ignore */ }
    }
  }

  function send(msg) {
    return new Promise((resolve, reject) => {
      try {
        chrome.runtime.sendMessage(msg, (res) => {
          if (chrome.runtime.lastError) {
            reject(new Error(chrome.runtime.lastError.message));
            return;
          }
          if (!res) { reject(new Error('پاسخی از افزونه دریافت نشد')); return; }
          if (res.ok === false) { reject(new Error(res.error || 'خطا')); return; }
          resolve(res);
        });
      } catch (e) {
        reject(e);
      }
    });
  }

  const bus = {
    send,
    async mutate(op, payload) {
      const res = await send({ type: 'pfs:mutate', op, payload });
      if (res.state) applyState(res.state);
      return res.result;
    },
    async getState() {
      const res = await send({ type: 'pfs:get-state' });
      applyState({ settings: res.settings, rules: res.rules, domainsOff: res.domainsOff, domainsOn: res.domainsOn, siteFonts: res.siteFonts });
      return store;
    }
  }

  store.init = function () {
    if (store.ready) return store.ready;
    computeCtx();
    store.ready = bus.getState().catch((e) => {
      console.warn('[فونت‌یار] دریافت تنظیمات ناموفق:', e && e.message);
      return store;
    });
    return store.ready;
  };

  store.onChange = function (fn) {
    store.listeners.add(fn);
    return () => store.listeners.delete(fn);
  };

  store.getState = function () {
    return bus.getState();
  };

  store.applyState = applyState;
  store.computeCtx = computeCtx;

  // آیا افزونه برای این صفحه/دامنه فعال است؟ (پیش‌فرض: خاموش؛ فقط سایت‌های انتخاب‌شده)
  store.enabledHere = function () {
    if (store.settings.enabled === false) return false;
    if (store.domainsOff.includes(store.ctx.origin)) return false;
    return store.domainsOn.includes(store.ctx.origin);
  };

  store.fontEnabledHere = function () {
    return store.enabledHere() && store.settings.fontEnabled !== false;
  };

  store.pageRuleCount = function () {
    const ctx = store.ctx;
    return (store.rules || []).filter((r) => r.origin === ctx.origin && r.enabled !== false && (r.scope === 'domain' || PFS.rules.normalizePath(r.pagePath) === ctx.pathname)).length;
  };

  PFS.store = store;
  PFS.bus = bus;
})();
