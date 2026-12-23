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

  async function resolveTargetTab() {
    if (forcedTabId != null) {
      return new Promise((resolve) => chrome.tabs.get(forcedTabId, (t) => resolve(t || null)));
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

  async function getActiveTab() {
    return new Promise((resolve) => {
      chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => resolve(tabs && tabs[0]));
    });
  }

  async function sendToTab(tabId, msg) {
    return new Promise((resolve) => {
      chrome.tabs.sendMessage(tabId, msg, (res) => {
        if (chrome.runtime.lastError) resolve({ ok: false, error: chrome.runtime.lastError.message });
        else resolve(res || { ok: false });
      });
    });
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
      updateStats(rules, domainsOff, domainsOn, info);
      return;
    }

    $('siteName').textContent = U.hostOf(info.origin);
    $('sitePath').textContent = info.pathname;

    const domainOff = domainsOff.includes(info.origin);
    const siteOn = domainsOn.includes(info.origin) && !domainOff;
    const globalOn = settings.enabled !== false;
    const fontOn = globalOn && settings.fontEnabled !== false && siteOn;

    setSwitch($('swSiteOn'), siteOn);
    setSwitch($('swFont'), fontOn);
    $('swFont').disabled = !siteOn || !globalOn;
    $('swFont').style.opacity = $('swFont').disabled ? '.45' : '';
    $('domainHint').textContent = siteOn ? 'این سایت فعال است؛ می‌توانی فونت/استایل را ویرایش کنی.' : 'برای اعمال فونت، این سایت را فعال کن.';
    const ff = $('fontFamily');
    if (ff) {
      const siteFont = (state.siteFonts && state.siteFonts[info.origin]) || settings.fontFamily || 'vazirmatn';
      ff.value = siteFont;
    }

    // حالت ویرایش
    const editing = !!info.editorActive;
    $('editBadge').hidden = !editing;
    $('btnEdit').innerHTML = (editing ? ic.close : ic.edit) + (editing ? ' خروج از حالت ویرایش' : ' ورود به حالت ویرایش');
    $('btnEdit').classList.toggle('primary', !editing);
    $('btnEdit').classList.toggle('danger', editing);
    $('btnEdit').disabled = !info.supported;

    // میان‌بر
    chrome.commands.getAll((cmds) => {
      const c = (cmds || []).find((x) => x.name === 'toggle-edit-mode');
      const key = c && c.shortcut ? c.shortcut : '';
      $('shortcutHint').innerHTML = key
        ? 'یا با کلید ' + '<kbd>' + U.esc(key) + '</kbd>' + ' — خروج با <kbd>Esc</kbd>'
        : 'میان‌بر صفحه‌کلید تنظیم نشده — از <span class="ltr">chrome://extensions/shortcuts</span> تنظیم کن';
    });

    updateStats(rules, domainsOff, domainsOn, info);
    renderRules(info, rules);
  }

  function updateStats(rules, domainsOff, domainsOn, info) {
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
        row.querySelector('[data-act="toggle"]').addEventListener('click', async () => {
          const enable = off;
          if (r.targets.length <= 1) {
            await U.mutate('set-rule-enabled', { id: r.id, enabled: enable });
          } else {
            // فقط همین هدف: قانون را کپی و هدف را حذف/فعال کن — ساده‌ترین راه: ویرایش قانون از طریق صفحه‌ی تنظیمات
            await U.mutate('set-rule-enabled', { id: r.id, enabled: enable });
          }
          await refresh();
        });
        row.querySelector('[data-act="delete"]').addEventListener('click', async () => {
          if (r.targets.length <= 1) await U.mutate('delete-rule', { id: r.id });
          else await U.mutate('delete-target', { origin: r.origin, pagePath: r.pagePath, frame: r.frame || '', selector: t.selector });
          U.toast('حذف شد');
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
      const isOn = (tabInfo.state.domainsOn || []).includes(tabInfo.origin);
      if (!isOn) await U.mutate('set-domain-enabled', { origin: tabInfo.origin, on: true });
      await U.mutate('set-site-font', { origin: tabInfo.origin, fontFamily: e.target.value });
      U.toast('فونت این سایت تغییر کرد');
      await refresh();
    });

    // سوییچ فعال‌سازی این سایت (پیش‌فرض خاموش)
    $('swSiteOn').addEventListener('click', async () => {
      if (!tabInfo || !tabInfo.supported) return;
      const isOn = (tabInfo.state.domainsOn || []).includes(tabInfo.origin) && !(tabInfo.state.domainsOff || []).includes(tabInfo.origin);
      await U.mutate('set-domain-enabled', { origin: tabInfo.origin, on: !isOn });
      if (!isOn) {
        // اگر قبلاً در لیست خاموشی دامنه بوده، بردار
        if ((tabInfo.state.domainsOff || []).includes(tabInfo.origin)) {
          await U.mutate('set-domain-off', { origin: tabInfo.origin, off: false });
        }
      }
      U.toast(!isOn ? 'این سایت فعال شد' : 'این سایت غیرفعال شد');
      await refresh();
    });

    // سوییچ فونت وزیرمتن
    $('swFont').addEventListener('click', async () => {
      if (!tabInfo || !tabInfo.supported) return;
      const state = tabInfo.state;
      const globalOn = state.settings.fontEnabled !== false && state.settings.enabled !== false;
      if (globalOn) {
        await U.mutate('update-setting', { patch: { fontEnabled: false } });
      } else {
        if (state.settings.enabled === false) await U.mutate('update-setting', { patch: { enabled: true } });
        await U.mutate('update-setting', { patch: { fontEnabled: true } });
      }
      U.toast(globalOn ? 'فونت وزیرمتن خاموش شد' : 'فونت وزیرمتن روشن شد');
      await refresh();
    });

    // حالت ویرایش
    $('btnEdit').addEventListener('click', async () => {
      if (!tabInfo || !tabInfo.supported || !activeTab) return;
      const isOn = (tabInfo.state.domainsOn || []).includes(tabInfo.origin);
      if (!isOn) {
        await U.mutate('set-domain-enabled', { origin: tabInfo.origin, on: true });
      }
      const editing = !!tabInfo.editorActive;
      const msg = editing ? { type: 'pfs:stop-editor' } : { type: 'pfs:show-editor' };
      const res = await sendToTab(activeTab.id, msg);
      if (!res || res.ok === false) {
        U.toast('در این صفحه نمی‌شود حالت ویرایش را اجرا کرد. صفحه را دوباره بارگذاری کن.', true);
      } else {
        // در حالت تب آزمایشی (?tabId=...) پنجره را نبند تا تست بتواند ادامه دهد
        if (!forcedTabId) window.close();
        else await refresh();
      }
    });
  }

  wire();
  refresh();
  // در حالت تب معمولی (popup به‌صورت test tab) با تغییرات به‌روز شو
  chrome.storage.onChanged.addListener((changes, area) => {
    if (area !== 'local') return;
    if (changes[PFS.C.STORAGE.RULES] || changes[PFS.C.STORAGE.SETTINGS] || changes[PFS.C.STORAGE.DOMAINS_OFF] || changes[PFS.C.STORAGE.DOMAINS_ON] || changes[PFS.C.STORAGE.SITE_FONTS]) refresh();
  });
})();
