/* انتخابگر پایدار: id ثابت ← data-ها و aria-ها ← کلاس معنادار ← مسیر ساختاری با nth-of-type */
(function () {
  'use strict';
  const PFS = (globalThis.PFS = globalThis.PFS || {});

  const esc = (s) =>
    typeof CSS !== 'undefined' && CSS.escape
      ? CSS.escape(s)
      : String(s).replace(/[^A-Za-z0-9_\u00A0-\uFFFF-]/g, (c) => '\\' + c);

  // ---------- تشخیص توکن‌های تولیدشده/تصادفی ----------
  const GEN_TOKEN_PATTERNS = [
    /^(ember|ext-gen|ext-comp|yui[-_]|gwt-|isc_|dijit|dojo_|j_id|javax|richfaces|rw_|portal_|__BVID__)/i,
    /^el-(id-)?\d/i,
    /^(headlessui|radix|mui|react-aria|ariakit|react-select|select2|tippy|floating-ui|downshift|chakra)-/i,
    /^(sc|css|emotion|styled|svelte|astro|jss)-[A-Za-z0-9]{4,}$/i,
    /^(«r|:r)/i,
    /^(ng-(tns|c\d)|_ng(content|host))/i,
    /^(uid|uniq|auto-id|autoid|generated|gen-|id-?\d)/i,
    /:\d+:$/,
    /^data-v-[0-9a-f]{6,}$/i
  ];

  function isGeneratedName(name) {
    for (const re of GEN_TOKEN_PATTERNS) if (re.test(name)) return true;
    return false;
  }

  /**
   * امتیاز پایداری یک توکن (id / class / مقدار data-*):
   * 1 = قابل استفاده، 0 = تولیدشده یا ناپایدار.
   */
  function tokenStable(raw) {
    if (!raw) return 0;
    const t = String(raw);
    if (t.length > 60) return 0;
    if (/[^A-Za-z0-9_\-\u00C0-\u024F\u0600-\u06FF]/.test(t)) return 0; // کاراکتر عجیب مثل : / [ ] فاصله
    if (isGeneratedName(t)) return 0;

    // هش چسبیده به انتهای نام: foo_x7d2k ، foo__3fA9b2c ، foo--k2j3h4g
    const m = /^(.+?)(?:__|--|_|-)([A-Za-z0-9]{5,})$/.exec(t);
    if (m) {
      const tail = m[2];
      const hasDigit = /\d/.test(tail);
      const transitions = (tail.match(/[A-Za-z]\d|\d[A-Za-z]/g) || []).length;
      if (hasDigit && (transitions >= 1 || tail.length >= 8)) return 0;
      if (!hasDigit && /^[a-z]{6,}$/.test(tail) && /[bcdfghjklmnpqrstvwxz]{4,}/.test(tail)) return 0;
    }

    // توکن فشرده و بی‌معنا: x7k2m9p1
    const digits = (t.match(/\d/g) || []).length;
    const letters = (t.match(/[A-Za-z]/g) || []).length;
    if (t.length >= 6 && /^[A-Za-z0-9]+$/.test(t)) {
      const transitions = (t.match(/[A-Za-z]\d|\d[A-Za-z]/g) || []).length;
      if (transitions >= 2) return 0;
      if (digits >= 2 && /[A-Z]/.test(t) && /[a-z]/.test(t) && transitions >= 1) return 0;
      if (digits >= 3 && letters >= 1) return 0;
    }
    // هش خالص (شش کاراکتر هگز یا بیشتر)
    if (/^[0-9a-f]{6,}$/i.test(t)) return 0;
    // camelCase با قطعه‌ی اول خیلی کوتاه و چند جابه‌جایی حرف (مثل bpAMfH از styled-components)
    if (/[a-z]{1,3}[A-Z]/.test(t) && (t.match(/[a-z][A-Z]/g) || []).length >= 2) return 0;
    // فقط رقم (مثلاً id="123") یا فقط یک حرف
    if (/^\d+$/.test(t)) return 0;
    if (t.length < 2) return 0;
    return 1;
  }

  function stableIdOf(el) {
    const id = el.id;
    if (!id || typeof id !== 'string') return null;
    if (el.getAttribute('id') !== id) return null;
    if (!tokenStable(id)) return null;
    return id;
  }

  function escapeAttr(v) {
    return String(v).replace(/\\/g, '\\\\').replace(/"/g, '\\"').replace(/\n/g, '\\a ');
  }

  const PREFERRED_ATTRS = ['data-testid', 'data-test-id', 'data-test', 'data-qa', 'data-cy', 'data-e2e', 'data-automation-id'];

  function attrCandidates(el) {
    const out = [];
    const tag = el.localName;
    const seen = new Set();
    const add = (name, value, bonus) => {
      if (seen.has(name)) return;
      seen.add(name);
      out.push({ name, value, sel: tag + '[' + name + '="' + escapeAttr(value) + '"]', bonus });
    };
    for (const n of PREFERRED_ATTRS) {
      const v = el.getAttribute(n);
      if (v && tokenStable(v)) add(n, v, 2);
    }
    for (const a of Array.from(el.attributes)) {
      const n = a.name;
      if (!/^(data-|aria-)/.test(n)) continue;
      if (n === 'aria-hidden' || n === 'aria-labelledby' || n === 'aria-describedby' || n === 'aria-controls' || n === 'aria-owns' || n === 'data-pfs-nofont' || n === 'data-pfs-ui') continue;
      if (n.length > 32) continue;
      if (isGeneratedName(n)) continue;
      if (a.value === '' || a.value === 'true' || a.value === 'false') continue;
      if (a.value.length > 48) continue;
      if (!tokenStable(a.value)) continue;
      if (/\s/.test(a.value) && a.value.length > 30) continue;
      add(n, a.value, n === 'data-testid' ? 2 : 1);
    }
    out.sort((x, y) => y.bonus - x.bonus);
    return out;
  }

  function stableClassesOf(el) {
    const list = el.classList ? Array.from(el.classList) : [];
    return list.filter((c) => tokenStable(c));
  }

  // کلاس‌های «وضعیتی» یا عمومی که ارزش انتخابگری ندارند
  const WEAK_CLASS = /^(active|open|show|shown|hidden|visible|selected|current|hover|focus|focused|disabled|enabled|checked|loading|loaded|ready|in|fade|collapse|clearfix|container|wrapper|row|col|d-flex|flex|block|inline|relative|absolute|has-|is-|js-)/i;

  function classCandidates(el) {
    const tag = el.localName;
    const cls = stableClassesOf(el);
    if (!cls.length) return [];
    const ranked = cls
      .map((c, i) => ({ c, i, score: (WEAK_CLASS.test(c) ? 0 : 1) * 10 + Math.min(c.length, 20) }))
      .sort((a, b) => b.score - a.score || a.i - b.i)
      .map((x) => x.c);
    const out = [];
    out.push(tag + '.' + esc(ranked[0]));
    if (ranked.length > 1) out.push(tag + '.' + esc(ranked[0]) + '.' + esc(ranked[1]));
    for (let i = 1; i < ranked.length && i < 4; i++) out.push(tag + '.' + esc(ranked[0]) + '.' + esc(ranked[i]));
    return out;
  }

  // امضای کلاس برای «اعمال روی همه‌ی المان‌های مشابه» ← همه‌ی کلاس‌ها (حتی هش‌دار) امضای کامپوننت‌اند
  function classSignature(el) {
    const cls = el.classList ? Array.from(el.classList) : [];
    if (!cls.length || cls.length > 8) return null;
    if (cls.some((c) => /[^A-Za-z0-9_-]/.test(c))) return null;
    if (cls.some((c) => /^\d/.test(c))) return null;
    const sorted = cls.slice().sort();
    return el.localName + '.' + sorted.map(esc).join('.');
  }

  // ---------- تأیید یکتایی ----------
  function isUnique(selector, root) {
    try {
      return root.querySelectorAll(selector).length === 1;
    } catch (e) {
      return false;
    }
  }

  function matchesSafe(el, selector) {
    try {
      return el.matches(selector);
    } catch (e) {
      return false;
    }
  }

  function nthOfType(el) {
    const p = el.parentElement;
    if (!p) return el.localName;
    let idx = 0;
    let count = 0;
    for (const c of p.children) {
      if (c.localName === el.localName) {
        count++;
        if (c === el) idx = count;
      }
    }
    if (count <= 1) return el.localName;
    return el.localName + ':nth-of-type(' + idx + ')';
  }

  function ancestorChain(el, root) {
    const chain = [];
    let n = el;
    while (n && n.nodeType === 1 && n !== root) {
      chain.unshift(n);
      n = n.parentElement;
      if (chain.length > 60) break;
    }
    return chain;
  }

  function smartSegment(el) {
    const id = stableIdOf(el);
    if (id) return '#' + esc(id);
    const attrs = attrCandidates(el);
    if (attrs.length) return attrs[0].sel;
    const cls = classCandidates(el);
    if (cls.length) return cls[0];
    return nthOfType(el);
  }

  /**
   * انتخابگر نهایی برای یک المان.
   * @returns {{selector:string, strategy:string, unique:boolean, classSignature:?string}}
   */
  function findStableSelector(el, root) {
    root = root || el.getRootNode();
    const tag = el.localName;
    const tryCand = (sel) => !!sel && isUnique(sel, root) && matchesSafe(el, sel);
    const done = (selector, strategy) => ({ selector, strategy, unique: true, classSignature: classSignature(el) });

    // 1) id ثابت
    const id = stableIdOf(el);
    if (id) {
      const s = '#' + esc(id);
      if (tryCand(s)) return done(s, 'id');
    }
    // 2) data-* / aria-*
    const attrs = attrCandidates(el);
    for (const a of attrs) if (tryCand(a.sel)) return done(a.sel, 'attr');
    // 3) کلاس معنادار (یکتا)
    const cls = classCandidates(el);
    for (const s of cls) if (tryCand(s)) return done(s, 'class');
    // 4) nth-of-type + کلاس (کلاس تکراری ولی در جایگاه مشخص یکتا)
    const q = nthOfType(el);
    if (cls.length) {
      const stable = stableClassesOf(el);
      if (stable.length) {
        const tail = '.' + esc(stable[0]);
        for (const cand of [q + tail, q + cls[0].slice(tag.length)]) if (tryCand(cand)) return done(cand, 'class-nth');
      }
    }
    // 5) id/attr + کلاس (ترکیب)
    if (id && cls.length) {
      const cand = '#' + esc(id) + cls[0].slice(tag.length);
      if (tryCand(cand)) return done(cand, 'id-class');
    }
    if (attrs.length && cls.length) {
      const cand = attrs[0].sel + cls[0].slice(tag.length);
      if (tryCand(cand)) return done(cand, 'attr-class');
    }

    // 6) مسیر «هوشمند» (والدها با id/data/class معنادار)
    const chain = ancestorChain(el, root);
    if (chain.length) {
      const smart = chain.map(smartSegment).join(' > ');
      if (tryCand(smart)) return done(smart, 'path-smart');
      for (let i = 1; i < chain.length - 1; i++) {
        const cand = chain.slice(i).map(smartSegment).join(' > ');
        if (tryCand(cand)) return done(cand, 'path-smart');
      }
    }
    // 7) مسیر ساختاری با nth-of-type (کوتاه‌ترین پسوند یکتا)
    if (chain.length) {
      const structural = chain.map(nthOfType);
      for (let i = 0; i < chain.length; i++) {
        const cand = structural.slice(i).join(' > ');
        if (tryCand(cand)) return done(cand, 'path-structural');
      }
      const mixed = chain
        .slice(0, -1)
        .map(smartSegment)
        .concat([nthOfType(el)])
        .join(' > ');
      if (tryCand(mixed)) return done(mixed, 'path-mixed');
      const full = structural.join(' > ');
      return { selector: full, strategy: 'path-structural', unique: false, classSignature: classSignature(el) };
    }
    return { selector: tag, strategy: 'tag', unique: isUnique(tag, root), classSignature: classSignature(el) };
  }

  /** بررسی وضعیت انتخابگر ذخیره‌شده در سند فعلی */
  function verify(selector, root) {
    root = root || document;
    let n = 0;
    try {
      n = root.querySelectorAll(selector).length;
    } catch (e) {
      return { count: 0, valid: false };
    }
    return { count: n, valid: n > 0 };
  }

  /** همه‌ی المان‌های «مشابه» (هم‌کلاس و هم‌تگ) در سند */
  function expandToSimilar(el, root) {
    root = root || el.getRootNode();
    const sig = classSignature(el);
    const out = [el];
    if (!sig) return out;
    try {
      for (const n of root.querySelectorAll(sig)) if (n !== el && !out.includes(n)) out.push(n);
    } catch (e) { /* ignore */ }
    return out;
  }

  function describeElement(el) {
    let s = el.localName;
    if (el.id) s += '#' + el.id;
    const cls = el.classList ? Array.from(el.classList).slice(0, 3) : [];
    if (cls.length) s += '.' + cls.join('.');
    return s.length > 70 ? s.slice(0, 67) + '…' : s;
  }

  PFS.selector = {
    findStableSelector,
    verify,
    isUnique,
    expandToSimilar,
    describeElement,
    classSignature,
    tokenStable,
    esc,
    stableIdOf,
    stableClassesOf,
    attrCandidates,
    nthOfType,
    ancestorChain
  };
})();
