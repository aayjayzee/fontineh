/* ثابت‌های مشترک بین content script و popup/options */
(function () {
  'use strict';
  if (globalThis.PFS && globalThis.PFS.C) return;

  // 1) عناصری که خودشان و کل زیردرختشان هرگز نباید فونت دستی بگیرند
  const SKIP_DESCENDANTS = [
    'code', 'pre', 'kbd', 'samp', 'var', 'tt',
    'script', 'style', 'noscript', 'template', 'textarea',
    'svg', 'math',
    '[contenteditable="true"]',
    '.monaco-editor', '.CodeMirror', '.cm-editor', '.ace_editor', '.ace_line',
    '.prism-code', '.hljs', '.highlight', '.syntaxhighlighter',
    '.material-icons', '.material-icons-outlined', '.material-symbols-outlined', '.material-symbols-rounded', '.material-symbols-sharp',
    '.fa', '.fas', '.far', '.fab', '.fal', '.fad', '.fa-solid', '.fa-regular', '.fa-brands',
    '.codicon', '.octicon', '.glyphicon', '.iconfont', '.IconFont',
    '[class*="codicon"]', '[class*="octicon"]', '[class*="iconfont"]', '[class*="IconFont"]',
    '[data-icon]', '[data-testid="icon"]'
  ];

  // 2) عناصری که فقط خودشان (نه لزوماً فرزندانشان) مستثنی‌اند — عمدتاً آیکون‌ها
  const SKIP_SELF = [
    '[class*="icon"]', '[class*="Icon"]', '[class*="-icon"]', '[class*="_icon"]',
    '[class*="fa-"]', '[class*="material-icons"]', '[class*="material-symbols"]',
    '[class*="bi-"]', '[class*="ti-"]', '[class*="emoji"]', '[class*="Emoji"]',
    '[class*="flag-icon"]', '[aria-hidden="true"]', 'i[class*="fa"]', 'span[class*="fa"]'
  ];

  const FONT_CATALOG = {
    vazirmatn: {
      key: 'vazirmatn',
      label: 'وزیرمتن',
      family: 'Vazirmatn RD',
      stack: '"Vazirmatn RD", "Vazirmatn", system-ui, -apple-system, "Segoe UI", Roboto, Tahoma, "Noto Sans Arabic", sans-serif',
      faces: [
        { file: 'fonts/Vazirmatn-RD-Medium.ttf', weight: '100 500', label: 'Vazirmatn RD Medium' },
        { file: 'fonts/Vazirmatn-RD-Bold.ttf', weight: '600 900', label: 'Vazirmatn RD Bold' }
      ],
      credit: { name: 'Vazirmatn', url: 'https://github.com/rastikerdar/vazirmatn' }
    },
    dastkhat: {
      key: 'dastkhat',
      label: 'دستخط',
      family: 'Dastkhat Round FaNum',
      stack: '"Dastkhat Round FaNum", "Vazirmatn RD", Tahoma, system-ui, sans-serif',
      faces: [
        { file: 'fonts/DastkhatRoundFaNum-Medium.ttf', weight: '100 500', label: 'Dastkhat Medium' },
        { file: 'fonts/DastkhatRoundFaNum-Bold.ttf', weight: '600 900', label: 'Dastkhat Bold' }
      ],
      credit: { name: 'Dastkhat', url: 'https://github.com/dastyar-io/dastkhat-font' }
    }
  };

  // مقدار ویژه در siteFonts[origin]: سایت فعال است ولی فونت روی آن اعمال نشود
  const FONT_OFF = '__off__';

  const C = {
    PREFIX: '__pfs_',
    FONT_CATALOG,
    FONT_OFF,
    // سازگاری با کد قدیمی
    FONTS: FONT_CATALOG.vazirmatn.faces,
    FAMILY: FONT_CATALOG.vazirmatn.family,
    FONT_STACK: FONT_CATALOG.vazirmatn.stack,
    NOFONT_ATTR: 'data-pfs-nofont',
    SKIP_DESCENDANTS,
    SKIP_SELF,
    // نسخه‌ی رشته‌ای (برای سازگاری)
    SKIP_SELECTOR: SKIP_DESCENDANTS.concat(SKIP_SELF).join(', '),
    STORAGE: {
      SETTINGS: 'pfs:settings',
      RULES: 'pfs:rules',
      DOMAINS_OFF: 'pfs:domainsOff',
      DOMAINS_ON: 'pfs:domainsOn',
      SITE_FONTS: 'pfs:siteFonts'
    },
    DEFAULT_SETTINGS: {
      enabled: true,
      fontEnabled: true,
      fontFamily: 'vazirmatn',
      schema: 1,
      panelPosition: null,
      lastScope: 'page'
    },
    FONT_SIZE: { MIN: 6, MAX: 96, STEP: 1, DEFAULT: 16 },
    LINE_HEIGHT: { MIN: 0.8, MAX: 3, STEP: 0.05, DEFAULT: 1.6 }
  };

  globalThis.PFS = globalThis.PFS || {};
  globalThis.PFS.C = C;
})();
