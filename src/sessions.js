/* تنظیمات صفحه‌ی حالت ویرایش: ذخیره‌ی وضعیت «در حال ویرایش» برای هر تب
   تا اگر صفحه reload شد یا content script دوباره تزریق شد، حالت برگردد
   و در popup هم نمایش داده شود. */
(function () {
  'use strict';
  const PFS = (globalThis.PFS = globalThis.PFS || {});
  const KEY = 'pfs:session';

  function storage() {
    try {
      return chrome.storage.session || chrome.storage.local;
    } catch (e) {
      return chrome.storage.local;
    }
  }

  const sessions = {
    get() {
      return new Promise((resolve) => {
        try {
          storage().get([KEY], (d) => resolve((d && d[KEY]) || {}));
        } catch (e) {
          resolve({});
        }
      });
    },
    async setTab(tabId, data) {
      if (tabId == null) return;
      const all = await sessions.get();
      all[tabId] = Object.assign({}, all[tabId] || {}, data, { at: Date.now() });
      try {
        storage().set({ [KEY]: all }, () => void chrome.runtime.lastError);
      } catch (e) { /* ignore */ }
    },
    async clearTab(tabId) {
      if (tabId == null) return;
      const all = await sessions.get();
      if (all[tabId]) {
        delete all[tabId];
        try {
          storage().set({ [KEY]: all }, () => void chrome.runtime.lastError);
        } catch (e) { /* ignore */ }
      }
    }
  };

  PFS.sessions = sessions;
})();
