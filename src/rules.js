/* ساخت CSS از قوانین، اعمال روی سند (adoptedStyleSheets / style element)
   + پشتیبانی از قوانینی که داخل Shadow DOM باز صفحه قرار دارند */
(function () {
  'use strict';
  const PFS = (globalThis.PFS = globalThis.PFS || {});
  const C = PFS.C;
  const NOFONT_ATTR = 'data-pfs-nofont';

  // ---------- کمکی‌ها ----------
  function normalizePath(p) {
    if (!p) return '/';
    p = String(p).split('#')[0].split('?')[0];
    if (!p.startsWith('/')) p = '/' + p;
    if (p.length > 1 && p.endsWith('/')) p = p.slice(0, -1);
    return p || '/';
  }

  function ctxForLocation(loc, framePrefix) {
    return {
      origin: loc.origin,
      pathname: normalizePath(loc.pathname),
      framePrefix: framePrefix || ''
    };
  }

  function ruleApplies(rule, ctx) {
    if (!rule || rule.enabled === false) return false;
    if ((rule.frame || '') !== (ctx.framePrefix || '')) return false;
    if (rule.origin && rule.origin !== ctx.origin) return false;
    if (rule.scope === 'domain') return true;
    return normalizePath(rule.pagePath) === ctx.pathname;
  }

  function applicableRules(rules, ctx) {
    return (rules || [])
      .filter((r) => ruleApplies(r, ctx))
      .sort((a, b) => (a.order || 0) - (b.order || 0));
  }

  // ---------- ساخت CSS یک target ----------
  function notList(parts) {
    return parts.map((p) => ':not(' + p + ')').join('');
  }
  // سایز فونت نباید کدها/ادیتورها/آیکون‌ها را تغییر دهد
  const FS_EXCLUDE = notList([
    'code', 'pre', 'kbd', 'samp', 'var', 'tt', 'svg', 'math', 'script', 'style', 'textarea',
    '[contenteditable="true"]', '.monaco-editor', '.CodeMirror', '.cm-editor', '.ace_editor',
    '.prism-code', '.hljs',
    '[class*="icon"]', '[class*="Icon"]', '[class*="fa-"]', '[class*="material-icons"]',
    '[class*="material-symbols"]', '[class*="octicon"]', '[class*="codicon"]',
    '[class*="glyphicon"]', '[class*="iconfont"]', '[class*="IconFont"]',
    '.fa', '.fas', '.far', '.fab', '.fal', '.fad', '[data-icon]', '[aria-hidden="true"]'
  ]);
  const CODE_TAGS = ['code', 'pre', 'kbd', 'samp', 'var', 'tt'];

  function pxSize(v) {
    const n = Number(v);
    if (!isFinite(n) || n <= 0) return null;
    return Math.round(Math.min(400, Math.max(2, n)) * 100) / 100;
  }

  function safeSelectors(target) {
    const out = [];
    if (target.selector) out.push(target.selector);
    if (target.similar && target.classSignature && target.classSignature !== target.selector) out.push(target.classSignature);
    return Array.from(new Set(out));
  }

  function targetCss(target) {
    const p = target.props || {};
    const uniq = safeSelectors(target);
    if (!uniq.length) return '';
    const sel = uniq.join(',\n');
    let css = '';

    if (p.hidden) css += sel + ' { display: none !important; }\n';

    const fs = pxSize(p.fontSize);
    if (fs != null) {
      const parts = uniq.slice();
      for (const s of uniq) parts.push(s + ' *' + FS_EXCLUDE);
      css += parts.join(',\n') + ' { font-size: ' + fs + 'px !important; }\n';
    }

    if (p.lineHeight != null && p.lineHeight !== '') {
      const lh = Number(p.lineHeight);
      if (isFinite(lh) && lh > 0) {
        const val = Math.round(Math.min(6, Math.max(0.5, lh)) * 100) / 100;
        css += sel + ' { line-height: ' + val + ' !important; }\n';
      }
    }

    const dir = p.direction === 'rtl' || p.direction === 'ltr' ? p.direction : null;
    const align = ['right', 'left', 'center', 'justify', 'start'].includes(p.textAlign) ? p.textAlign : null;

    if (dir) css += sel + ' { direction: ' + dir + ' !important; }\n';
    if (align) css += sel + ' { text-align: ' + align + ' !important; }\n';
    else if (dir === 'rtl') css += sel + ' { text-align: right !important; }\n';
    else if (dir === 'ltr') css += sel + ' { text-align: left !important; }\n';

    if (dir === 'rtl' || dir === 'ltr') {
      // کدها همیشه LTR و ایزوله بمانند
      const codeParts = [];
      for (const s of uniq) for (const t of CODE_TAGS) codeParts.push(s + ' ' + t);
      css += codeParts.join(',\n') + ' { direction: ltr !important; unicode-bidi: isolate !important; text-align: left !important; }\n';
    }

    if (dir === 'rtl') {
      const listParts = [];
      for (const s of uniq) {
        for (const l of ['ul', 'ol', 'menu']) listParts.push(s + ' ' + l, s + ':is(' + l + ')');
      }
      css += Array.from(new Set(listParts)).join(',\n') +
        ' { direction: rtl !important; padding-left: 0 !important; padding-right: 1.6em !important; margin-left: 0 !important; }\n';
      const liParts = [];
      for (const s of uniq) liParts.push(s + ' li', s + ':is(li)');
      css += Array.from(new Set(liParts)).join(',\n') + ' { direction: rtl !important; text-align: ' + (align || 'right') + ' !important; }\n';

      const tableParts = [];
      for (const s of uniq) {
        tableParts.push(s + ' table', s + ':is(table)', s + ' th', s + ' td', s + ':is(th, td)', s + ' caption');
      }
      const cellAlign = align || 'right';
      css += Array.from(new Set(tableParts)).join(',\n') + ' { direction: rtl !important; text-align: ' + cellAlign + ' !important; }\n';
    }

    return css;
  }

  // ---------- گروه‌بندی بر اساس shadow chain ----------
  function chainKey(chain) {
    return (chain || []).join('\u0001');
  }

  function resolveChain(chain) {
    if (!chain || !chain.length) return document;
    let root = document;
    for (const sel of chain) {
      let host = null;
      try { host = root.querySelector(sel); } catch (e) { return null; }
      if (!host || !host.shadowRoot) return null;
      root = host.shadowRoot;
    }
    return root;
  }

  /**
   * @returns {{docCss:string, docNoFont:Array, shadowGroups:Map, count:number}}
   */
  function buildGroups(rules, ctx) {
    const list = applicableRules(rules, ctx);
    const shadowGroups = new Map();
    let docCss = '';
    const docNoFont = [];
    let count = list.length;

    for (const rule of list) {
      for (const t of rule.targets || []) {
        if (!t || t.enabled === false) continue;
        const css = targetCss(t);
        if (!css) continue;
        const chain = Array.isArray(t.rootChain) ? t.rootChain : [];
        if (!chain.length) {
          docCss += css;
          if (t.props && t.props.noFont) docNoFont.push(t);
        } else {
          const key = chainKey(chain);
          let g = shadowGroups.get(key);
          if (!g) {
            g = { chain, css: '', noFont: [] };
            shadowGroups.set(key, g);
          }
          g.css += css;
          if (t.props && t.props.noFont) g.noFont.push(t);
        }
      }
    }
    return { docCss, docNoFont, shadowGroups, count };
  }

  // ---------- اعمال روی document ----------
  const st = { sheet: null, styleEl: null, mode: null, active: false, css: '' };
  const shadowApplied = new Map(); // root -> { css }
  const marked = new Set();

  function initMode() {
    if (st.mode) return;
    let ok = false;
    try {
      ok = 'adoptedStyleSheets' in Document.prototype && typeof CSSStyleSheet !== 'undefined' && 'replaceSync' in CSSStyleSheet.prototype;
    } catch (e) { ok = false; }
    st.mode = ok ? 'adopted' : 'style';
  }

  function installStyleEl(css) {
    if (!document.documentElement) {
      document.addEventListener('DOMContentLoaded', () => st.active && installStyleEl(st.css), { once: true });
      return;
    }
    if (!st.styleEl) {
      st.styleEl = document.createElement('style');
      st.styleEl.id = C.PREFIX + 'rules-style';
      st.styleEl.setAttribute('data-pfs-ui', '1');
      document.documentElement.appendChild(st.styleEl);
    }
    st.styleEl.textContent = css;
  }

  function setDocumentCss(css) {
    initMode();
    st.css = css || '';
    if (!css) { removeDocumentSheet(); return; }
    st.active = true;
    if (st.mode === 'adopted') {
      try {
        if (!st.sheet) st.sheet = new CSSStyleSheet();
        st.sheet.replaceSync(css);
        if (!document.adoptedStyleSheets.includes(st.sheet)) {
          document.adoptedStyleSheets = [...document.adoptedStyleSheets, st.sheet];
        }
        if (st.styleEl) { st.styleEl.remove(); st.styleEl = null; }
        return;
      } catch (e) { /* fallback */ }
    }
    installStyleEl(css);
  }

  function removeDocumentSheet() {
    st.active = false;
    if (st.sheet) {
      try {
        const cur = document.adoptedStyleSheets;
        if (cur.includes(st.sheet)) document.adoptedStyleSheets = cur.filter((s) => s !== st.sheet);
      } catch (e) { /* ignore */ }
    }
    if (st.styleEl) { try { st.styleEl.remove(); } catch (e) { /* ignore */ } st.styleEl = null; }
  }

  // ---------- اعمال روی shadow rootها ----------
  function applyShadowRootCss(root, css) {
    if (!root) return;
    if (!css) { removeShadowRootCss(root); return; }
    const rec = shadowApplied.get(root) || {};
    rec.css = css;
    shadowApplied.set(root, rec);
    let ok = false;
    try {
      if ('adoptedStyleSheets' in ShadowRoot.prototype) {
        if (!rec.sheet) rec.sheet = new CSSStyleSheet();
        rec.sheet.replaceSync(css);
        if (!root.adoptedStyleSheets.includes(rec.sheet)) root.adoptedStyleSheets = [...root.adoptedStyleSheets, rec.sheet];
        ok = true;
      }
    } catch (e) { ok = false; }
    if (!ok) {
      let el = root.__pfsRuleStyle;
      if (!el || !el.isConnected) {
        el = document.createElement('style');
        el.setAttribute('data-pfs-ui', '1');
        root.appendChild(el);
        root.__pfsRuleStyle = el;
      }
      el.textContent = css;
    }
  }

  function removeShadowRootCss(root) {
    const rec = shadowApplied.get(root);
    if (!rec) return;
    if (rec.sheet) {
      try {
        const cur = root.adoptedStyleSheets;
        if (cur && cur.includes(rec.sheet)) root.adoptedStyleSheets = cur.filter((s) => s !== rec.sheet);
      } catch (e) { /* ignore */ }
    }
    if (root.__pfsRuleStyle) {
      try { root.__pfsRuleStyle.remove(); } catch (e) { /* ignore */ }
      root.__pfsRuleStyle = null;
    }
    shadowApplied.delete(root);
  }

  // ---------- علامت noFont ----------
  function resolveTargetsIn(target, root) {
    const out = [];
    try {
      if (target.selector) for (const n of root.querySelectorAll(target.selector)) out.push(n);
      if (target.similar && target.classSignature && target.classSignature !== target.selector) {
        for (const n of root.querySelectorAll(target.classSignature)) if (!out.includes(n)) out.push(n);
      }
    } catch (e) { /* ignore */ }
    return out;
  }

  /** entries: [{root, targets}] */
  function setNoFontMarks(entries) {
    const desired = new Set();
    for (const e of entries) {
      if (!e || !e.root) continue;
      for (const t of e.targets || []) for (const el of resolveTargetsIn(t, e.root)) desired.add(el);
    }
    for (const el of Array.from(marked)) {
      if (!desired.has(el)) {
        marked.delete(el);
        try { if (el.hasAttribute(NOFONT_ATTR)) el.removeAttribute(NOFONT_ATTR); } catch (e) { /* ignore */ }
      }
    }
    for (const el of desired) {
      if (!marked.has(el)) {
        marked.add(el);
        try { el.setAttribute(NOFONT_ATTR, '1'); } catch (e) { /* ignore */ }
      }
    }
  }

  function clearAllMarks() {
    for (const el of Array.from(marked)) {
      try { if (el.hasAttribute(NOFONT_ATTR)) el.removeAttribute(NOFONT_ATTR); } catch (e) { /* ignore */ }
    }
    marked.clear();
  }

  // ---------- اعمال کلی ----------
  /**
   * @param rules همه‌ی قوانین
   * @param ctx زمینه‌ی صفحه
   * @returns {{docCss:string, shadowGroups:Map, count:number, noFontEntries:Array}}
   */
  function applyAll(rules, ctx) {
    const built = buildGroups(rules, ctx);
    setDocumentCss(built.docCss);

    const entries = [];
    if (built.docNoFont.length) entries.push({ root: document, targets: built.docNoFont });

    // shadow groupها
    const seenRoots = new Set();
    for (const [key, g] of built.shadowGroups) {
      const root = resolveChain(g.chain);
      if (!root || root === document) continue;
      seenRoots.add(root);
      applyShadowRootCss(root, g.css);
      if (g.noFont.length) entries.push({ root, targets: g.noFont });
    }
    // پاک‌سازی rootهایی که دیگر قانونی ندارند
    for (const root of Array.from(shadowApplied.keys())) {
      if (!seenRoots.has(root)) removeShadowRootCss(root);
    }

    setNoFontMarks(entries);
    return { ...built, noFontEntries: entries, resolvedShadowRoots: Array.from(seenRoots) };
  }

  function clearAll() {
    removeDocumentSheet();
    for (const root of Array.from(shadowApplied.keys())) removeShadowRootCss(root);
    clearAllMarks();
    st.css = '';
    st.active = false;
    try {
      if (st.sheet) {
        const cur = Array.from(document.adoptedStyleSheets || []);
        if (cur.includes(st.sheet)) document.adoptedStyleSheets = cur.filter((s) => s !== st.sheet);
      }
    } catch (e) { /* ignore */ }
    try {
      const el = document.getElementById(C.PREFIX + 'rule-style');
      if (el) el.remove();
    } catch (e) { /* ignore */ }
  }

  function verifyAttached() {
    if (st.active && st.mode === 'adopted' && st.sheet) {
      try {
        if (!document.adoptedStyleSheets.includes(st.sheet)) document.adoptedStyleSheets = [...document.adoptedStyleSheets, st.sheet];
      } catch (e) { /* ignore */ }
    }
    for (const [root, rec] of shadowApplied) {
      if (rec.sheet) {
        try {
          if (root.adoptedStyleSheets && !root.adoptedStyleSheets.includes(rec.sheet)) {
            root.adoptedStyleSheets = [...root.adoptedStyleSheets, rec.sheet];
          }
        } catch (e) { /* ignore */ }
      }
    }
  }

  PFS.rules = {
    NOFONT_ATTR,
    normalizePath,
    ctxForLocation,
    ruleApplies,
    applicableRules,
    targetCss,
    buildGroups,
    resolveChain,
    chainKey,
    applyAll,
    setDocumentCss,
    removeDocumentSheet,
    applyShadowRootCss,
    removeShadowRootCss,
    resolveTargetsIn,
    setNoFontMarks,
    clearAll,
    clearAllMarks,
    verifyAttached,
    shadowRootCount() { return shadowApplied.size; },
    _state: st
  };
})();
