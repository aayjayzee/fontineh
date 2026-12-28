/* popup: کنترل فونت، ورود به حالت ویرایش، آمار قانون‌های این صفحه */
(function () {
  'use strict';
  const PFS = globalThis.PFS;
  const U = PFS.uiShared;
  const ic = U.ic;
  const C = PFS.C;

  const $ = (id) => document.getElementById(id);
  let tabInfo = null;
  let activeTab = null;
  // اگر popup به‌صورت تب معمولی باز شود (تست)، تب هدف را از پارامتر بگیر
  const forcedTabId = (() => {
    try {
      const v = new URLSearchParams(location.search).get('tabId');
      return v != null ? Number(v) : null;
    } catch (e) { return null; }
  })();

  async function getActiveTab() {
    try {
      const tabs = await chrome.tabs.query({ active: true, currentWindow: true });
      return (tabs && tabs[0]) || null;
    } catch (e) {
      return null;
    }
  }

  async function resolveTargetTab() {
    if (forcedTabId != null) {
      try { return await chrome.tabs.get(forcedTabId); } catch (e) { return null; }
    }
    return getActiveTab();
  }

  const faNum = (n) => {
    try {
      return Number(n).toLocaleString('fa-IR');
    } catch (e) {
      return String(n);
    }
  };

  function setSwitch(el, on) {
    el.classList.toggle('on', !!on);
    el.setAttribute('aria-checked', on ? 'true' : 'false');
  }

  async function sendToTab(tabId, msg) {
    try {
      const res = await chrome.tabs.sendMessage(tabId, msg);
      return res || { ok: false };
    } catch (e) {
      return { ok: false, error: (e && e.message) || 'خطا' };
    }
  }

  async function refresh() {
    activeTab = await resolveTargetTab();
    if (!activeTab) return;
    let info;
    try {
      info = await U.send({ type: 'pfs:tab-info', tabId: activeTab.id });
    } catch (e) {
      U.toast('خطا در ارتباط با افزونه', true);
      return;
    }
    tabInfo = info;
    tabInfo._tabId = activeTab.id;
    const state = info.state;
    const settings = state.settings;
    const rules = state.rules || [];
    const domainsOff = state.domainsOff || [];
    const domainsOn = state.domainsOn || [];

    $('unsupported').hidden = !!info.supported;
    $('siteCard').classList.toggle('hidden', !info.supported);
    $('btnEdit').disabled = !info.supported;

    if (!info.supported) {
      $('btnEdit').innerHTML = ic.edit + ' حالت ویرایش';
      $('editBadge').hidden = true;
      updateStats(rules, info);
      return;
    }

    $('siteName').textContent = U.hostOf(info.origin);
    $('sitePath').textContent = info.pathname;

    const domainOff = domainsOff.includes(info.origin);
    const siteOn = domainsOn.includes(info.origin) && !domainOff;
    const globalOn = settings.enabled !== false;
    const siteFont = (state.siteFonts && state.siteFonts[info.origin]) || '';
    const fontMuted = siteFont === C.FONT_OFF;
    const fontOn = globalOn && settings.fontEnabled !== false && siteOn && !fontMuted;

    setSwitch($('swSiteOn'), siteOn);
    setSwitch($('swFont'), fontOn);
    $('swFont').disabled = !siteOn || !globalOn;
    $('swFont').style.opacity = $('swFont').disabled ? '.45' : '';
    $('domainHint').textContent = siteOn ? 'این سایت فعال است؛ می‌توانی فونت/استایل را ویرایش کنی.' : 'برای اعمال فونت، این سایت را فعال کن.';
    const ff = $('fontFamily');
    if (ff) {
      ff.value = !fontMuted && siteFont ? siteFont : (settings.fontFamily || 'vazirmatn');
    }

    // حالت ویرایش
    const editing = !!info.editorActive;
    $('editBadge').hidden = !editing;
    $('btnEdit').innerHTML = (editing ? ic.close : ic.edit) + (editing ? ' خروج از حالت ویرایش' : ' ورود به حالت ویرایش');
    $('btnEdit').classList.toggle('primary', !editing);
    $('btnEdit').classList.toggle('danger', editing);
    $('btnEdit').disabled = !info.supported;

    // میان‌بر
    try {
      const cmds = await chrome.commands.getAll();
      const c = (cmds || []).find((x) => x.name === 'toggle-edit-mode');
      const key = c && c.shortcut ? c.shortcut : '';
      $('shortcutHint').innerHTML = key
        ? 'یا با کلید ' + '<kbd>' + U.esc(key) + '</kbd>' + ' — خروج با <kbd>Esc</kbd>'
        : 'میان‌بر صفحه‌کلید تنظیم نشده — از <span class="ltr">chrome://extensions/shortcuts</span> تنظیم کن';
    } catch (e) { /* ignore */ }

    updateStats(rules, info);
    renderRules(info, rules);
  }

  function updateStats(rules, info) {
    const origin = info.origin || '';
    const path = info.pathname || '/';
    const siteRules = rules.filter((r) => r.origin === origin);
    const pageRules = siteRules.filter((r) => r.scope === 'domain' || normPath(r.pagePath) === path);
    $('cntPage').textContent = faNum(pageRules.length);
    $('cntSite').textContent = faNum(siteRules.length);
    $('cntAll').textContent = faNum(rules.length);
  }

  function normPath(p) {
    if (!p) return '/';
    p = String(p).split('#')[0].split('?')[0];
    if (!p.startsWith('/')) p = '/' + p;
    if (p.length > 1 && p.endsWith('/')) p = p.slice(0, -1);
    return p || '/';
  }

  function propsSummary(t) {
    const p = t.props || {};
    const out = [];
    if (p.fontSize != null) out.push('فونت ' + p.fontSize + 'px');
    if (p.lineHeight != null) out.push('ارتفاع خط ' + p.lineHeight);
    if (p.direction) out.push(p.direction === 'rtl' ? 'راست‌چین' : 'چپ‌چین');
    if (p.textAlign) out.push('تراز ' + ({ right: 'راست', left: 'چپ', center: 'وسط', justify: 'هم‌تراز', start: 'شروع' }[p.textAlign] || p.textAlign));
    if (p.noFont) out.push('بدون فونت');
    if (p.hidden) out.push('مخفی');
    return out.join('، ');
  }

  function renderRules(info, rules) {
    const list = $('rulesList');
    list.innerHTML = '';
    const origin = info.origin || '';
    const path = info.pathname || '/';
    const pageRules = rules.filter((r) => r.origin === origin && (r.scope === 'domain' || normPath(r.pagePath) === path));
    if (!pageRules.length) {
      list.appendChild(U.el('<div class="empty">هنوز قانونی برای این صفحه نداری. «حالت ویرایش» را روشن کن و روی یک المان کلیک کن.</div>'));
      return;
    }
    for (const r of pageRules) {
      for (const t of r.targets || []) {
        const off = r.enabled === false || t.enabled === false;
        const row = U.el(
          '<div class="rule' + (off ? ' off' : '') + '">' +
            '<span class="tag ' + (r.scope === 'domain' ? 'domain' : '') + '">' + (r.scope === 'domain' ? 'دامنه' : 'صفحه') + '</span>' +
            '<div class="grow"><div class="sel truncate">' + U.esc(t.selector) + '</div><div class="props">' + U.esc(propsSummary(t) || '—') + '</div></div>' +
            '<button class="iconbtn sm" data-act="toggle" title="' + (off ? 'فعال‌سازی' : 'غیرفعال‌سازی') + '">' + (off ? ic.eyeOff : ic.eye) + '</button>' +
            '<button class="iconbtn sm danger" data-act="delete" title="حذف">' + ic.trash + '</button>' +
          '</div>'
        );
        // فعال/غیرفعال کردن فقط همین هدف (نه کل قانون)
        row.querySelector('[data-act="toggle"]').addEventListener('click', async () => {
          try {
            if (off) {
              if (r.enabled === false) await U.mutate('set-rule-enabled', { id: r.id, enabled: true });
              if (t.enabled === false) await U.mutate('set-target-enabled', { id: r.id, selector: t.selector, rootChain: t.rootChain || [], enabled: true });
              U.toast('فعال شد');
            } else {
              await U.mutate('set-target-enabled', { id: r.id, selector: t.selector, rootChain: t.rootChain || [], enabled: false });
              U.toast('غیرفعال شد');
            }
          } catch (e) {
            U.toast((e && e.message) || 'خطا', true);
          }
          await refresh();
        });
        row.querySelector('[data-act="delete"]').addEventListener('click', async () => {
          try {
            await U.mutate('delete-target', { id: r.id, selector: t.selector, rootChain: t.rootChain || [] });
            U.toast('حذف شد');
          } catch (e) {
            U.toast((e && e.message) || 'خطا', true);
          }
          await refresh();
        });
        list.appendChild(row);
      }
    }
  }

  // ---------- رویدادها ----------
  function wire() {
    $('logo').innerHTML = ic.font;
    $('openOptions').innerHTML = ic.settings;
    $('openOptions2').innerHTML = ic.settings + ' صفحه‌ی تنظیمات و پشتیبان‌گیری';
    $('btnRefresh').innerHTML = ic.refresh;
    $('uIco').innerHTML = ic.warn;
    $('siteIco').innerHTML = ic.globe;

    const openOptions = () => chrome.runtime.openOptionsPage();
    $('openOptions').addEventListener('click', openOptions);
    $('openOptions2').addEventListener('click', openOptions);
    $('btnRefresh').addEventListener('click', refresh);

    $('fontFamily').addEventListener('change', async (e) => {
      if (!tabInfo || !tabInfo.supported) return;
      try {
        const isOn = (tabInfo.state.domainsOn || []).includes(tabInfo.origin);
        if (!isOn) await U.mutate('set-domain-enabled', { origin: tabInfo.origin, on: true });
        await U.mutate('set-site-font', { origin: tabInfo.origin, fontFamily: e.target.value });
        U.toast('فونت این سایت تغییر کرد');
      } catch (err) {
        U.toast((err && err.message) || 'خطا', true);
      }
      await refresh();
    });

    // سوییچ فعال‌سازی این سایت (پیش‌فرض خاموش)
    $('swSiteOn').addEventListener('click', async () => {
      if (!tabInfo || !tabInfo.supported) return;
      const isOn = (tabInfo.state.domainsOn || []).includes(tabInfo.origin) && !(tabInfo.state.domainsOff || []).includes(tabInfo.origin);
      try {
        await U.mutate('set-domain-enabled', { origin: tabInfo.origin, on: !isOn });
        U.toast(!isOn ? 'این سایت فعال شد' : 'این سایت غیرفعال شد');
      } catch (err) {
        U.toast((err && err.message) || 'خطا', true);
      }
      await refresh();
    });

    // سوییچ فونت: فقط برای همین سایت (خاموش‌کردن کل فونت در صفحه‌ی تنظیمات است)
    $('swFont').addEventListener('click', async () => {
      if (!tabInfo || !tabInfo.supported) return;
      const origin = tabInfo.origin;
      const siteFont = (tabInfo.state.siteFonts && tabInfo.state.siteFonts[origin]) || '';
      const muted = siteFont === C.FONT_OFF;
      try {
        await U.mutate('set-site-font', { origin, fontFamily: muted ? '' : C.FONT_OFF });
        U.toast(muted ? 'فونت این سایت روشن شد' : 'فونت این سایت خاموش شد');
      } catch (err) {
        U.toast((err && err.message) || 'خطا', true);
      }
      await refresh();
    });

    // حالت ویرایش
    $('btnEdit').addEventListener('click', async () => {
      if (!tabInfo || !tabInfo.supported || !activeTab) return;
      try {
        const isOn = (tabInfo.state.domainsOn || []).includes(tabInfo.origin);
        if (!isOn) await U.mutate('set-domain-enabled', { origin: tabInfo.origin, on: true });
        const editing = !!tabInfo.editorActive;
        const msg = editing ? { type: 'pfs:stop-editor' } : { type: 'pfs:show-editor' };
        const res = await sendToTab(activeTab.id, msg);
        if (!res || res.ok === false) {
          U.toast('در این صفحه نمی‌شود حالت ویرایش را اجرا کرد. صفحه را دوباره بارگذاری کن.', true);
        } else if (!forcedTabId) {
          // در حالت تب آزمایشی (?tabId=...) پنجره را نبند تا تست بتواند ادامه دهد
          window.close();
        } else {
          await refresh();
        }
      } catch (err) {
        U.toast((err && err.message) || 'خطا', true);
      }
    });
  }

  wire();
  refresh();
  // در حالت تب معمولی (popup به‌صورت test tab) با تغییرات به‌روز شو
  chrome.storage.onChanged.addListener((changes, area) => {
    if (area !== 'local') return;
    if (changes[C.STORAGE.RULES] || changes[C.STORAGE.SETTINGS] || changes[C.STORAGE.DOMAINS_OFF] || changes[C.STORAGE.DOMAINS_ON] || changes[C.STORAGE.SITE_FONTS]) refresh();
  });
})();
