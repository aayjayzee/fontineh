/* هوک دنیای MAIN: attachShadow را می‌پچ می‌کند تا ریشه‌های Shadow DOM باز، حتی وقتی
   بعد از لود صفحه ساخته می‌شوند، به content script خبر داده شوند.
   (پچ از دنیای isolated روی اسکریپت‌های صفحه اثر ندارد، پس این فایل جداست.)
   هیچ داده‌ای از صفحه نمی‌خواند/نمی‌فرستد؛ فقط یک رویداد DOM با میزبان ریشه می‌فرستد. */
(function () {
  'use strict';
  try {
    if (window.__pfsShadowHook) return;
    Object.defineProperty(window, '__pfsShadowHook', { value: true, configurable: false });
    var proto = Element.prototype;
    var orig = proto.attachShadow;
    if (typeof orig !== 'function') return;
    proto.attachShadow = function attachShadow(init) {
      var root = orig.apply(this, arguments);
      try {
        if (root && init && init.mode === 'open') {
          // روی خود میزبان dispatch می‌شود تا target در isolated world هم قابل دسترس باشد
          this.dispatchEvent(new CustomEvent('__pfs:shadow-attached', { bubbles: true, composed: true }));
        }
      } catch (e) { /* ignore */ }
      return root;
    };
  } catch (e) { /* ignore */ }
})();
