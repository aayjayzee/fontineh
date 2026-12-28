/* هماهنگ‌کننده‌ی content script:
   - document_start: چسباندن CSS فونت + پچ attachShadow + خواندن state و اعمال قوانین/فونت
   - MutationObserver برای SPA، محتوای دیرلود و Shadow DOM
   - پیام‌ها به popup/options/service worker */
(function () {
  'use strict';
  const PFS = (globalThis.PFS = globalThis.PFS || {});
  const C = PFS.C;
  const R = PFS.rules;
  const store = PFS.store;

  const flags = {
    booted: false,
    rulesActive: false,
    fontActive: false,
    started: false, // observer + spa tracking
    lastHref: location.href
  };

  // ---------- انتخاب فونت مؤثر برای این سایت ----------
  // siteFonts[origin] می‌تواند کلید فونت، خالی (پیش‌فرض سراسری) یا FONT_OFF باشد.
  function effectiveFontKey() {
    const origin = store.ctx.origin;
    const siteFont = store.siteFonts && store.siteFonts[origin];
    if (siteFont === C.FONT_OFF) return 'vazirmatn';
    if (siteFont) return siteFont;
    return (store.settings && store.settings.fontFamily) || 'vazirmatn';
  }

  function isFontMutedHere() {
    return !!(store.siteFonts && store.siteFonts[store.ctx.origin] === C.FONT_OFF);
  }

  // ---------- همگام‌سازی کامل با state ----------
  async function syncAll() {
    await store.init();
    store.computeCtx();
    const enabled = store.enabledHere();
    const fontOn = enabled && store.settings.fontEnabled !== false && !isFontMutedHere();

    // انتخاب فونت (هر سایت می‌تواند فونت جدا داشته باشد)
    try {
      PFS.font.setFamily(effectiveFontKey());
    } catch (e) { /* ignore */ }

    if (!enabled) {
      try { R.clearAll(); } catch (e) { /* ignore */ }
      try { PFS.font.setEnabled(false); } catch (e) { /* ignore */ }
      flags.rulesActive = false;
      flags.fontActive = false;
      PFS.editor.refreshOverlays && PFS.editor.refreshOverlays();
      return;
    }

    // قوانین
    try {
      R.applyAll(store.rules, store.ctx);
      flags.rulesActive = true;
    } catch (e) {
      console.warn('[فونتینه] اعمال قوانین ناموفق:', e && e.message);
    }

    // فونت
    if (fontOn) {
      try {
        const ok = await PFS.font.setEnabled(true);
        flags.fontActive = !!ok || (PFS.font.st && PFS.font.st.wanted);
        scanShadowRoots();
      } catch (e) {
        flags.fontActive = false;
      }
    } else {
      try { PFS.font.setEnabled(false); } catch (e) { /* ignore */ }
      flags.fontActive = false;
    }

    PFS.editor.refreshOverlays && PFS.editor.refreshOverlays();
  }

  // ---------- نگهبان شیت‌ها (اگر سایت adoptedStyleSheets را بازنویسی کند) ----------
  let verifyTimer = 0;
  function scheduleVerify() {
    clearTimeout(verifyTimer);
    verifyTimer = setTimeout(() => {
      try {
        if (flags.rulesActive || flags.fontActive) R.verifyAttached();
        if (flags.fontActive) PFS.font.verifyAttached();
      } catch (e) { /* ignore */ }
    }, 250);
  }

  // ---------- Shadow DOM ----------
  // هوک دنیای MAIN (src/shadow-hook.js) هنگام attachShadow رویداد می‌فرستد.
  // + اسکن DOM برای Shadow DOM اعلامی (declarative) و ریشه‌های جاافتاده.
  function registerShadowRoot(root) {
    if (!root || root.nodeType !== 11) return false;
    const isNew = !PFS.font.st.shadowRoots.has(root);
    PFS.font.attachShadowRoot(root); // ثبت + چسباندن CSS فونت اگر فونت فعال باشد
    if (isNew) noteChange(root);
    return isNew;
  }

  function scanSubtreeForShadows(start, found, limit) {
    if (!start || !start.querySelectorAll) return;
    let all;
    try { all = start.querySelectorAll('*'); } catch (e) { return; }
    if (all.length > limit) all = Array.from(all).slice(0, limit);
    for (const el of all) {
      if (el.shadowRoot) {
        found.push(el.shadowRoot);
        scanSubtreeForShadows(el.shadowRoot, found, Math.max(50, limit - found.length));
        if (found.length >= 500) return;
      }
    }
  }

  function scanShadowRoots() {
    const found = [];
    scanSubtreeForShadows(document, found, 5000);
    let added = 0;
    for (const root of found) {
      if (registerShadowRoot(root)) added++;
    }
    return added;
  }

  function onShadowAttached(e) {
    let root = null;
    try {
      // اول target (قابل‌دسترس در isolated world) سپس detail (در صورت دسترسی)
      const t = e && e.target;
      if (t && t.nodeType === 1 && t.shadowRoot) root = t.shadowRoot;
      if (!root) {
        const host = e && e.detail && e.detail.host;
        if (host && host.shadowRoot) root = host.shadowRoot;
      }
    } catch (err) { root = null; }
    if (root) {
      registerShadowRoot(root);
      return;
    }
    // fallback: اسکن
    scanShadowRoots();
  }
  // رویداد در دنیای MAIN روی document پخش می‌شود؛ listener در دنیای isolated آن را می‌گیرد
  window.addEventListener('__pfs:shadow-attached', onShadowAttached, true);
  document.addEventListener('__pfs:shadow-attached', onShadowAttached, true);

  // ---------- MutationObserver (coalescing با timer — در تب‌های پس‌زمینه rAF اجرا نمی‌شود) ----------
  let observer = null;
  let pendingRefs = new Set();
  let pending = false;

  function noteChange(ref) {
    pendingRefs.add(ref);
    if (pending) return;
    pending = true;
    setTimeout(() => {
      pending = false;
      const refs = pendingRefs;
      pendingRefs = new Set();
      let refreshRules = false;
      try {
        if (refs.has(document)) {
          refreshRules = true;
        }
        for (const r of refs) {
          if (r !== document && r && r.nodeType === 11) {
            PFS.font.attachShadowRoot(r);
            refreshRules = true;
          }
        }
        // اعمال مجدد CSS قوانین روی document/rootهای جدید (محتوا/گره تازه اضافه شده)
        if (refreshRules && flags.rulesActive) R.applyAll(store.rules, store.ctx);
        if (refreshRules && flags.fontActive) PFS.font.applyAllShadowRoots();
      } catch (e) { /* ignore */ }
      PFS.editor.resync && PFS.editor.resync();
      scheduleVerify();
    }, 16);
  }

  function startObserver() {
    if (observer || !document.documentElement) return;
    observer = new MutationObserver((records) => {
      let touched = false;
      for (const rec of records) {
        if (rec.type === 'childList') {
          for (const n of rec.addedNodes) {
            if (n && n.nodeType === 1) {
              touched = true;
              // Shadow DOM اعلامی یا میزبان‌هایی که هوک را از دست داده‌اند
              if (n.shadowRoot) registerShadowRoot(n.shadowRoot);
              else if (n.firstElementChild) {
                const found = [];
                scanSubtreeForShadows(n, found, 300);
                for (const r of found) registerShadowRoot(r);
              }
            }
          }
        } else if (rec.type === 'attributes') {
          touched = true;
        }
      }
      if (touched) noteChange(document);
    });
    observer.observe(document.documentElement, {
      childList: true,
      subtree: true,
      attributes: true,
      attributeFilter: ['class', 'id']
    });
  }

  // ---------- SPA (Navigation API + popstate/hashchange + poll) ----------
  // توجه: پچ pushState در دنیای isolated روی اسکریپت‌های صفحه اثر ندارد، پس به
  // رخداد currententrychange (Navigation API) و پول کوتاه تکیه می‌کنیم.
  function trackSpa() {
    const check = () => {
      if (location.href === flags.lastHref) return;
      flags.lastHref = location.href;
      const oldPath = store.ctx.pathname;
      store.computeCtx();
      PFS.editor.resetForNavigation && PFS.editor.resetForNavigation();
      if (store.ctx.pathname !== oldPath) syncAll();
      else {
        // فقط query/hash عوض شده؛ ctx را تازه کن
        store.computeCtx();
      }
    };
    let hasNavApi = false;
    try {
      if (window.navigation && window.navigation.addEventListener) {
        hasNavApi = true;
        window.navigation.addEventListener('currententrychange', () => setTimeout(check, 0));
      }
    } catch (e) { /* ignore */ }
    window.addEventListener('popstate', check, true);
    window.addEventListener('hashchange', check, true);
    // فقط مرورگرهایی که Navigation API ندارند (مثل Firefox) به پولینگ نیاز دارند
    if (!hasNavApi) setInterval(check, 700);
  }

  // ---------- پیام‌ها ----------
  chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
    if (!msg || !msg.type) return;

    // درخواست‌های دیباگ/تست از world اصلی (پنجره‌ی تست)
    if (msg.type === 'pfs:debug-editor') {
      const S = PFS.editor._state;
      const host = S && S.host;
      const intro = document.getElementById('intro');
      let sim = null;
      try {
        const path = intro ? [intro, document.body, document.documentElement, document] : [];
        sim = {
          hostExists: !!host,
          hostConnected: !!(host && host.isConnected),
          hostInBody: !!(host && document.body.contains(host)),
          hostInDocEl: !!(host && document.documentElement.contains(host)),
          hostContainsIntro: !!(host && intro && host.contains(intro)),
          pathIncludesHost: !!(host && path.includes(host))
        };
      } catch (e) { sim = { err: String(e && e.message) }; }
      sendResponse({
        ok: true,
        active: PFS.editor.isActive(),
        el: S.el ? S.el.localName + (S.el.id ? '#' + S.el.id : '') : null,
        sel: S.sel ? S.sel.selector : null,
        strategy: S.sel ? S.sel.strategy : null,
        unique: S.sel ? S.sel.unique : null,
        draft: S.draft,
        similar: S.similar,
        scope: S.scope,
        historyLen: S.history.length,
        panelHidden: !!(S.ui && S.ui.panel && S.ui.panel.hidden),
        dbg: (PFS.__dbg || []).slice(-12),
        sim
      });
      return;
    }
    if (msg.type === 'pfs:debug-state') {
      (async () => {
        try {
          await store.getState();
          const sh = [];
          for (const r of PFS.font.st.shadowRoots) sh.push({ adopted: r.adoptedStyleSheets.length, fontStyle: !!r.__pfsFontStyle });
          sendResponse({
            ok: true,
            editorActive: PFS.editor.isActive(),
            fontActive: flags.fontActive,
            fontLoaded: PFS.font.isLoaded(),
            fontStActive: PFS.font.st.active,
            shadowRoots: PFS.font.st.shadowRoots.size,
            shadowInfo: sh,
            rulesActive: flags.rulesActive,
            ctx: store.ctx,
            adoptedDoc: document.adoptedStyleSheets.length,
            hasFontSheet: !!(PFS.font.st.docSheet && document.adoptedStyleSheets.includes(PFS.font.st.docSheet)),
            shadowSheetFailed: PFS.font.st.shadowSheetFailed
          });
        } catch (e) {
          sendResponse({ ok: false, error: String((e && e.message) || e) });
        }
      })();
      return true;
    }

    if (msg.type === 'pfs:toggle-editor' || msg.type === 'pfs:show-editor') {
      (async () => {
        try {
          await store.init();
          if (!store.enabledHere()) {
            await PFS.bus.mutate('set-domain-enabled', { origin: store.ctx.origin, on: true });
            await store.getState();
          }
          if (msg.type === 'pfs:toggle-editor') PFS.editor.toggle();
          else if (!PFS.editor.isActive()) PFS.editor.start();
          sendResponse({ ok: true, active: PFS.editor.isActive() });
        } catch (e) {
          sendResponse({ ok: false, error: (e && e.message) || 'خطا' });
        }
      })();
      return true;
    }
    if (msg.type === 'pfs:stop-editor') {
      if (PFS.editor.isActive()) PFS.editor.stop();
      sendResponse({ ok: true, active: false });
      return;
    }
    if (msg.type === 'pfs:start-test') {
      (async () => {
        try {
          await store.init();
          if (!PFS.editor.isActive()) PFS.editor.start();
          sendResponse({ ok: true, active: PFS.editor.isActive() });
        } catch (e) {
          sendResponse({ ok: false, error: String((e && e.message) || e) });
        }
      })();
      return true;
    }
    if (msg.type === 'pfs:state-changed') {
      (async () => {
        try {
          await store.getState();
          await syncAll();
        } catch (e) { /* ignore */ }
      })();
      sendResponse({ ok: true });
      return;
    }
    if (msg.type === 'pfs:get-state') {
      (async () => {
        try {
          await store.getState();
          sendResponse({
            ok: true,
            settings: store.settings,
            rules: store.rules,
            domainsOff: store.domainsOff,
            ctx: store.ctx,
            pageRuleCount: store.pageRuleCount(),
            editorActive: PFS.editor.isActive(),
            fontLoaded: PFS.font.isLoaded()
          });
        } catch (e) {
          sendResponse({ ok: false, error: (e && e.message) || 'خطا' });
        }
      })();
      return true;
    }
    if (msg.type === 'pfs:get-rules-for-page') {
      (async () => {
        try {
          await store.getState();
          const ctx = store.ctx;
          const list = (store.rules || []).filter((r) => r.origin === ctx.origin && (r.frame || '') === (ctx.framePrefix || ''));
          sendResponse({ ok: true, rules: list, ctx, domainsOff: store.domainsOff, settings: store.settings });
        } catch (e) {
          sendResponse({ ok: false, error: (e && e.message) || 'خطا' });
        }
      })();
      return true;
    }
  });

  chrome.storage.onChanged.addListener((changes, area) => {
    if (area !== 'local') return;
    if (changes[C.STORAGE.RULES] || changes[C.STORAGE.SETTINGS] || changes[C.STORAGE.DOMAINS_OFF] || changes[C.STORAGE.DOMAINS_ON] || changes[C.STORAGE.SITE_FONTS]) {
      (async () => {
        try {
          await store.getState();
          await syncAll();
        } catch (e) { /* ignore */ }
      })();
    }
  });

  // ---------- راه‌اندازی ----------
  async function boot() {
    if (flags.booted) return;
    flags.booted = true;

    // 1) فونت: چسباندن CSS قبل از اجرای اسکریپت‌های صفحه
    store.computeCtx();
    try {
      PFS.font.attachDocument();
    } catch (e) { /* ignore */ }

    // 2) اگر تب در حالت ویرایش بود، برگردان (مستقل از خواندن state)
    restoreEditorSession();

    // 3) خواندن state و اعمال فونت + قوانین ذخیره‌شده
    await store.init();
    PFS.__sync = syncAll;
    const enabled = store.enabledHere();
    const fontOn = enabled && store.settings.fontEnabled !== false && !isFontMutedHere();
    try {
      PFS.font.setFamily(effectiveFontKey());
    } catch (e) { /* ignore */ }

    if (fontOn) {
      try {
        const ok = await PFS.font.setEnabled(true);
        flags.fontActive = !!ok || (PFS.font.st && PFS.font.st.wanted);
      } catch (e) {
        flags.fontActive = false;
      }
      // حتی اگر loadFonts با خطا روبه‌رو شد، CSS چسبانده شده و باید shadowها را اسکن کنیم
      scanShadowRoots();
    } else {
      try { PFS.font.setEnabled(false); } catch (e) { /* ignore */ }
    }

    if (!enabled) {
      try { R.clearAll(); } catch (e) { /* ignore */ }
    } else {
      try {
        R.applyAll(store.rules, store.ctx);
        flags.rulesActive = true;
      } catch (e) {
        console.warn('[فونتینه] اعمال اولیه‌ی قوانین ناموفق:', e && e.message);
      }
    }

    const start = () => {
      if (flags.started) return;
      flags.started = true;
      startObserver();
      scanShadowRoots();
      trackSpa();
      // یک اعمال مجدد روی DOM کامل
      if (store.enabledHere()) {
        try {
          R.applyAll(store.rules, store.ctx);
          flags.rulesActive = true;
        } catch (e) { /* ignore */ }
      }
    };
    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', start, { once: true });
    } else {
      start();
    }
  }

  // پیام امن به service worker (بدون پرتاب خطا وقتی receiver نیست)
  function sendMessageSafe(msg) {
    return new Promise((resolve) => {
      try {
        chrome.runtime.sendMessage(msg, (res) => {
          if (chrome.runtime.lastError) resolve(null);
          else resolve(res || null);
        });
      } catch (e) {
        resolve(null);
      }
    });
  }

  async function restoreEditorSession() {
    try {
      const me = await sendMessageSafe({ type: 'pfs:whoami' });
      if (!me || me.tabId == null) return;
      const r2 = await sendMessageSafe({ type: 'pfs:session-get-editor', tabId: me.tabId, href: location.href });
      if (!r2 || !r2.editor) return;
      await store.init();
      if (store.enabledHere() && !PFS.editor.isActive()) PFS.editor.start();
    } catch (e) { /* ignore */ }
  }

  boot().catch((e) => console.warn('[فونتینه] راه‌اندازی ناموفق:', e && e.message));
})();

