/* بارگذاری فونت وزیرمتن به‌صورت ArrayBuffer → FontFace API (مقاوم در برابر CSP سخت‌گیرانه)
   و اعمال با CSS ساخته‌شده در حافظه. آیکون‌فونت‌ها، بلوک‌های کد و ادیتورها مستثنی می‌شوند. */
(function () {
  'use strict';
  const PFS = (globalThis.PFS = globalThis.PFS || {});
  const C = PFS.C;

  const NOFONT = C.NOFONT_ATTR; // data-pfs-nofont

  function getFamily(key) {
    return C.FONT_CATALOG[key] || C.FONT_CATALOG.vazirmatn;
  }

  const st = {
    loaded: false,      // بایت‌های فونت ثبت شده‌اند
    loading: null,
    docSheet: null,
    docStyleEl: null,
    shadowSheet: null,
    shadowSheetFailed: false,
    mode: 'adopted',
    active: false,      // CSS فونت روی document چسبیده
    wanted: false,      // طبق تنظیمات، فونت باید فعال باشد
    familyKey: 'vazirmatn',
    docCss: '',
    shadowCss: '',
    shadowRoots: new Set() // همه‌ی shadow rootهای دیده‌شده (CSS فقط وقتی wanted)
  };

  function notList(parts) {
    return parts.map((p) => ':not(' + p + ')').join('');
  }

  /**
   * ساخت CSS فونت.
   * @param {boolean} forShadow اگر true باشد از `*` استفاده می‌شود (محدود به همان shadow root)
   */
  function buildCss(forShadow, familyKey) {
    const fam = getFamily(familyKey || st.familyKey);
    const stack = fam.stack;
    const notNoFont = ':not([' + NOFONT + ']):not([' + NOFONT + '] *)';
    const noDesc = notList(C.SKIP_DESCENDANTS);
    const noSelf = notList(C.SKIP_SELF);

    if (forShadow) {
      return '*:not([' + NOFONT + ']):not([' + NOFONT + '] *)' + noDesc + noSelf +
        ' { font-family: ' + stack + ' !important; }\n';
    }

    // سند: هر عنصر که خودش در لیست مستثنی‌ها نباشد و هیچ‌یک از اجدادش هم نباشد
    const allSkip = C.SKIP_DESCENDANTS.concat(C.SKIP_SELF);
    const notAll = notList(allSkip);
    const notAncestors = allSkip.map((p) => ':not(' + p + ' *)').join('');
    const sel = '*' + notNoFont + notAll + notAncestors;
    return (
      ':root { font-family: ' + stack + ' !important; }\n' +
      sel + ' { font-family: ' + stack + ' !important; }\n' +
      '::placeholder { font-family: ' + stack + '; }\n'
    );
  }

  function selectorSupported(sel) {
    try {
      return typeof CSS !== 'undefined' && CSS.supports && CSS.supports('selector(' + sel + ')');
    } catch (e) {
      return false;
    }
  }

  // ---------- گرفتن فونت از SW (خارج از CSP صفحه) ----------
  function requestFont(file) {
    return new Promise((resolve, reject) => {
      try {
        chrome.runtime.sendMessage({ type: 'pfs:get-font', file }, (res) => {
          if (chrome.runtime.lastError) {
            reject(new Error(chrome.runtime.lastError.message));
            return;
          }
          if (!res || !res.ok) {
            reject(new Error((res && res.error) || 'font fetch failed'));
            return;
          }
          resolve(res.base64);
        });
      } catch (e) {
        reject(e);
      }
    });
  }

  function base64ToBytes(b64) {
    const bin = atob(b64);
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    return bytes;
  }

  // ---------- ثبت FontFace ----------
  // فقط فونت‌های لازم بارگذاری می‌شوند: همیشه وزیرمتن (فونت پیش‌فرض + رابط ویرایشگر)
  // و فونت فعلی سایت (مثلاً دستخط) فقط وقتی انتخاب شده باشد.
  const loadedFaces = new Set();
  let loadChain = Promise.resolve();

  function familyReady(key) {
    const fam = getFamily(key);
    return fam.faces.some((f) => loadedFaces.has(fam.key + '|' + f.file));
  }

  function facesNeeded() {
    const out = [];
    for (const fam of Object.values(C.FONT_CATALOG)) {
      if (fam.key !== 'vazirmatn' && fam.key !== st.familyKey) continue;
      for (const f of fam.faces) {
        const id = fam.key + '|' + f.file;
        if (!loadedFaces.has(id)) out.push({ id, fam, f });
      }
    }
    return out;
  }

  async function doLoadFaces() {
    for (const { id, fam, f } of facesNeeded()) {
      let bytes = null;
      try {
        bytes = base64ToBytes(await requestFont(f.file));
      } catch (e1) {
        try {
          const r = await fetch(chrome.runtime.getURL(f.file));
          if (r.ok) bytes = new Uint8Array(await r.arrayBuffer());
        } catch (e2) {
          bytes = null;
        }
      }
      if (!bytes) continue;
      try {
        // هر دو وزن زیر یک خانواده: Medium برای 100–500، Bold برای 600–900 (بدون bold مصنوعی)
        const face = new FontFace(fam.family, bytes, { weight: f.weight, style: 'normal', display: 'swap' });
        await face.load();
        document.fonts.add(face);
        loadedFaces.add(id);
      } catch (e3) {
        console.warn('[فونتینه] ثبت FontFace ناموفق بود.', e3 && e3.message);
      }
    }
    st.loaded = loadedFaces.size > 0 && familyReady(st.familyKey);
    return st.loaded;
  }

  function loadFaces() {
    // درخواست‌ها پشت سر هم اجرا می‌شوند تا تغییر فونت وسط بارگذاری، فونت تازه را از دست ندهد
    loadChain = loadChain.then(doLoadFaces, doLoadFaces);
    return loadChain;
  }

  // ---------- پشتیبانی ----------
  function canAdoptDocument() {
    try {
      return 'adoptedStyleSheets' in Document.prototype && typeof CSSStyleSheet !== 'undefined' && 'replaceSync' in CSSStyleSheet.prototype;
    } catch (e) {
      return false;
    }
  }
  function canAdoptShadow() {
    try {
      return 'adoptedStyleSheets' in ShadowRoot.prototype && typeof CSSStyleSheet !== 'undefined' && 'replaceSync' in CSSStyleSheet.prototype;
    } catch (e) {
      return false;
    }
  }

  st.mode = canAdoptDocument() ? 'adopted' : 'style';
  st.docCss = buildCss(false, st.familyKey);
  st.shadowCss = buildCss(true, st.familyKey);

  // اگر :not با انتخابگر پیچیده پشتیبانی نشد، به ساده‌ترین حالت امن برگرد
  if (!selectorSupported('*:not(code):not(code *)')) {
    const stack = getFamily(st.familyKey).stack;
    st.docCss = ':root { font-family: ' + stack + ' !important; }\n';
    st.shadowCss = '* { font-family: ' + stack + ' !important; }\n';
  }

  function rebuildCss() {
    st.docCss = buildCss(false, st.familyKey);
    st.shadowCss = buildCss(true, st.familyKey);
    if (!selectorSupported('*:not(code):not(code *)')) {
      const stack = getFamily(st.familyKey).stack;
      st.docCss = ':root { font-family: ' + stack + ' !important; }\n';
      st.shadowCss = '* { font-family: ' + stack + ' !important; }\n';
    }
  }

  function refreshAppliedCss() {
    if (st.docSheet) {
      try { st.docSheet.replaceSync(st.docCss); } catch (e) { /* ignore */ }
    }
    if (st.docStyleEl) {
      try { st.docStyleEl.textContent = st.docCss; } catch (e) { /* ignore */ }
    }
    if (st.shadowSheet) {
      try { st.shadowSheet.replaceSync(st.shadowCss); } catch (e) { /* ignore */ }
    }
    // shadow style elements
    for (const root of Array.from(st.shadowRoots)) {
      if (root.__pfsFontStyle) {
        try { root.__pfsFontStyle.textContent = st.shadowCss; } catch (e) { /* ignore */ }
      }
    }
  }

  function setFamily(key) {
    const next = getFamily(key).key;
    if (st.familyKey === next) return;
    st.familyKey = next;
    rebuildCss();
    refreshAppliedCss();
    if (st.wanted) loadFaces().catch(() => {});
  }

  // ---------- اعمال روی document ----------
  function attachDocument() {
    st.active = true;
    if (st.mode === 'adopted') {
      if (!st.docSheet) {
        try {
          st.docSheet = new CSSStyleSheet();
          st.docSheet.replaceSync(st.docCss);
        } catch (e) {
          st.docSheet = null;
        }
      }
      if (st.docSheet) {
        try {
          if (!document.adoptedStyleSheets.includes(st.docSheet)) {
            document.adoptedStyleSheets = [...document.adoptedStyleSheets, st.docSheet];
          }
          return;
        } catch (e) { /* fallback */ }
      }
    }
    installStyleEl();
  }

  function installStyleEl() {
    if (st.docStyleEl && st.docStyleEl.isConnected) return;
    const install = () => {
      if (!st.active || !document.documentElement) return;
      const el = document.createElement('style');
      el.id = C.PREFIX + 'font-style';
      el.setAttribute('data-pfs-ui', '1');
      el.textContent = st.docCss;
      document.documentElement.appendChild(el);
      st.docStyleEl = el;
    };
    if (document.documentElement) install();
    else document.addEventListener('DOMContentLoaded', install, { once: true });
  }

  function detachDocument() {
    st.active = false;
    if (st.docSheet) {
      try {
        const cur = document.adoptedStyleSheets;
        if (cur.includes(st.docSheet)) document.adoptedStyleSheets = cur.filter((s) => s !== st.docSheet);
      } catch (e) { /* ignore */ }
    }
    if (st.docStyleEl) {
      try { st.docStyleEl.remove(); } catch (e) { /* ignore */ }
      st.docStyleEl = null;
    }
  }

  // ---------- shadow rootها ----------
  /** ثبت/شناسایی یک shadow root (همیشه). CSS فقط وقتی فونت فعال است چسبیده می‌شود. */
  function attachShadowRoot(root) {
    if (!root || root.nodeType !== 11) return;
    st.shadowRoots.add(root);
    if (st.wanted) applyCssToRoot(root);
  }

  function applyCssToRoot(root) {
    if (root.__pfsFontOn) return;
    if (canAdoptShadow()) {
      if (!st.shadowSheet && !st.shadowSheetFailed) {
        try {
          st.shadowSheet = new CSSStyleSheet();
          st.shadowSheet.replaceSync(st.shadowCss);
        } catch (e) {
          st.shadowSheetFailed = true;
          st.shadowSheet = null;
        }
      }
      if (st.shadowSheet) {
        try {
          if (!root.adoptedStyleSheets.includes(st.shadowSheet)) {
            root.adoptedStyleSheets = [...root.adoptedStyleSheets, st.shadowSheet];
          }
          root.__pfsFontOn = true;
          return;
        } catch (e) { /* fallthrough */ }
      }
    }
    try {
      if (root.__pfsFontStyle && root.__pfsFontStyle.isConnected) {
        root.__pfsFontOn = true;
        return;
      }
      const el = document.createElement('style');
      el.setAttribute('data-pfs-ui', '1');
      el.textContent = st.shadowCss;
      root.appendChild(el);
      root.__pfsFontStyle = el;
      root.__pfsFontOn = true;
    } catch (e) { /* ignore */ }
  }

  function removeCssFromRoot(root) {
    root.__pfsFontOn = false;
    if (st.shadowSheet) {
      try {
        const cur = root.adoptedStyleSheets;
        if (cur && cur.includes(st.shadowSheet)) root.adoptedStyleSheets = cur.filter((s) => s !== st.shadowSheet);
      } catch (e) { /* ignore */ }
    }
    if (root.__pfsFontStyle) {
      try { root.__pfsFontStyle.remove(); } catch (e) { /* ignore */ }
      root.__pfsFontStyle = null;
    }
  }

  function applyAllShadowRoots() {
    for (const root of Array.from(st.shadowRoots)) {
      if (st.wanted) applyCssToRoot(root);
      else removeCssFromRoot(root);
    }
  }

  function removeAllShadowRoots() {
    for (const root of Array.from(st.shadowRoots)) removeCssFromRoot(root);
  }

  // ---------- روشن/خاموش ----------
  async function setEnabled(enabled) {
    st.wanted = !!enabled;
    if (!enabled) {
      detachDocument();
      removeAllShadowRoots();
      return false;
    }
    attachDocument();
    applyAllShadowRoots();
    const ok = await loadFaces();
    return ok && st.active;
  }

  function verifyAttached() {
    if (!st.active) return;
    if (st.docSheet) {
      try {
        if (!document.adoptedStyleSheets.includes(st.docSheet)) {
          document.adoptedStyleSheets = [...document.adoptedStyleSheets, st.docSheet];
        }
      } catch (e) { /* ignore */ }
    }
    if (st.shadowSheet) {
      for (const root of st.shadowRoots) {
        if (!root.__pfsFontOn) continue;
        try {
          if (root.adoptedStyleSheets && !root.adoptedStyleSheets.includes(st.shadowSheet)) {
            root.adoptedStyleSheets = [...root.adoptedStyleSheets, st.shadowSheet];
          }
        } catch (e) { /* ignore */ }
      }
    }
  }

  PFS.font = {
    get FONT_STACK() { return getFamily(st.familyKey).stack; },
    NOFONT_ATTR: NOFONT,
    st,
    loadFaces,
    setEnabled,
    setFamily,
    getFamily,
    attachDocument,
    detachDocument,
    attachShadowRoot,
    applyAllShadowRoots,
    removeAllShadowRoots,
    verifyAttached,
    isLoaded() {
      return st.loaded;
    },
    isActive() {
      return st.active && st.loaded;
    },
    docCss() {
      return st.docCss;
    }
  };
})();

