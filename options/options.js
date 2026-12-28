/* صفحه‌ی تنظیمات: فهرست قانون‌ها به تفکیک سایت، ویرایش/غیرفعال‌سازی/حذف، پشتیبان‌گیری JSON */
(function () {
  'use strict';
  const PFS = globalThis.PFS;
  const U = PFS.uiShared;
  const ic = U.ic;
  const C = PFS.C;
  const $ = (id) => document.getElementById(id);

  let state = { settings: Object.assign({}, C.DEFAULT_SETTINGS), rules: [], domainsOff: [], domainsOn: [], siteFonts: {} };
  let ui = { query: '', site: '', editing: null };

  const isFontKey = (k) => typeof k === 'string' && Object.prototype.hasOwnProperty.call(C.FONT_CATALOG, k);

  const faNum = (n) => {
    try { return Number(n).toLocaleString('fa-IR'); } catch (e) { return String(n); }
  };

  function setSwitch(el, on) {
    el.classList.toggle('on', !!on);
    el.setAttribute('aria-checked', on ? 'true' : 'false');
  }

  async function reload(flash) {
    const res = await U.send({ type: 'pfs:get-state' });
    state = {
      settings: res.settings,
      rules: res.rules || [],
      domainsOff: res.domainsOff || [],
      domainsOn: res.domainsOn || [],
      siteFonts: res.siteFonts || {}
    };
    render();
    if (flash) U.toast('ذخیره شد');
  }

  // ---------- رندر ----------
  function render() {
    const s = state.settings;
    const ff = $('fontFamily');
    if (ff) ff.value = s.fontFamily || 'vazirmatn';
    setSwitch($('swGlobalFont'), s.fontEnabled !== false);
    setSwitch($('swMaster'), s.enabled !== false);
    for (const b of $('segLastScope').querySelectorAll('button')) b.classList.toggle('on', b.dataset.v === (s.lastScope || 'page'));

    // دامنه‌های خاموش
    const dWrap = $('domainsOff');
    dWrap.innerHTML = '';
    if (!state.domainsOff.length) {
      dWrap.appendChild(U.el('<span class="small muted">موردی نیست.</span>'));
    } else {
      for (const origin of state.domainsOff) {
        const chip = U.el('<span class="dom-chip"><span class="ltr">' + U.esc(U.hostOf(origin)) + '</span><button title="روشن کردن مجدد">' + ic.close + '</button></span>');
        chip.querySelector('button').addEventListener('click', async () => {
          await U.mutate('set-domain-off', { origin, off: false });
          await reload(true);
        });
        dWrap.appendChild(chip);
      }
    }

    // فیلتر سایت
    const sel = $('filterSite');
    const prev = sel.value;
    sel.innerHTML = '<option value="">همه‌ی سایت‌ها</option>';
    const origins = Array.from(new Set(state.rules.map((r) => r.origin))).sort();
    for (const o of origins) {
      const opt = document.createElement('option');
      opt.value = o;
      opt.textContent = U.hostOf(o) + ' (' + faNum(state.rules.filter((r) => r.origin === o).length) + ')';
      sel.appendChild(opt);
    }
    sel.value = origins.includes(prev) ? prev : '';

    renderRules();
  }

  function renderRules() {
    const list = $('rulesList');
    list.innerHTML = '';
    const q = ui.query.trim().toLowerCase();
    let rules = state.rules.slice();
    if (ui.site) rules = rules.filter((r) => r.origin === ui.site);
    if (q) {
      rules = rules.filter((r) => {
        const hay = [r.origin, r.pagePath, r.title, r.scope, ...(r.targets || []).map((t) => t.selector + ' ' + JSON.stringify(t.props))].join(' ').toLowerCase();
        return hay.includes(q);
      });
    }
    $('rulesCount').textContent = faNum(rules.length) + ' از ' + faNum(state.rules.length) + ' قانون';

    if (!rules.length) {
      list.appendChild(U.el('<div class="empty">' + (state.rules.length ? 'موردی با این فیلتر پیدا نشد.' : 'هنوز هیچ قانونی ذخیره نشده. از popup وارد «حالت ویرایش» شو و روی یک المان کلیک کن.') + '</div>'));
      return;
    }

    // گروه‌بندی بر اساس سایت
    const byOrigin = new Map();
    for (const r of rules) {
      if (!byOrigin.has(r.origin)) byOrigin.set(r.origin, []);
      byOrigin.get(r.origin).push(r);
    }
    const sortedOrigins = Array.from(byOrigin.keys()).sort();
    for (const origin of sortedOrigins) {
      const rs = byOrigin.get(origin).sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0));
      const group = U.el('<div class="site-group"></div>');
      const head = U.el(
        '<div class="site-head">' + ic.globe + '<span class="host ltr">' + U.esc(U.hostOf(origin)) + '</span>' +
          '<span class="meta">' + faNum(rs.length) + ' قانون</span><span class="grow"></span>' +
          '<button class="btn sm ghost" data-act="export-site">خروجی این سایت</button>' +
          '<button class="btn sm danger" data-act="clear-site">حذف کل این سایت</button></div>'
      );
      head.querySelector('[data-act="export-site"]').addEventListener('click', () => exportJson(rs, U.hostOf(origin)));
      head.querySelector('[data-act="clear-site"]').addEventListener('click', async () => {
        const ok = window.confirm('همه‌ی ' + rs.length + ' قانون مربوط به ' + U.hostOf(origin) + ' حذف شود؟');
        if (!ok) return;
        await U.mutate('delete-rules', { ids: rs.map((r) => r.id) });
        await reload(true);
      });
      group.appendChild(head);
      for (const r of rs) group.appendChild(renderRule(r));
      list.appendChild(group);
    }
  }

  function propsSummary(t) {
    const p = t.props || {};
    const out = [];
    if (p.fontSize != null) out.push('فونت ' + p.fontSize + 'px');
    if (p.lineHeight != null) out.push('ارتفاع خط ' + p.lineHeight);
    if (p.direction) out.push(p.direction === 'rtl' ? 'راست‌چین' : 'چپ‌چین');
    if (p.textAlign) out.push('تراز ' + ({ right: 'راست', left: 'چپ', center: 'وسط', justify: 'هم‌تراز', start: 'شروع' }[p.textAlign] || p.textAlign));
    if (p.noFont) out.push('بدون فونت فارسی');
    if (p.hidden) out.push('مخفی');
    return out.join('، ') || '—';
  }

  function renderRule(r) {
    const off = r.enabled === false;
    const card = U.el('<div class="rule' + (off ? ' off' : '') + '" data-id="' + U.esc(r.id) + '"></div>');
    const info = U.el(
      '<div class="grow">' +
        '<div class="sel">' + U.esc(r.targets.map((t) => t.selector).join(' , ')) + '</div>' +
        '<div class="meta-line">' +
          '<span class="tag ' + (r.scope === 'domain' ? 'domain' : '') + '">' + (r.scope === 'domain' ? 'کل دامنه' : 'همین صفحه') + '</span>' +
          (r.frame ? '<span class="tag">داخل iframe</span>' : '') +
          (off ? '<span class="tag off">غیرفعال</span>' : '') +
          '<span class="path">' + (r.scope === 'domain' ? 'همه‌ی صفحه‌ها' : U.esc(r.pagePath)) + '</span>' +
          '<span>•</span><span>' + U.esc(propsSummaryAggregate(r)) + '</span>' +
        '</div>' +
      '</div>'
    );
    const actions = U.el(
      '<div class="rule-actions">' +
        '<button class="iconbtn" data-act="toggle" title="' + (off ? 'فعال‌سازی' : 'غیرفعال‌سازی') + '">' + (off ? ic.eyeOff : ic.eye) + '</button>' +
        '<button class="btn sm" data-act="edit">ویرایش</button>' +
        '<button class="iconbtn danger" data-act="delete" title="حذف">' + ic.trash + '</button>' +
      '</div>'
    );
    card.append(info, actions);

    actions.querySelector('[data-act="toggle"]').addEventListener('click', async () => {
      await U.mutate('set-rule-enabled', { id: r.id, enabled: off });
      await reload(true);
    });
    actions.querySelector('[data-act="delete"]').addEventListener('click', async () => {
      const ok = window.confirm('این قانون حذف شود؟');
      if (!ok) return;
      await U.mutate('delete-rule', { id: r.id });
      await reload(true);
    });
    actions.querySelector('[data-act="edit"]').addEventListener('click', () => {
      ui.editing = ui.editing === r.id ? null : r.id;
      renderRules();
    });

    if (ui.editing === r.id) card.appendChild(renderEditor(r));
    return card;
  }

  function propsSummaryAggregate(r) {
    const parts = r.targets.map((t) => propsSummary(t)).filter((x) => x && x !== '—');
    const uniq = Array.from(new Set(parts));
    if (uniq.length <= 1) return uniq[0] || '—';
    return uniq.length + ' هدف با استایل‌های متفاوت';
  }

  function renderEditor(r) {
    const box = document.createElement('div');
    box.className = 'rule-editor';
    for (const t of r.targets) {
      const p = t.props || {};
      const id = 'f' + Math.random().toString(36).slice(2, 8);

      const size = U.el(
        '<div class="field"><label for="' + id + 's">اندازه فونت (px) — خالی = پیش‌فرض</label>' +
          '<input id="' + id + 's" type="number" min="2" max="400" step="1" value="' + (p.fontSize != null ? p.fontSize : '') + '"></div>'
      );
      const lh = U.el(
        '<div class="field"><label for="' + id + 'l">ارتفاع خط — خالی = پیش‌فرض</label>' +
          '<input id="' + id + 'l" type="number" min="0.5" max="6" step="0.05" value="' + (p.lineHeight != null ? p.lineHeight : '') + '"></div>'
      );
      const dir = U.el(
        '<div class="field"><label for="' + id + 'd">جهت متن</label><select id="' + id + 'd">' +
          '<option value="">پیش‌فرض</option><option value="rtl"' + (p.direction === 'rtl' ? ' selected' : '') + '>راست‌چین</option>' +
          '<option value="ltr"' + (p.direction === 'ltr' ? ' selected' : '') + '>چپ‌چین</option></select></div>'
      );
      const align = U.el(
        '<div class="field"><label for="' + id + 'a">تراز متن</label><select id="' + id + 'a">' +
          '<option value="">پیش‌فرض</option>' +
          ['right:راست', 'left:چپ', 'center:وسط', 'justify:هم‌تراز', 'start:شروع'].map((x) => {
            const [v, l] = x.split(':');
            return '<option value="' + v + '"' + (p.textAlign === v ? ' selected' : '') + '>' + l + '</option>';
          }).join('') +
          '</select></div>'
      );
      const noFont = U.el('<div class="field check"><input type="checkbox" id="' + id + 'n"' + (p.noFont ? ' checked' : '') + '><label for="' + id + 'n">بدون فونت فارسی</label></div>');
      const hidden = U.el('<div class="field check"><input type="checkbox" id="' + id + 'h"' + (p.hidden ? ' checked' : '') + '><label for="' + id + 'h">مخفی کردن المان</label></div>');
      const similar = U.el('<div class="field check"><input type="checkbox" id="' + id + 'm"' + (t.similar ? ' checked' : '') + '><label for="' + id + 'm">اعمال روی همه‌ی المان‌های مشابه</label></div>');
      const selField = U.el(
        '<div class="field" style="grid-column:1/-1"><label for="' + id + 'x">انتخابگر CSS</label>' +
          '<input id="' + id + 'x" type="text" dir="ltr" style="text-align:left;font-family:Consolas,monospace;font-size:11.5px" value="' + U.escAttr(t.selector) + '"></div>'
      );

      const selField2 = selField.firstElementChild.nextElementSibling;
      const actions = U.el(
        '<div class="actions">' +
          '<button class="btn sm ghost" data-act="remove-target">حذف این هدف</button>' +
          '<button class="btn sm ghost" data-act="cancel">انصراف</button>' +
          '<button class="btn sm primary" data-act="save">ذخیره‌ی تغییرات</button>' +
        '</div>'
      );

      actions.querySelector('[data-act="cancel"]').addEventListener('click', () => { ui.editing = null; renderRules(); });
      actions.querySelector('[data-act="remove-target"]').addEventListener('click', async () => {
        if (r.targets.length <= 1) {
          if (!window.confirm('این آخرین هدف این قانون است و کل قانون حذف می‌شود. ادامه؟')) return;
          await U.mutate('delete-rule', { id: r.id });
        } else {
          await U.mutate('delete-target', { id: r.id, selector: t.selector, rootChain: t.rootChain || [] });
        }
        ui.editing = null;
        await reload(true);
      });
      actions.querySelector('[data-act="save"]').addEventListener('click', async () => {
        const selector = selField2.value.trim();
        if (!selector) { U.toast('انتخابگر نمی‌تواند خالی باشد', true); return; }
        try {
          document.createDocumentFragment().querySelector(selector);
        } catch (e) {
          U.toast('انتخابگر CSS نامعتبر است', true);
          return;
        }
        const props = {};
        const fsv = size.querySelector('input').value.trim();
        if (fsv !== '' && isFinite(Number(fsv))) {
          const v = Math.min(400, Math.max(2, Number(fsv)));
          props.fontSize = Math.round(v * 100) / 100;
        }
        const lhv = lh.querySelector('input').value.trim();
        if (lhv !== '' && isFinite(Number(lhv))) {
          const v = Math.min(6, Math.max(0.5, Number(lhv)));
          props.lineHeight = Math.round(v * 100) / 100;
        }
        const dv = dir.querySelector('select').value;
        if (dv === 'rtl' || dv === 'ltr') props.direction = dv;
        const av = align.querySelector('select').value;
        if (av) props.textAlign = av;
        if (noFont.querySelector('input').checked) props.noFont = true;
        if (hidden.querySelector('input').checked) props.hidden = true;
        if (!Object.keys(props).length) { U.toast('حداقل یک استایل را تنظیم کن (یا هدف را حذف کن)', true); return; }

        // جایگزینی هدف در قانون
        const idx = r.targets.indexOf(t);
        const nextTargets = r.targets.slice();
        nextTargets[idx] = {
          selector,
          similar: similar.querySelector('input').checked,
          classSignature: t.classSignature || null,
          rootChain: t.rootChain || [],
          enabled: true,
          props
        };
        const nextRule = Object.assign({}, r, { targets: nextTargets });
        const others = state.rules.filter((x) => x.id !== r.id);
        await U.mutate('replace-rules', { rules: others.concat([nextRule]) });
        ui.editing = null;
        await reload(true);
      });

      box.append(selField, size, lh, dir, align, noFont, hidden, similar, actions);
    }
    return box;
  }

  // ---------- خروجی/ورودی ----------
  function buildBackup(rules) {
    return {
      app: 'fontineh',
      schema: 1,
      exportedAt: new Date().toISOString(),
      settings: {
        enabled: state.settings.enabled !== false,
        fontEnabled: state.settings.fontEnabled !== false,
        fontFamily: state.settings.fontFamily || 'vazirmatn',
        lastScope: state.settings.lastScope || 'page'
      },
      domainsOff: state.domainsOff.slice(),
      domainsOn: state.domainsOn.slice(),
      siteFonts: Object.assign({}, state.siteFonts),
      rules: rules || state.rules
    };
  }

  function download(filename, text) {
    const blob = new Blob([text], { type: 'application/json;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    setTimeout(() => { a.remove(); URL.revokeObjectURL(url); }, 400);
  }

  function exportJson(rules, suffix) {
    const data = buildBackup(rules);
    const d = new Date();
    const stamp = d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
    const name = 'fontineh-backup-' + (suffix ? suffix.replace(/[^a-z0-9.-]/gi, '_') + '-' : '') + stamp + '.json';
    download(name, JSON.stringify(data, null, 2));
    U.toast('فایل خروجی ساخته شد: ' + name);
  }

  /**
   * اعتبارسنجی فایل ورودی.
   * @returns {{ok:boolean, errors:string[], warnings:string[], data?:object}}
   */
  function validateBackup(raw) {
    const errors = [];
    const warnings = [];
    let data;
    if (typeof raw !== 'string') { errors.push('ورودی باید متن JSON باشد.'); return { ok: false, errors, warnings }; }
    if (raw.length > 5 * 1024 * 1024) { errors.push('حجم فایل بیش از حد مجاز (۵ مگابایت) است.'); return { ok: false, errors, warnings }; }
    try {
      data = JSON.parse(raw);
    } catch (e) {
      errors.push('فایل JSON معتبر نیست: ' + (e && e.message ? e.message : 'خطای تجزیه'));
      return { ok: false, errors, warnings };
    }
    if (!data || typeof data !== 'object' || Array.isArray(data)) { errors.push('ساختار فایل نامعتبر است.'); return { ok: false, errors, warnings }; }
    if (data.app && data.app !== 'fontineh') warnings.push('این فایل مربوط به برنامه‌ی دیگری است: ' + String(data.app).slice(0, 40));
    if (data.schema != null && Number(data.schema) > 1) warnings.push('نسخه‌ی فایل جدیدتر از این افزونه است؛ ممکن است بخشی از داده‌ها نادیده گرفته شود.');
    if (!Array.isArray(data.rules)) { errors.push('بخش «rules» باید آرایه باشد.'); return { ok: false, errors, warnings }; }
    if (data.rules.length > 5000) { errors.push('تعداد قانون‌ها بیش از حد مجاز (۵۰۰۰) است.'); return { ok: false, errors, warnings }; }

    const validRules = [];
    let dropped = 0;
    let droppedTargets = 0;
    const seen = new Set();
    for (const r of data.rules) {
      if (!r || typeof r !== 'object') { dropped++; continue; }
      if (typeof r.origin !== 'string' || !/^(https?:|file:)/.test(r.origin)) { dropped++; continue; }
      if (!Array.isArray(r.targets)) { dropped++; continue; }
      const targets = [];
      for (const t of r.targets) {
        if (!t || typeof t !== 'object' || typeof t.selector !== 'string' || !t.selector.trim()) { droppedTargets++; continue; }
        try {
          document.createDocumentFragment().querySelector(t.selector);
        } catch (e) {
          droppedTargets++;
          continue;
        }
        if (t.selector.length > 1200) { droppedTargets++; continue; }
        const props = {};
        const p = t.props && typeof t.props === 'object' ? t.props : {};
        if (p.fontSize != null && isFinite(Number(p.fontSize)) && Number(p.fontSize) >= 2 && Number(p.fontSize) <= 400) props.fontSize = Number(p.fontSize);
        if (p.lineHeight != null && isFinite(Number(p.lineHeight)) && Number(p.lineHeight) >= 0.5 && Number(p.lineHeight) <= 6) props.lineHeight = Number(p.lineHeight);
        if (p.direction === 'rtl' || p.direction === 'ltr') props.direction = p.direction;
        if (['right', 'left', 'center', 'justify', 'start'].includes(p.textAlign)) props.textAlign = p.textAlign;
        if (p.noFont) props.noFont = true;
        if (p.hidden) props.hidden = true;
        if (!Object.keys(props).length) { droppedTargets++; continue; }
        targets.push({
          selector: t.selector.trim(),
          similar: !!t.similar,
          classSignature: typeof t.classSignature === 'string' && t.classSignature ? t.classSignature.slice(0, 600) : null,
          rootChain: Array.isArray(t.rootChain) ? t.rootChain.filter((s) => typeof s === 'string').slice(0, 12) : [],
          enabled: t.enabled !== false,
          props
        });
      }
      if (!targets.length) { dropped++; continue; }
      const clean = {
        id: typeof r.id === 'string' && r.id ? r.id.slice(0, 80) : 'r' + Date.now().toString(36) + Math.random().toString(36).slice(2, 8),
        origin: r.origin,
        scope: r.scope === 'domain' ? 'domain' : 'page',
        pagePath: String(r.pagePath || '/'),
        frame: typeof r.frame === 'string' ? r.frame.slice(0, 80) : '',
        title: typeof r.title === 'string' ? r.title.slice(0, 120) : '',
        enabled: r.enabled !== false,
        order: Number.isFinite(r.order) ? r.order : Date.now(),
        createdAt: Number.isFinite(r.createdAt) ? r.createdAt : Date.now(),
        updatedAt: Number.isFinite(r.updatedAt) ? r.updatedAt : Date.now(),
        targets
      };
      // حذف تکراری‌ها بر اساس id
      if (seen.has(clean.id)) clean.id = 'r' + Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
      seen.add(clean.id);
      validRules.push(clean);
    }
    if (dropped) warnings.push(dropped + ' قانون نامعتبر نادیده گرفته شد.');
    if (droppedTargets) warnings.push(droppedTargets + ' هدف نامعتبر (انتخابگر یا استایل خالی) نادیده گرفته شد.');
    if (!validRules.length) errors.push('هیچ قانون معتبری در فایل پیدا نشد.');

    const cleanOrigins = (value, key) => {
      if (value == null) return [];
      if (!Array.isArray(value)) { warnings.push('بخش «' + key + '» نامعتبر است و نادیده گرفته شد.'); return []; }
      const clean = Array.from(new Set(value.filter((x) => typeof x === 'string' && /^(https?:|file:)/.test(x))));
      const bad = value.length - clean.length;
      if (bad > 0) warnings.push(bad + ' دامنه‌ی نامعتبر در «' + key + '» نادیده گرفته شد.');
      return clean;
    };
    const domainsOff = cleanOrigins(data.domainsOff, 'domainsOff');
    const domainsOn = cleanOrigins(data.domainsOn, 'domainsOn');

    // فونت هر سایت: کلید معتبر کاتالوگ یا '__off__' (فونت خاموش برای آن سایت)
    const siteFonts = {};
    if (data.siteFonts != null) {
      if (typeof data.siteFonts === 'object' && !Array.isArray(data.siteFonts)) {
        let badFonts = 0;
        for (const [origin, val] of Object.entries(data.siteFonts)) {
          if (!/^(https?:|file:)/.test(origin) || !(val === C.FONT_OFF || isFontKey(val))) { badFonts++; continue; }
          siteFonts[origin] = val;
        }
        if (badFonts > 0) warnings.push(badFonts + ' تنظیم فونت سایت نامعتبر نادیده گرفته شد.');
      } else {
        warnings.push('بخش «siteFonts» نامعتبر است و نادیده گرفته شد.');
      }
    }

    let settings = null;
    if (data.settings && typeof data.settings === 'object') {
      settings = {
        enabled: data.settings.enabled !== false,
        fontEnabled: data.settings.fontEnabled !== false,
        fontFamily: isFontKey(data.settings.fontFamily) ? data.settings.fontFamily : undefined,
        lastScope: data.settings.lastScope === 'domain' ? 'domain' : 'page'
      };
      if (settings.fontFamily === undefined) delete settings.fontFamily;
    }
    return { ok: errors.length === 0, errors, warnings, data: { rules: validRules, domainsOff, domainsOn, siteFonts, settings } };
  }

  function showImportPreview(text, filename) {
    const box = $('importPreview');
    box.hidden = false;
    box.innerHTML = '';
    const res = validateBackup(text);
    if (!res.ok) {
      box.appendChild(U.el('<div class="err strong">فایل نامعتبر است — ' + U.esc(filename) + '</div>'));
      const ul = document.createElement('ul');
      ul.style.margin = '6px 0 0';
      ul.style.paddingInlineStart = '18px';
      for (const e of res.errors) { const li = document.createElement('li'); li.className = 'small err'; li.textContent = e; ul.appendChild(li); }
      box.appendChild(ul);
      return;
    }
    const d = res.data;
    const origins = Array.from(new Set(d.rules.map((r) => U.hostOf(r.origin))));
    const targets = d.rules.reduce((n, r) => n + r.targets.length, 0);
    box.appendChild(
      U.el(
        '<div class="ok strong">فایل معتبر است ✓</div>' +
          '<div class="small" style="margin-top:4px">' + faNum(d.rules.length) + ' قانون با ' + faNum(targets) + ' هدف، از ' + faNum(origins.length) + ' سایت؛ ' +
          faNum(d.domainsOn.length) + ' سایت فعال، ' + faNum(d.domainsOff.length) + ' دامنه‌ی خاموش، ' +
          faNum(Object.keys(d.siteFonts).length) + ' فونت اختصاصی سایت' + (d.settings ? '؛ همراه با تنظیمات کلی' : '') + '.</div>' +
          (res.warnings.length ? '<div class="small" style="color:#e8b24a;margin-top:4px">' + res.warnings.map(U.esc).join(' — ') + '</div>' : '') +
          '<pre>' + U.esc(origins.slice(0, 12).join('\n') + (origins.length > 12 ? '\n… و ' + (origins.length - 12) + ' سایت دیگر' : '')) + '</pre>'
      )
    );
    const row = U.el(
      '<div class="row" style="margin-top:10px;flex-wrap:wrap">' +
        '<button class="btn primary" data-act="merge">ادغام با داده‌های فعلی</button>' +
        '<button class="btn" data-act="replace">جایگزینی کامل</button>' +
        '<button class="btn ghost" data-act="cancel">انصراف</button>' +
      '</div>'
    );
    row.querySelector('[data-act="merge"]').addEventListener('click', async () => {
      const r = await U.mutate('import-rules', { rules: d.rules });
      const rr = r.result || {};
      U.toast('ادغام شد: ' + faNum(rr.added || 0) + ' جدید، ' + faNum(rr.updated || 0) + ' به‌روزرسانی');
      box.hidden = true;
      await reload();
    });
    row.querySelector('[data-act="replace"]').addEventListener('click', async () => {
      const ok = window.confirm('همه‌ی قانون‌ها، سایت‌های فعال/خاموش، فونت‌های اختصاصی و تنظیمات فعلی حذف و با محتوای این فایل جایگزین می‌شوند. مطمئنی؟');
      if (!ok) return;
      try {
        await U.mutate('import-backup', {
          rules: d.rules,
          domainsOff: d.domainsOff,
          domainsOn: d.domainsOn,
          siteFonts: d.siteFonts,
          settings: d.settings
        });
        U.toast('جایگزین شد');
        box.hidden = true;
        await reload();
      } catch (e) {
        U.toast((e && e.message) || 'جایگزینی ناموفق بود', true);
      }
    });
    row.querySelector('[data-act="cancel"]').addEventListener('click', () => { box.hidden = true; $('fileImport').value = ''; });
    box.appendChild(row);
  }

  // ---------- رویدادها ----------
  function wire() {
    $('logo').innerHTML = ic.font;
    $('btnExport').innerHTML = ic.download + ' خروجی JSON';
    $('btnExport2').innerHTML = ic.download + ' خروجی کامل';
    $('btnImport').innerHTML = ic.upload + ' ورودی JSON';
    $('btnImport2').innerHTML = ic.upload + ' بازیابی از فایل';
    $('btnResetAll').innerHTML = ic.trash + ' بازنشانی کامل';
    $('welcomeIco').innerHTML = ic.check;
    $('welcomeClose').innerHTML = ic.close;

    if (location.hash === '#welcome') $('welcome').hidden = false;
    $('welcomeClose').addEventListener('click', () => {
      $('welcome').hidden = true;
      if (location.hash === '#welcome') history.replaceState(null, '', location.pathname);
    });

    const ffSel = $('fontFamily');
    if (ffSel) ffSel.addEventListener('change', async (e) => {
      await U.mutate('update-setting', { patch: { fontFamily: e.target.value } });
      await reload(true);
    });
    $('swGlobalFont').addEventListener('click', async () => {
      const on = state.settings.fontEnabled !== false;
      await U.mutate('update-setting', { patch: { fontEnabled: !on } });
      await reload(true);
    });
    $('swMaster').addEventListener('click', async () => {
      const on = state.settings.enabled !== false;
      await U.mutate('update-setting', { patch: { enabled: !on } });
      await reload(true);
    });
    $('segLastScope').addEventListener('click', async (e) => {
      const b = e.target.closest('button[data-v]');
      if (!b) return;
      await U.mutate('update-setting', { patch: { lastScope: b.dataset.v } });
      await reload();
    });

    $('search').addEventListener('input', () => { ui.query = $('search').value; renderRules(); });
    $('filterSite').addEventListener('change', () => { ui.site = $('filterSite').value; renderRules(); });

    $('btnClearAll').addEventListener('click', async () => {
      if (!state.rules.length) { U.toast('قانونی وجود ندارد'); return; }
      const ok = window.confirm('همه‌ی ' + state.rules.length + ' قانون حذف شود؟ این کار برگشت‌پذیر نیست.');
      if (!ok) return;
      await U.mutate('replace-rules', { rules: [] });
      await reload(true);
    });

    $('btnResetAll').addEventListener('click', async () => {
      const ok = window.confirm('همه‌ی قانون‌ها، دامنه‌های خاموش و تنظیمات به حالت اولیه برگردند؟');
      if (!ok) return;
      await U.mutate('reset-all', {});
      await reload(true);
    });

    $('btnExport').addEventListener('click', () => exportJson());
    $('btnExport2').addEventListener('click', () => exportJson());

    const pickFile = () => $('fileImport').click();
    $('btnImport').addEventListener('click', pickFile);
    $('btnImport2').addEventListener('click', pickFile);
    $('fileImport').addEventListener('change', () => {
      const f = $('fileImport').files && $('fileImport').files[0];
      if (!f) return;
      if (f.size > 5 * 1024 * 1024) { U.toast('حجم فایل بیش از ۵ مگابایت است', true); $('fileImport').value = ''; return; }
      const reader = new FileReader();
      reader.onload = () => showImportPreview(String(reader.result || ''), f.name);
      reader.onerror = () => U.toast('خواندن فایل ناموفق بود', true);
      reader.readAsText(f, 'utf-8');
      $('fileImport').value = '';
    });
  }

  // نگه‌داشتن صفحه هم‌گام با تغییرات (مثلاً از تب دیگر)
  chrome.storage.onChanged.addListener((changes, area) => {
    if (area !== 'local') return;
    if (changes[C.STORAGE.RULES] || changes[C.STORAGE.SETTINGS] || changes[C.STORAGE.DOMAINS_OFF] || changes[C.STORAGE.DOMAINS_ON] || changes[C.STORAGE.SITE_FONTS]) reload();
  });

  wire();
  reload().catch((e) => U.toast('بارگذاری تنظیمات ناموفق بود: ' + (e && e.message), true));

  // برای تست‌پذیری
  PFS.options = { validateBackup, exportJson, reload, _state: state };
})();

