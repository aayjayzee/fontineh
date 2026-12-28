/* حالت ویرایش: انتخاب المان با کلیک، پنل شناور در Shadow DOM، پیش‌نمایش زنده و ذخیره‌ی خودکار */
(function () {
  'use strict';
  const PFS = (globalThis.PFS = globalThis.PFS || {});
  const C = PFS.C;
  const S = PFS.selector;
  const R = PFS.rules;

  const HOST_ID = C.PREFIX + 'ui';
  const FONT_FAMILY = '"Vazirmatn RD", Tahoma, system-ui, sans-serif';

  const EDIT_CSS = [
    'html { cursor: crosshair !important; }',
    'body, body * { cursor: crosshair !important; }'
  ].join('\n');

  // ---------- CSS پنل ----------
  const PANEL_CSS = `
:host {
  all: initial !important;
  position: fixed !important;
  inset: 0 auto auto 0 !important;
  width: 0 !important;
  height: 0 !important;
  z-index: 2147483647 !important;
  contain: layout style !important;
  pointer-events: none !important;
}
:host, :host * {
  box-sizing: border-box !important;
  font-family: ${FONT_FAMILY} !important;
  -webkit-font-smoothing: antialiased;
}
:host * {
  margin: 0; padding: 0; border: 0; background: none;
  font-size: 13px; line-height: 1.6; color: inherit;
  direction: rtl; text-align: right;
  letter-spacing: normal; text-transform: none;
  text-shadow: none; box-shadow: none; outline: none;
  list-style: none; vertical-align: baseline; white-space: normal;
  transition: none;
}
:host *::before, :host *::after { content: none; }

.layer { position: fixed; inset: 0; pointer-events: none; }

/* ---------- اورلی هاور و انتخاب ---------- */
.hoverbox {
  position: fixed; pointer-events: none; display: none;
  border: 1.5px dashed #4f8cff;
  background: rgba(79, 140, 255, .10);
  border-radius: 3px;
  z-index: 1;
}
.selbox {
  position: fixed; pointer-events: none; display: none;
  border: 2px solid #16c784;
  background: rgba(22, 199, 132, .08);
  border-radius: 3px;
  z-index: 2;
}
.selbox::after {
  content: ''; position: absolute; inset: -4px; border: 1px solid rgba(22,199,132,.5);
  border-radius: 6px;
}
.tag {
  position: fixed; pointer-events: none; display: none;
  max-width: 70vw; overflow: hidden; text-overflow: ellipsis; white-space: nowrap;
  background: #10151f; color: #dfe7f5;
  border: 1px solid #2a3648;
  border-radius: 6px;
  padding: 3px 8px;
  font-size: 11.5px !important; line-height: 1.5 !important;
  direction: ltr; text-align: left;
  z-index: 3;
  font-variant-numeric: tabular-nums;
}
.tag-hover { background: #12305c; border-color: #3b6fbc; color: #e8f1ff; }
.tag-sel { background: #0b3a2c; border-color: #16a97d; color: #ddfff3; }
.tag b { color: #9fd0ff; font-weight: 700 !important; }

/* ---------- کارت شناور حالت ویرایش ---------- */
.chip {
  position: fixed; z-index: 5; pointer-events: auto;
  display: flex; align-items: center; gap: 8px;
  background: #10151f; color: #dfe7f5;
  border: 1px solid #2a3648; border-radius: 999px;
  padding: 6px 8px 6px 6px;
  box-shadow: 0 10px 30px rgba(0,0,0,.45);
  direction: rtl;
  font-size: 12.5px !important;
}
.chip .dot { width: 8px; height: 8px; border-radius: 50%; background: #16c784; box-shadow: 0 0 0 3px rgba(22,199,132,.18); flex: 0 0 auto; }
.chip .lbl { white-space: nowrap; padding-inline-end: 4px; }
.chip kbd {
  font: inherit !important; font-size: 11px !important;
  background: #1b2331; border: 1px solid #2e3b50; border-radius: 5px;
  padding: 1px 5px; color: #9fb2cc; direction: ltr;
}

/* ---------- پنل ---------- */
.panel {
  position: fixed; z-index: 6; pointer-events: auto;
  width: 330px; max-height: min(78vh, 640px);
  display: flex; flex-direction: column;
  background: #0d1219;
  border: 1px solid #253044;
  border-radius: 14px;
  box-shadow: 0 22px 60px rgba(0,0,0,.55), 0 2px 0 rgba(255,255,255,.03) inset;
  color: #dbe4f2;
  overflow: hidden;
  direction: rtl;
}
.panel[hidden] { display: none !important; }

.p-head {
  display: flex; align-items: center; gap: 8px;
  padding: 9px 10px 9px 8px;
  background: linear-gradient(180deg, #141d29, #101823);
  border-bottom: 1px solid #22303f;
  cursor: grab;
  user-select: none;
}
.p-head.dragging { cursor: grabbing; }
.p-title { font-size: 13px !important; font-weight: 700 !important; color: #eaf1fb; flex: 1 1 auto; display: flex; align-items: center; gap: 7px; }
.p-title svg { width: 15px; height: 15px; color: #7fb2ff; flex: 0 0 auto; }
.p-title .sub { font-weight: 400 !important; font-size: 11px !important; color: #7f92ab; margin-inline-start: auto; }

.iconbtn {
  pointer-events: auto; display: inline-flex; align-items: center; justify-content: center;
  width: 26px; height: 26px; border-radius: 8px;
  color: #9fb2cc; background: #172131; border: 1px solid #26364b;
  cursor: pointer; flex: 0 0 auto;
}
.iconbtn:hover { background: #1e2b3e; color: #eaf1fb; }
.iconbtn:active { transform: translateY(1px); }
.iconbtn svg { width: 15px; height: 15px; }
.iconbtn[disabled] { opacity: .35; cursor: default; }

.p-body { padding: 10px; overflow-y: auto; overscroll-behavior: contain; display: flex; flex-direction: column; gap: 10px; }
.p-body::-webkit-scrollbar { width: 8px; }
.p-body::-webkit-scrollbar-thumb { background: #26364b; border-radius: 8px; }
.p-body::-webkit-scrollbar-track { background: transparent; }

.card { background: #111926; border: 1px solid #1e2a3a; border-radius: 10px; padding: 9px 10px; }
.card.warn { border-color: #4a3a16; background: #1a1610; color: #e0c48a; }

.sect-title { display: flex; align-items: center; gap: 6px; font-size: 11.5px !important; color: #8ea3bd; margin-bottom: 7px !important; font-weight: 700 !important; }
.sect-title svg { width: 14px; height: 14px; color: #6f8bb0; }
.sect-title .reset { margin-inline-start: auto; color: #6d7f97; cursor: pointer; font-size: 10.5px !important; border: 1px solid #263146; border-radius: 6px; padding: 0 6px; }
.sect-title .reset:hover { color: #cfe0f5; border-color: #3a4d68; }

/* انتخاب المان */
.sel-info { display: flex; flex-direction: column; gap: 6px; }
.sel-name {
  font-size: 12.5px !important; color: #cfe0f5; direction: ltr; text-align: left;
  overflow: hidden; text-overflow: ellipsis; white-space: nowrap;
  padding: 3px 7px; background: #0c1420; border: 1px solid #1d2937; border-radius: 7px;
}
.sel-meta { display: flex; gap: 6px; flex-wrap: wrap; font-size: 11px !important; color: #7f92ab; }
.sel-meta span { background: #0c1420; border: 1px solid #1d2937; border-radius: 6px; padding: 1px 6px; direction: ltr; }
.bc { display: flex; flex-wrap: wrap; gap: 3px; align-items: center; direction: ltr; }
.bc button {
  font: inherit !important; font-size: 11px !important; direction: ltr;
  color: #9fb2cc; background: #0f1826; border: 1px solid #1e2b3c; border-radius: 6px;
  padding: 1px 6px; cursor: pointer; max-width: 110px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap;
}
.bc button:hover { color: #eaf1fb; border-color: #3a4d68; }
.bc button.cur { color: #0d1219; background: #16c784; border-color: #16c784; font-weight: 700 !important; }
.bc .sep { color: #4a5c75; font-size: 10px; }

.nav-row { display: flex; gap: 6px; }
.nav-row .btn { flex: 1 1 0; }

/* دکمه ها */
.btn {
  pointer-events: auto; display: inline-flex; align-items: center; justify-content: center; gap: 6px;
  font: inherit !important; font-size: 12px !important;
  height: 30px; padding: 0 10px;
  background: #172131; color: #d7e3f4;
  border: 1px solid #26364b; border-radius: 8px;
  cursor: pointer; white-space: nowrap;
}
.btn:hover { background: #1e2b3e; border-color: #35485f; }
.btn:active { transform: translateY(1px); }
.btn svg { width: 14px; height: 14px; }
.btn.primary { background: #16a97d; border-color: #16a97d; color: #04140f; font-weight: 700 !important; }
.btn.primary:hover { background: #18bd8b; border-color: #18bd8b; }
.btn.danger { color: #ffb4b4; border-color: #4a2630; background: #1c1218; }
.btn.danger:hover { background: #2a1720; border-color: #6a3340; color: #ffd0d0; }
.btn.ghost { background: transparent; }
.btn[disabled] { opacity: .4; cursor: default; }

/* اسلایدر */
.slider-row { display: flex; align-items: center; gap: 8px; }
input[type="range"] {
  -webkit-appearance: none !important; appearance: none !important;
  flex: 1 1 auto; height: 22px; background: transparent; cursor: pointer; direction: ltr;
}
input[type="range"]::-webkit-slider-runnable-track {
  height: 4px; border-radius: 4px;
  background: linear-gradient(90deg, #2f7cf6 var(--fill, 30%), #223044 var(--fill, 30%));
}
input[type="range"]::-webkit-slider-thumb {
  -webkit-appearance: none !important;
  width: 15px; height: 15px; margin-top: -5.5px;
  border-radius: 50%; background: #eaf1fb; border: 1px solid #0b1119;
  box-shadow: 0 1px 4px rgba(0,0,0,.5);
}
input[type="number"] {
  width: 62px; height: 28px; text-align: center;
  background: #0c1420; color: #eaf1fb;
  border: 1px solid #26364b; border-radius: 7px;
  font: inherit !important; font-size: 12.5px !important;
  direction: ltr;
  -moz-appearance: textfield;
}
input[type="number"]::-webkit-outer-spin-button,
input[type="number"]::-webkit-inner-spin-button { -webkit-appearance: none; margin: 0; }
input[type="number"]:focus { border-color: #2f7cf6; }

.stepbtn { width: 28px; height: 28px; padding: 0; }

/* سگمنت */
.seg { display: flex; gap: 4px; background: #0c1420; border: 1px solid #1d2937; border-radius: 9px; padding: 3px; }
.seg button {
  flex: 1 1 0; font: inherit !important; font-size: 11.5px !important;
  height: 26px; border-radius: 6px; cursor: pointer; color: #93a6bf;
  background: transparent; border: 1px solid transparent; padding: 0 4px;
  display: inline-flex; align-items: center; justify-content: center; gap: 4px; white-space: nowrap;
}
.seg button:hover { color: #d7e3f4; background: #131e2c; }
.seg button.on { background: #22374f; color: #eaf1fb; border-color: #34506f; font-weight: 700 !important; }
.seg button svg { width: 14px; height: 14px; }

/* سوییچ */
.row { display: flex; align-items: center; gap: 8px; }
.row .grow { flex: 1 1 auto; }
.row .hint { font-size: 10.5px !important; color: #6d7f97; }
.switch {
  position: relative; width: 38px; height: 21px; border-radius: 999px;
  background: #223044; border: 1px solid #2c3d53; cursor: pointer; flex: 0 0 auto;
  transition: background .15s ease;
}
.switch .knob {
  position: absolute; top: 2px; left: 2px; width: 15px; height: 15px; border-radius: 50%;
  background: #8fa3bd; transition: transform .15s ease, background .15s ease;
}
.switch.on { background: #16a97d; border-color: #16a97d; }
.switch.on .knob { transform: translateX(17px); background: #04140f; }
.switch[aria-disabled="true"] { opacity: .45; cursor: default; }

/* هشدار انتخابگر */
.unique-ok { color: #78d9b4; }
.unique-bad { color: #ffb4b4; }

/* فوتر */
.p-foot {
  display: flex; flex-direction: column; gap: 7px;
  padding: 9px 10px 10px; border-top: 1px solid #1c2735; background: #0b1017;
}
.scope-row { display: flex; align-items: center; gap: 6px; }
.scope-row .lbl { font-size: 11px !important; color: #8ea3bd; flex: 0 0 auto; }
.foot-btns { display: flex; gap: 6px; flex-wrap: wrap; }
.foot-btns .btn { flex: 1 1 0; min-width: 92px; }

/* توست */
.toast {
  position: fixed; z-index: 7; pointer-events: none;
  left: 50%; transform: translateX(-50%) translateY(8px);
  bottom: 26px; opacity: 0;
  background: #0f1a12; color: #c9ffdf;
  border: 1px solid #1e6b4a; border-radius: 9px;
  padding: 7px 14px; font-size: 12px !important;
  box-shadow: 0 10px 30px rgba(0,0,0,.5);
  transition: opacity .18s ease, transform .18s ease;
  max-width: 80vw;
}
.toast.show { opacity: 1; transform: translateX(-50%) translateY(0); }
.toast.err { background: #1c1013; color: #ffd2d2; border-color: #7a2b34; }
`;

  // ---------- وضعیت ----------
  const St = {
    active: false,
    host: null,
    root: null,
    ui: {},          // ارجاع به گره‌های UI
    el: null,        // المان انتخاب‌شده
    sel: null,       // اطلاعات انتخابگر
    rootNode: null,  // ریشه‌ی المان (document یا ShadowRoot)
    draft: emptyDraft(),
    similar: false,
    scope: 'page',
    history: [],
    marks: new Set(),
    previewSheets: new Map(),
    editStyleEl: null,
    rafId: 0,
    hoverRaf: 0,
    saveTimer: 0,
    busy: false
  };

  function emptyDraft() {
    return { fontSize: null, lineHeight: null, direction: null, textAlign: null, noFont: false, hidden: false };
  }

  function draftHasProps(d) {
    return d.fontSize != null || d.lineHeight != null || d.direction != null || d.textAlign != null || !!d.noFont || !!d.hidden;
  }

  // ---------- کمکی DOM ----------
  function h(tag, attrs, children) {
    const el = document.createElement(tag);
    if (attrs) {
      for (const k in attrs) {
        const v = attrs[k];
        if (v == null) continue;
        if (k === 'class') el.className = v;
        else if (k === 'text') el.textContent = v;
        else if (k === 'html') el.innerHTML = v;
        else if (k.startsWith('on') && typeof v === 'function') el.addEventListener(k.slice(2).toLowerCase(), v);
        else if (k === 'style') el.setAttribute('style', v);
        else el.setAttribute(k, v);
      }
    }
    if (children) {
      for (const c of [].concat(children)) {
        if (c == null || c === false) continue;
        el.appendChild(typeof c === 'string' ? document.createTextNode(c) : c);
      }
    }
    return el;
  }

  function icon(name, cls) {
    const span = document.createElement('span');
    span.setAttribute('data-icon', name);
    span.innerHTML = PFS.icons[name] || '';
    if (cls) span.className = cls;
    span.style.display = 'inline-flex';
    span.style.alignItems = 'center';
    return span;
  }

  // ---------- ساخت UI ----------
  function mount() {
    if (St.host && St.host.isConnected) return;
    const host = document.createElement('div');
    host.id = HOST_ID;
    host.setAttribute('data-pfs-ui', '1');
    host.setAttribute('aria-hidden', 'false');
    const root = host.attachShadow({ mode: 'open' });
    const style = document.createElement('style');
    style.textContent = PANEL_CSS;
    root.appendChild(style);

    const layer = h('div', { class: 'layer' });
    const hoverBox = h('div', { class: 'hoverbox' });
    const selBox = h('div', { class: 'selbox' });
    const hoverTag = h('div', { class: 'tag tag-hover' });
    const selTag = h('div', { class: 'tag tag-sel' });
    layer.append(hoverBox, selBox, hoverTag, selTag);

    const chip = h('div', { class: 'chip', hidden: '' });
    chip.append(h('span', { class: 'dot' }), h('span', { class: 'lbl', text: 'حالت ویرایش فعال' }), h('kbd', { text: 'Esc' }), h('span', { class: 'lbl', text: 'خروج' }));

    const panel = buildPanel();
    const toast = h('div', { class: 'toast' });

    root.append(layer, chip, panel.el, toast);
    (document.body || document.documentElement).appendChild(host);

    St.host = host;
    St.root = root;
    St.ui = { layer, hoverBox, selBox, hoverTag, selTag, chip, panel: panel.el, toast, panelApi: panel.api };
    positionChip();
    document.fonts && PFS.font.loadFaces().catch(() => {});
  }

  function unmount() {
    if (St.host) {
      try { St.host.remove(); } catch (e) { /* ignore */ }
    }
    St.host = null;
    St.root = null;
    St.ui = {};
  }

  // ---------- پنل ----------
  function buildPanel() {
    const sizeNum = h('input', { type: 'number', min: C.FONT_SIZE.MIN, max: C.FONT_SIZE.MAX, step: 1, value: C.FONT_SIZE.DEFAULT, 'aria-label': 'اندازه فونت' });
    const sizeRange = h('input', { type: 'range', min: C.FONT_SIZE.MIN, max: C.FONT_SIZE.MAX, step: C.FONT_SIZE.STEP, value: C.FONT_SIZE.DEFAULT, 'aria-label': 'اسلایدر اندازه فونت' });
    const lhRange = h('input', { type: 'range', min: C.LINE_HEIGHT.MIN, max: C.LINE_HEIGHT.MAX, step: C.LINE_HEIGHT.STEP, value: C.LINE_HEIGHT.DEFAULT, 'aria-label': 'اسلایدر ارتفاع خط' });
    const lhNum = h('input', { type: 'number', min: C.LINE_HEIGHT.MIN, max: C.LINE_HEIGHT.MAX, step: C.LINE_HEIGHT.STEP, value: C.LINE_HEIGHT.DEFAULT, 'aria-label': 'ارتفاع خط' });

    const dirSeg = h('div', { class: 'seg', role: 'group', 'aria-label': 'جهت متن' });
    const dirBtns = {
      auto: h('button', { type: 'button', 'data-v': 'auto', text: 'پیش‌فرض' }),
      rtl: h('button', { type: 'button', 'data-v': 'rtl' }, [icon('direction'), 'راست‌چین']),
      ltr: h('button', { type: 'button', 'data-v': 'ltr' }, [icon('direction'), 'چپ‌چین'])
    };
    dirSeg.append(dirBtns.auto, dirBtns.rtl, dirBtns.ltr);

    const alignSeg = h('div', { class: 'seg', role: 'group', 'aria-label': 'تراز متن' });
    const alignBtns = {
      auto: h('button', { type: 'button', 'data-v': 'auto', text: 'پیش‌فرض' }),
      right: h('button', { type: 'button', 'data-v': 'right' }, icon('alignRight')),
      center: h('button', { type: 'button', 'data-v': 'center' }, icon('alignCenter')),
      left: h('button', { type: 'button', 'data-v': 'left' }, icon('alignLeft')),
      justify: h('button', { type: 'button', 'data-v': 'justify' }, icon('alignJustify'))
    };
    alignSeg.append(alignBtns.auto, alignBtns.right, alignBtns.center, alignBtns.left, alignBtns.justify);

    const fontSwitch = h('div', { class: 'switch on', role: 'switch', tabindex: '0', 'aria-checked': 'true', 'aria-label': 'فونت فارسی این المان' }, h('div', { class: 'knob' }));
    const hideSwitch = h('div', { class: 'switch', role: 'switch', tabindex: '0', 'aria-checked': 'false', 'aria-label': 'مخفی کردن المان' }, h('div', { class: 'knob' }));
    const simSwitch = h('div', { class: 'switch', role: 'switch', tabindex: '0', 'aria-checked': 'false', 'aria-label': 'اعمال روی همه‌ی المان‌های مشابه' }, h('div', { class: 'knob' }));

    const selName = h('div', { class: 'sel-name', text: '—' });
    const selMeta = h('div', { class: 'sel-meta' });
    const bcWrap = h('div', { class: 'bc' });
    const upBtn = h('button', { type: 'button', class: 'btn', title: 'المان والد' }, [icon('chevronUp'), 'والد']);
    const downBtn = h('button', { type: 'button', class: 'btn', title: 'اولین فرزند' }, [icon('chevronRight'), 'فرزند']);
    const simHint = h('div', { class: 'hint', text: '' });

    const scopeSeg = h('div', { class: 'seg', role: 'group', 'aria-label': 'محدوده‌ی اعمال' });
    const scopeBtns = {
      page: h('button', { type: 'button', 'data-v': 'page', text: 'همین صفحه' }),
      domain: h('button', { type: 'button', 'data-v': 'domain', text: 'کل دامنه' })
    };
    scopeSeg.append(scopeBtns.page, scopeBtns.domain);

    const statusEl = h('div', { class: 'hint', text: '' });
    const undoBtn = h('button', { type: 'button', class: 'btn', title: 'بازگردانی آخرین تغییر' }, [icon('undo'), 'بازگردانی']);
    const delElBtn = h('button', { type: 'button', class: 'btn danger', title: 'حذف استایل این المان' }, [icon('trash'), 'حذف این المان']);
    const delPageBtn = h('button', { type: 'button', class: 'btn danger', title: 'حذف همه‌ی استایل‌های این صفحه' }, [icon('trash'), 'حذف همه‌ی صفحه']);
    const closeBtn = h('button', { type: 'button', class: 'iconbtn', title: 'بستن پنل' }, icon('close'));

    const head = h('div', { class: 'p-head' }, [
      h('div', { class: 'p-title' }, [icon('font'), 'ویرایش استایل المان', h('span', { class: 'sub', text: '' })]),
      closeBtn
    ]);

    const body = h('div', { class: 'p-body' }, [
      // انتخاب المان
      h('div', { class: 'card' }, [
        h('div', { class: 'sect-title' }, [icon('cursor'), 'المان انتخاب‌شده']),
        h('div', { class: 'sel-info' }, [selName, selMeta, bcWrap]),
        h('div', { class: 'nav-row', style: 'margin-top:7px' }, [upBtn, downBtn])
      ]),
      // فونت
      h('div', { class: 'card' }, [
        h('div', { class: 'sect-title' }, [icon('type'), 'اندازه‌ی فونت',
          h('span', { class: 'reset', 'data-reset': 'fontSize', text: 'بازنشانی' })]),
        h('div', { class: 'slider-row' }, [
          h('button', { type: 'button', class: 'iconbtn stepbtn', 'data-step': 'fontSize', 'data-dir': '-1', title: 'کوچک‌تر' }, icon('minus')),
          sizeRange,
          h('button', { type: 'button', class: 'iconbtn stepbtn', 'data-step': 'fontSize', 'data-dir': '1', title: 'بزرگ‌تر' }, icon('plus')),
          sizeNum
        ])
      ]),
      // ارتفاع خط
      h('div', { class: 'card' }, [
        h('div', { class: 'sect-title' }, [icon('lineHeight'), 'ارتفاع خط',
          h('span', { class: 'reset', 'data-reset': 'lineHeight', text: 'بازنشانی' })]),
        h('div', { class: 'slider-row' }, [lhRange, lhNum])
      ]),
      // جهت
      h('div', { class: 'card' }, [
        h('div', { class: 'sect-title' }, [icon('direction'), 'جهت متن']),
        dirSeg,
        h('div', { class: 'sect-title', style: 'margin-top:9px' }, [icon('alignRight'), 'تراز متن']),
        alignSeg
      ]),
      // رفتار
      h('div', { class: 'card' }, [
        h('div', { class: 'sect-title' }, [icon('save'), 'رفتار']),
        h('div', { class: 'row', style: 'margin-bottom:8px' }, [
          h('div', { class: 'grow' }, [h('div', { text: 'فونت فارسی برای این المان' }), h('div', { class: 'hint', text: 'خاموش = فونت اصلی سایت' })]),
          fontSwitch
        ]),
        h('div', { class: 'row', style: 'margin-bottom:8px' }, [
          h('div', { class: 'grow' }, [h('div', { text: 'اعمال روی همه‌ی المان‌های مشابه' })]),
          simSwitch
        ]),
        simHint,
        h('div', { class: 'row' }, [
          h('div', { class: 'grow' }, [h('div', { text: 'مخفی کردن این المان' })]),
          hideSwitch
        ])
      ])
    ]);

    const foot = h('div', { class: 'p-foot' }, [
      h('div', { class: 'scope-row' }, [h('span', { class: 'lbl', text: 'اعمال روی:' }), scopeSeg]),
      statusEl,
      h('div', { class: 'foot-btns' }, [undoBtn, delElBtn, delPageBtn])
    ]);

    const el = h('div', { class: 'panel', hidden: '' }, [head, body, foot]);

    const api = {
      el,
      head,
      body,
      sizeNum,
      sizeRange,
      lhRange,
      lhNum,
      dirBtns,
      alignBtns,
      fontSwitch,
      hideSwitch,
      simSwitch,
      simHint,
      selName,
      selMeta,
      bcWrap,
      upBtn,
      downBtn,
      scopeBtns,
      statusEl,
      undoBtn,
      delElBtn,
      delPageBtn,
      closeBtn
    };
    wirePanel(api);
    return { el, api };
  }

  // ---------- اتصال رویدادهای پنل ----------
  function wirePanel(p) {
    // اندازه فونت
    const applySize = (val, fromRange) => {
      let v = Math.round(Number(val));
      if (!isFinite(v)) return;
      v = Math.min(C.FONT_SIZE.MAX, Math.max(C.FONT_SIZE.MIN, v));
      const changed = St.draft.fontSize !== v;
      if (changed) pushHistory(); // فقط وقتی مقدار واقعاً عوض شد (input+change تکراری تاریخچه را پر نکند)
      St.draft.fontSize = v;
      if (!fromRange) p.sizeRange.value = String(v);
      p.sizeNum.value = String(v);
      updateSliderFill(p.sizeRange);
      preview();
      if (changed) scheduleSave();
    };
    p.sizeRange.addEventListener('input', () => applySize(p.sizeRange.value, true));
    p.sizeRange.addEventListener('change', () => applySize(p.sizeRange.value, true));
    p.sizeNum.addEventListener('change', () => applySize(p.sizeNum.value, false));
    p.sizeNum.addEventListener('input', () => {
      const v = Number(p.sizeNum.value);
      if (isFinite(v) && v >= C.FONT_SIZE.MIN && v <= C.FONT_SIZE.MAX) {
        St.draft.fontSize = Math.round(v);
        p.sizeRange.value = String(Math.round(v));
        updateSliderFill(p.sizeRange);
        preview();
        scheduleSave();
      }
    });
    p.sizeNum.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') p.sizeNum.blur();
      e.stopPropagation();
    });

    // ارتفاع خط
    const applyLh = (val, fromRange) => {
      let v = Number(val);
      if (!isFinite(v)) return;
      v = Math.min(C.LINE_HEIGHT.MAX, Math.max(C.LINE_HEIGHT.MIN, v));
      v = Math.round(v * 100) / 100;
      const changed = St.draft.lineHeight !== v;
      if (changed) pushHistory();
      St.draft.lineHeight = v;
      if (!fromRange) p.lhRange.value = String(v);
      p.lhNum.value = String(v);
      updateSliderFill(p.lhRange);
      preview();
      if (changed) scheduleSave();
    };
    p.lhRange.addEventListener('input', () => applyLh(p.lhRange.value, true));
    p.lhNum.addEventListener('change', () => applyLh(p.lhNum.value, false));
    p.lhNum.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') p.lhNum.blur();
      e.stopPropagation();
    });

    // دکمه های +/- اندازه
    p.el.addEventListener('click', (e) => {
      const st = e.target.closest && e.target.closest('[data-step]');
      if (st) {
        const step = Number(st.getAttribute('data-dir'));
        const cur = Number(St.draft.fontSize != null ? St.draft.fontSize : p.sizeNum.value) || C.FONT_SIZE.DEFAULT;
        applySize(cur + step * 1, false);
        return;
      }
      const rs = e.target.closest && e.target.closest('[data-reset]');
      if (rs) {
        const key = rs.getAttribute('data-reset');
        pushHistory();
        if (key === 'fontSize') {
          St.draft.fontSize = null;
          resetSizeControls();
        } else if (key === 'lineHeight') {
          St.draft.lineHeight = null;
          resetLhControls();
        }
        preview();
        scheduleSave();
      }
    });

    // جهت
    for (const [k, btn] of Object.entries(p.dirBtns)) {
      btn.addEventListener('click', () => {
        const nv = k === 'auto' ? null : k;
        if (St.draft.direction === nv) return;
        pushHistory();
        St.draft.direction = nv;
        syncDirUI();
        preview();
        scheduleSave();
      });
    }
    // تراز
    for (const [k, btn] of Object.entries(p.alignBtns)) {
      btn.addEventListener('click', () => {
        const nv = k === 'auto' ? null : k;
        if (St.draft.textAlign === nv) return;
        pushHistory();
        St.draft.textAlign = nv;
        syncAlignUI();
        preview();
        scheduleSave();
      });
    }

    // سوییچ فونت
    toggleSwitch(p.fontSwitch, () => {
      pushHistory();
      St.draft.noFont = !St.draft.noFont;
      setSwitch(p.fontSwitch, !St.draft.noFont);
      preview();
      scheduleSave();
    });
    // سوییچ مشابه
    toggleSwitch(p.simSwitch, () => {
      if (p.simSwitch.getAttribute('aria-disabled') === 'true') return;
      pushHistory();
      St.similar = !St.similar;
      setSwitch(p.simSwitch, St.similar);
      preview();
      scheduleSave();
    });
    // سوییچ مخفی
    toggleSwitch(p.hideSwitch, () => {
      pushHistory();
      St.draft.hidden = !St.draft.hidden;
      setSwitch(p.hideSwitch, St.draft.hidden);
      preview();
      scheduleSave();
    });

    // ناوبری
    p.upBtn.addEventListener('click', () => {
      const pEl = St.el && St.el.parentElement;
      if (pEl && pEl !== document.documentElement) select(pEl, { keepPanel: true });
    });
    p.downBtn.addEventListener('click', () => {
      const c = St.el && St.el.firstElementChild;
      if (c) select(c, { keepPanel: true });
    });

    // محدوده
    for (const [k, btn] of Object.entries(p.scopeBtns)) {
      btn.addEventListener('click', () => {
        St.scope = k;
        syncScopeUI();
        scheduleSave(0);
      });
    }

    // فوتر
    p.undoBtn.addEventListener('click', undo);
    p.delElBtn.addEventListener('click', deleteThisElement);
    p.delPageBtn.addEventListener('click', deletePageRules);
    p.closeBtn.addEventListener('click', () => {
      // بستن پنل = خروج از حالت ویرایش
      PFS.editor.stop();
    });

    // کشیدن پنل
    makeDraggable(p.el, p.head);
    // جلوگیری از نفوذ کلیدها به صفحه
    p.el.addEventListener('keydown', (e) => e.stopPropagation());
    p.el.addEventListener('keyup', (e) => e.stopPropagation());
  }

  function toggleSwitch(el, fn) {
    el.addEventListener('click', fn);
    el.addEventListener('keydown', (e) => {
      if (e.key === ' ' || e.key === 'Enter') {
        e.preventDefault();
        fn();
      }
    });
  }

  function setSwitch(el, on) {
    el.classList.toggle('on', !!on);
    el.setAttribute('aria-checked', on ? 'true' : 'false');
  }

  function updateSliderFill(range) {
    const min = Number(range.min) || 0;
    const max = Number(range.max) || 100;
    const v = Number(range.value) || 0;
    const pct = max > min ? ((v - min) / (max - min)) * 100 : 0;
    range.style.setProperty('--fill', pct.toFixed(1) + '%');
  }

  // ---------- کشیدن پنل ----------
  function makeDraggable(panel, handle) {
    let sx = 0, sy = 0, ox = 0, oy = 0, dragging = false;

    handle.addEventListener('mousedown', (e) => {
      if (e.target.closest && e.target.closest('.iconbtn')) return;
      const r = panel.getBoundingClientRect();
      dragging = true;
      sx = e.clientX; sy = e.clientY; ox = r.left; oy = r.top;
      handle.classList.add('dragging');
      panel.style.willChange = 'left, top';
      e.preventDefault();
    });

    const move = (e) => {
      if (!dragging) return;
      const r = panel.getBoundingClientRect();
      const w = r.width, h = r.height;
      let nx = ox + (e.clientX - sx);
      let ny = oy + (e.clientY - sy);
      nx = Math.min(window.innerWidth - w - 4, Math.max(4, nx));
      ny = Math.min(window.innerHeight - Math.min(h, 40) - 4, Math.max(4, ny));
      panel.style.left = nx + 'px';
      panel.style.top = ny + 'px';
      panel.style.bottom = 'auto';
    };
    const up = () => {
      if (!dragging) return;
      dragging = false;
      handle.classList.remove('dragging');
      panel.style.willChange = '';
      const r = panel.getBoundingClientRect();
      persistPanelPos({ left: Math.round(r.left), top: Math.round(r.top) });
    };
    window.addEventListener('mousemove', move, true);
    window.addEventListener('mouseup', up, true);
    St.cleanupDrag = () => {
      window.removeEventListener('mousemove', move, true);
      window.removeEventListener('mouseup', up, true);
    };
  }

  let posTimer = 0;
  function persistPanelPos(pos) {
    clearTimeout(posTimer);
    posTimer = setTimeout(() => {
      PFS.bus.mutate('update-setting', { patch: { panelPosition: pos } }).catch(() => {});
    }, 400);
  }

  function positionChip() {
    const chip = St.ui.chip;
    if (!chip) return;
    chip.style.left = '14px';
    chip.style.top = '14px';
  }

  function placePanel() {
    const panel = St.ui.panel;
    if (!panel) return;
    const pos = PFS.store.settings && PFS.store.settings.panelPosition;
    const w = 330;
    const margin = 14;
    if (pos && isFinite(pos.left) && isFinite(pos.top)) {
      panel.style.left = Math.min(Math.max(4, pos.left), Math.max(4, window.innerWidth - w - 4)) + 'px';
      panel.style.top = Math.min(Math.max(4, pos.top), Math.max(4, window.innerHeight - 120)) + 'px';
      panel.style.bottom = 'auto';
    } else {
      panel.style.left = Math.max(margin, window.innerWidth - w - margin) + 'px';
      panel.style.top = margin + 'px';
      panel.style.bottom = 'auto';
    }
  }

  // ---------- اورلی ----------
  function rectInfo(el) {
    const r = el.getBoundingClientRect();
    return { left: r.left, top: r.top, width: r.width, height: r.height };
  }

  function drawBox(box, tag, el, kind) {
    if (!el) {
      box.style.display = 'none';
      tag.style.display = 'none';
      return;
    }
    const r = rectInfo(el);
    box.style.display = 'block';
    box.style.left = r.left + 'px';
    box.style.top = r.top + 'px';
    box.style.width = Math.max(1, r.width) + 'px';
    box.style.height = Math.max(1, r.height) + 'px';

    const name = S.describeElement(el);
    tag.innerHTML = '';
    const b = document.createElement('b');
    b.textContent = el.localName;
    tag.append(b);
    tag.append(document.createTextNode('  ' + Math.round(r.width) + '×' + Math.round(r.height) + (el.id ? '' : '') + (kind === 'sel' ? '  ✔' : '')));
    if (name !== el.localName) {
      const small = document.createElement('span');
      small.style.color = kind === 'sel' ? '#7fe3bf' : '#8fb6ea';
      small.style.marginLeft = '6px';
      small.textContent = name;
      tag.append(small);
    }
    tag.style.display = 'block';
    const tagH = 24;
    let ty = r.top - tagH - 4;
    if (ty < 2) ty = Math.min(window.innerHeight - tagH - 2, r.top + r.height + 4);
    let tx = Math.min(Math.max(2, r.left), Math.max(2, window.innerWidth - 260));
    tag.style.left = tx + 'px';
    tag.style.top = ty + 'px';
  }

  let hoveredEl = null;
  function setHover(el) {
    if (el === hoveredEl) return;
    hoveredEl = el;
    if (!St.ui.hoverBox) return;
    if (!el || el === St.el || el === St.host || (St.host && St.host.contains(el))) {
      St.ui.hoverBox.style.display = 'none';
      St.ui.hoverTag.style.display = 'none';
    } else {
      drawBox(St.ui.hoverBox, St.ui.hoverTag, el, 'hover');
    }
  }

  function refreshOverlays() {
    if (St.el) drawBox(St.ui.selBox, St.ui.selTag, St.el, 'sel');
    if (hoveredEl) drawBox(St.ui.hoverBox, St.ui.hoverTag, hoveredEl, 'hover');
  }

  // ---------- محاسبه‌ی انتخابگر ----------
  function computeSelection(el) {
    const rootNode = el.getRootNode();
    const info = S.findStableSelector(el, rootNode);
    // زنجیره‌ی shadow hostها (از بیرونی به درونی)
    const rootChain = [];
    let node = el;
    let rn = rootNode;
    let guard = 0;
    while (rn && rn.nodeType === 11 && rn.host && guard++ < 12) {
      const host = rn.host;
      const hostInfo = S.findStableSelector(host, host.getRootNode());
      rootChain.unshift(hostInfo.selector);
      node = host;
      rn = host.getRootNode();
    }
    return {
      selector: info.selector,
      strategy: info.strategy,
      unique: info.unique,
      classSignature: info.classSignature,
      rootChain,
      count: rootNode === document ? -1 : 0
    };
  }

  // ---------- انتخاب ----------
  function select(el, opts) {
    if (!el || el.nodeType !== 1) return;
    if (el === St.host) return;
    opts = opts || {};
    clearPreviewMarks();
    St.el = el;
    St.rootNode = el.getRootNode();
    St.sel = computeSelection(el);
    St.draft = emptyDraft();
    St.history = [];
    hoveredEl = null;
    dbg({ op: 'selected', el: el.localName + (el.id ? '#' + el.id : ''), sel: St.sel && St.sel.selector });

    // بارگذاری قانون موجود
    const existing = findExistingTarget(St.sel.selector, St.sel.rootChain);
    if (existing) {
      St.draft = Object.assign(emptyDraft(), existing.props || {});
      St.similar = !!existing.similar;
      if (existing.rule) St.scope = existing.rule.scope;
    } else {
      // پیش‌فرض: اگر کلاس معنادار دارد، روی کلاس/المان‌های مشابه اعمال شود (نه فقط یک المنت)
      St.similar = !!(St.sel && St.sel.classSignature);
      St.scope = (PFS.store.settings && PFS.store.settings.lastScope) || 'page';
    }

    const p = St.ui.panel;
    if (p) p.hidden = false;
    placePanel();
    syncAllUI();
    preview();
    // اورلی انتخاب
    refreshOverlays();
    St.ui.hoverBox.style.display = 'none';
    St.ui.hoverTag.style.display = 'none';
    if (opts.keepPanel && p) p.hidden = false;
  }

  function deselect() {
    dbg({ op: 'deselect' });
    clearPreviewMarks();
    St.el = null;
    St.sel = null;
    St.rootNode = null;
    St.draft = emptyDraft();
    St.history = [];
    if (St.ui.selBox) {
      St.ui.selBox.style.display = 'none';
      St.ui.selTag.style.display = 'none';
    }
    if (St.ui.panel) St.ui.panel.hidden = true;
    clearTimeout(St.saveTimer);
    // اگر فوکوس داخل پنل shadow DOM مانده، برگردان تا کلیدهای بعدی به صفحه برسند
    try {
      const ae = document.activeElement;
      if (ae === St.host || (St.host && St.host.contains && St.host.contains(ae))) {
        (document.body || document.documentElement).focus();
      }
    } catch (e) { /* ignore */ }
  }

  function findExistingTarget(selector, rootChain) {
    const ctx = PFS.store.ctx;
    const chainKey = (rootChain || []).join('>');
    for (const rule of PFS.store.rules || []) {
      if (!R.ruleApplies(rule, ctx)) continue;
      for (const t of rule.targets || []) {
        if (t.selector !== selector) continue;
        if ((t.rootChain || []).join('>') !== chainKey) continue;
        return { rule, target: t, props: t.props };
      }
    }
    return null;
  }

  // ---------- همگام‌سازی UI ----------
  function syncAllUI() {
    const p = St.ui.panelApi;
    if (!p) return;
    const d = St.draft;

    // نام و اطلاعات
    p.selName.textContent = St.sel ? St.sel.selector : '—';
    p.selName.title = St.sel ? St.sel.selector + '\nروش: ' + St.sel.strategy : '';

    p.selMeta.innerHTML = '';
    if (St.el) {
      const r = St.el.getBoundingClientRect();
      const meta = [
        ['اندازه', Math.round(r.width) + '×' + Math.round(r.height)],
        ['تگ', St.el.localName],
        ['یکتا', St.sel && St.sel.unique ? 'بله' : 'خیر'],
        ['مشابه', String(countSimilar(St.el))]
      ];
      for (const [k, v] of meta) {
        const s = document.createElement('span');
        s.textContent = k + ': ' + v;
        if (k === 'یکتا') s.className = v === 'بله' ? 'unique-ok' : 'unique-bad';
        p.selMeta.appendChild(s);
      }
    }

    // breadcrumb
    p.bcWrap.innerHTML = '';
    if (St.el) {
      const chain = [];
      let n = St.el;
      let guard = 0;
      while (n && n.nodeType === 1 && guard++ < 10) {
        chain.unshift(n);
        n = n.parentElement;
      }
      const shown = chain.slice(-5);
      shown.forEach((node, i) => {
        if (i > 0) p.bcWrap.appendChild(h('span', { class: 'sep', text: '›' }));
        const b = document.createElement('button');
        b.type = 'button';
        b.textContent = S.describeElement(node);
        if (node === St.el) b.className = 'cur';
        b.title = 'انتخاب ' + S.describeElement(node);
        b.addEventListener('click', () => {
          if (node === St.el) return;
          select(node, { keepPanel: true });
        });
        p.bcWrap.appendChild(b);
      });
    }

    p.upBtn.disabled = !(St.el && St.el.parentElement && St.el.parentElement !== document.documentElement);
    p.downBtn.disabled = !(St.el && St.el.firstElementChild);

    // اندازه
    if (d.fontSize != null) {
      p.sizeRange.value = String(d.fontSize);
      p.sizeNum.value = String(d.fontSize);
    } else {
      resetSizeControls();
    }
    updateSliderFill(p.sizeRange);

    // ارتفاع خط
    if (d.lineHeight != null) {
      p.lhRange.value = String(d.lineHeight);
      p.lhNum.value = String(d.lineHeight);
    } else {
      resetLhControls();
    }
    updateSliderFill(p.lhRange);

    syncDirUI();
    syncAlignUI();
    setSwitch(p.fontSwitch, !d.noFont);
    setSwitch(p.hideSwitch, !!d.hidden);
    setSwitch(p.simSwitch, !!St.similar);
    syncSimUI();
    syncScopeUI();
  }

  function resetSizeControls() {
    const p = St.ui.panelApi;
    if (!p) return;
    const cur = St.el ? Math.round(parseFloat(getComputedStyle(St.el).fontSize) || C.FONT_SIZE.DEFAULT) : C.FONT_SIZE.DEFAULT;
    p.sizeRange.value = String(cur);
    p.sizeNum.value = String(cur);
    p.sizeNum.placeholder = String(cur);
    p.sizeNum.dataset.computed = String(cur);
    updateSliderFill(p.sizeRange);
  }

  function resetLhControls() {
    const p = St.ui.panelApi;
    if (!p) return;
    let cur = C.LINE_HEIGHT.DEFAULT;
    if (St.el) {
      const cs = getComputedStyle(St.el);
      const fs = parseFloat(cs.fontSize) || 16;
      const lh = parseFloat(cs.lineHeight);
      if (isFinite(lh) && fs > 0) cur = Math.round((lh / fs) * 100) / 100;
      else if (cs.lineHeight === 'normal') cur = 1.6;
    }
    cur = Math.min(C.LINE_HEIGHT.MAX, Math.max(C.LINE_HEIGHT.MIN, cur));
    p.lhRange.value = String(cur);
    p.lhNum.value = String(cur);
    updateSliderFill(p.lhRange);
  }

  function syncDirUI() {
    const p = St.ui.panelApi;
    if (!p) return;
    const cur = St.draft.direction || 'auto';
    for (const [k, b] of Object.entries(p.dirBtns)) b.classList.toggle('on', k === cur);
  }
  function syncAlignUI() {
    const p = St.ui.panelApi;
    if (!p) return;
    const cur = St.draft.textAlign || 'auto';
    for (const [k, b] of Object.entries(p.alignBtns)) b.classList.toggle('on', k === cur);
  }
  function syncSimUI() {
    const p = St.ui.panelApi;
    if (!p) return;
    const has = !!(St.sel && St.sel.classSignature);
    p.simSwitch.setAttribute('aria-disabled', has ? 'false' : 'true');
    p.simHint.textContent = has ? 'کلاس‌های مشترک: ' + (St.sel ? St.sel.classSignature : '') : 'این المان کلاس مشترک پایداری ندارد.';
  }
  function syncScopeUI() {
    const p = St.ui.panelApi;
    if (!p) return;
    for (const [k, b] of Object.entries(p.scopeBtns)) b.classList.toggle('on', k === St.scope);
    p.statusEl.textContent = St.scope === 'domain' ? 'این قانون در همه‌ی صفحه‌های ' + (PFS.store.ctx.origin || '') + ' اعمال می‌شود.' : 'این قانون فقط در همین صفحه اعمال می‌شود.';
  }

  function countSimilar(el) {
    const sig = S.classSignature(el);
    if (!sig) return 1;
    try {
      return el.getRootNode().querySelectorAll(sig).length;
    } catch (e) {
      return 1;
    }
  }

  // ---------- ساخت target از وضعیت ----------
  function currentTarget() {
    if (!St.el || !St.sel) return null;
    const props = {};
    if (St.draft.fontSize != null) props.fontSize = St.draft.fontSize;
    if (St.draft.lineHeight != null) props.lineHeight = St.draft.lineHeight;
    if (St.draft.direction) props.direction = St.draft.direction;
    if (St.draft.textAlign) props.textAlign = St.draft.textAlign;
    if (St.draft.noFont) props.noFont = true;
    if (St.draft.hidden) props.hidden = true;
    const useSimilar = St.similar && St.sel.classSignature;
    return {
      selector: St.sel.selector,
      similar: !!useSimilar,
      classSignature: useSimilar ? St.sel.classSignature : null,
      rootChain: St.sel.rootChain || [],
      enabled: true,
      props
    };
  }

  // ---------- پیش‌نمایش ----------
  function previewRootSheet(root) {
    let rec = St.previewSheets.get(root);
    if (rec) return rec;
    rec = { sheet: null, styleEl: null };
    try {
      if ('adoptedStyleSheets' in (root === document ? Document.prototype : ShadowRoot.prototype)) {
        rec.sheet = new CSSStyleSheet();
      }
    } catch (e) { rec.sheet = null; }
    St.previewSheets.set(root, rec);
    return rec;
  }

  function applyPreviewCss(root, css) {
    const rec = previewRootSheet(root);
    if (rec.sheet) {
      rec.sheet.replaceSync(css);
      try {
        if (!root.adoptedStyleSheets.includes(rec.sheet)) {
          root.adoptedStyleSheets = [...root.adoptedStyleSheets, rec.sheet];
        }
      } catch (e) { /* ignore */ }
      return;
    }
    // fallback
    if (root === document) {
      if (!rec.styleEl) {
        rec.styleEl = document.createElement('style');
        rec.styleEl.setAttribute('data-pfs-ui', '1');
        (document.head || document.documentElement).appendChild(rec.styleEl);
      }
      rec.styleEl.textContent = css;
    } else {
      if (!rec.styleEl) {
        rec.styleEl = document.createElement('style');
        rec.styleEl.setAttribute('data-pfs-ui', '1');
        root.appendChild(rec.styleEl);
      }
      rec.styleEl.textContent = css;
    }
  }

  function clearPreview() {
    for (const [root, rec] of St.previewSheets) {
      if (rec.sheet) {
        try {
          const cur = root.adoptedStyleSheets;
          if (cur && cur.includes(rec.sheet)) root.adoptedStyleSheets = cur.filter((s) => s !== rec.sheet);
        } catch (e) { /* ignore */ }
      }
      if (rec.styleEl) { try { rec.styleEl.remove(); } catch (e) { /* ignore */ } }
    }
    St.previewSheets.clear();
  }

  function preview() {
    if (!St.el || !St.sel) return;
    const t = currentTarget();
    if (!t) return;
    const css = R.targetCss(t);
    const root = St.rootNode === document ? document : St.rootNode;
    if (!css) {
      // هیچ پراپی نیست → پیش‌نمایش را بردار (قانون ذخیره‌شده هم اگر هست با حذف پاک می‌شود)
      clearPreview();
      clearPreviewMarks();
      return;
    }
    applyPreviewCss(root, css);

    // علامت noFont برای پیش‌نمایش فوری
    clearPreviewMarks();
    if (St.draft.noFont) {
      const list = R.resolveTargetsIn(t, root);
      for (const n of list) {
        try { n.setAttribute(R.NOFONT_ATTR, '1'); } catch (e) { /* ignore */ }
        St.marks.add(n);
      }
    }
  }

  function clearPreviewMarks() {
    for (const n of St.marks) {
      try { if (n.hasAttribute(R.NOFONT_ATTR)) n.removeAttribute(R.NOFONT_ATTR); } catch (e) { /* ignore */ }
    }
    St.marks.clear();
  }

  // ---------- تاریخچه ----------
  function pushHistory() {
    St.history.push(JSON.stringify({ d: St.draft, s: St.similar, sc: St.scope }));
    if (St.history.length > 40) St.history.shift();
  }

  function undo() {
    if (!St.history.length) {
      // شاید اصلاً تغییری در حافظه نباشد؛ از ذخیره‌شده حذف کن
      toast('تغییری برای بازگردانی نیست', true);
      return;
    }
    const snap = JSON.parse(St.history.pop());
    St.draft = Object.assign(emptyDraft(), snap.d);
    St.similar = !!snap.s;
    St.scope = snap.sc || St.scope;
    syncAllUI();
    preview();
    scheduleSave(0);
    toast('آخرین تغییر بازگردانده شد');
  }

  // ---------- ذخیره ----------
  function scheduleSave(delay) {
    clearTimeout(St.saveTimer);
    St.saveTimer = setTimeout(save, delay == null ? 550 : delay);
  }

  async function save() {
    if (!St.el || !St.sel) return;
    const t = currentTarget();
    if (!t) return;
    const ctx = PFS.store.ctx;

    if (!draftHasProps(St.draft)) {
      // چیزی برای ذخیره نیست → اگر قانون قبلی بود حذفش کن
      try {
        await PFS.bus.mutate('delete-target', {
          origin: ctx.origin,
          pagePath: ctx.pathname,
          scope: null,
          frame: ctx.framePrefix,
          selector: St.sel.selector,
          rootChain: St.sel.rootChain || []
        });
        setStatus('استایلی ذخیره نشده', false);
      } catch (e) {
        setStatus('خطای ذخیره‌سازی', true);
      }
      return;
    }

    if (!St.sel.unique) {
      setStatus('هشدار: انتخابگر یکتا نیست', true);
    }

    setStatus('در حال ذخیره…', false);
    dbg({ op: 'save', sel: t.selector, props: t.props, scope: St.scope });
    try {
      await PFS.bus.mutate('save-target', {
        origin: ctx.origin,
        pagePath: ctx.pathname,
        scope: St.scope,
        frame: ctx.framePrefix,
        title: document.title || '',
        target: t
      });
      await PFS.bus.mutate('update-setting', { patch: { lastScope: St.scope } }).catch(() => {});
      setStatus('ذخیره شد ✓', false);
      dbg({ op: 'saved-ok', sel: t.selector });
      clearTimeout(St.statusTimer);
      St.statusTimer = setTimeout(() => setStatus('', false), 1600);
    } catch (e) {
      setStatus('ذخیره نشد: ' + ((e && e.message) || ''), true);
      dbg({ op: 'save-error', err: String((e && e.message) || e) });
    }
  }

  /** بافر اشکال‌زدایی برای تست‌ها */
  function dbg(rec) {
    try {
      const d = (PFS.__dbg = PFS.__dbg || []);
      d.push(Object.assign({ at: Date.now() }, rec));
      if (d.length > 40) d.splice(0, d.length - 40);
    } catch (e) { /* ignore */ }
  }

  function setStatus(msg, isErr) {
    const p = St.ui.panelApi;
    if (!p) return;
    p.statusEl.textContent = msg || (St.scope === 'domain' ? 'کل دامنه' : 'همین صفحه');
    p.statusEl.style.color = isErr ? '#ffb4b4' : '#78d9b4';
    if (!msg) p.statusEl.style.color = '';
  }

  // ---------- حذف ----------
  async function deleteThisElement() {
    if (!St.sel) return;
    const ctx = PFS.store.ctx;
    try {
      await PFS.bus.mutate('delete-target', {
        origin: ctx.origin,
        pagePath: ctx.pathname,
        scope: null,
        frame: ctx.framePrefix,
        selector: St.sel.selector,
        rootChain: St.sel.rootChain || []
      });
      St.draft = emptyDraft();
      St.history = [];
      clearPreview();
      clearPreviewMarks();
      syncAllUI();
      toast('استایل این المان حذف شد');
    } catch (e) {
      toast('حذف ناموفق بود', true);
    }
  }

  async function deletePageRules() {
    const ctx = PFS.store.ctx;
    const ok = await PFS.ui.confirm({
      title: 'حذف همه‌ی استایل‌های این صفحه',
      body: 'همه‌ی قانون‌های «این صفحه» و «کل دامنه» مربوط به ' + (ctx.origin + ctx.pathname) + ' حذف شوند؟',
      confirm: 'حذف کن',
      danger: true
    });
    if (!ok) return;
    try {
      const res = await PFS.bus.mutate('clear-page', { origin: ctx.origin, pagePath: ctx.pathname });
      St.draft = emptyDraft();
      St.history = [];
      clearPreview();
      clearPreviewMarks();
      syncAllUI();
      toast((res && res.removed ? res.removed + ' قانون حذف شد' : 'قانونی نبود'));
    } catch (e) {
      toast('حذف ناموفق بود', true);
    }
  }

  // ---------- توست ----------
  let toastTimer = 0;
  function toast(msg, isErr) {
    const t = St.ui.toast;
    if (!t) return;
    t.textContent = msg;
    t.classList.toggle('err', !!isErr);
    t.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => t.classList.remove('show'), 2200);
  }

  // ---------- تب و نشست ----------
  let myTabId = null;
  function fetchTabId() {
    if (myTabId != null) return Promise.resolve(myTabId);
    return new Promise((resolve) => {
      try {
        chrome.runtime.sendMessage({ type: 'pfs:whoami' }, (res) => {
          if (!chrome.runtime.lastError && res && res.tabId != null) myTabId = res.tabId;
          resolve(myTabId);
        });
      } catch (e) {
        resolve(null);
      }
    });
  }
  async function reportSession(on) {
    const tabId = await fetchTabId();
    if (tabId == null) return;
    try {
      chrome.runtime.sendMessage({ type: 'pfs:session-set', tabId, editor: !!on, href: location.href }, () => void chrome.runtime.lastError);
    } catch (e) { /* ignore */ }
  }

  // ---------- فعال/غیرفعال ----------
  function activate() {
    if (St.active) return;
    St.active = true;
    mount();
    reportSession(true);

    // استایل کرسر
    if (document.head) {
      const st = document.createElement('style');
      st.id = C.PREFIX + 'edit-cursor';
      st.setAttribute('data-pfs-ui', '1');
      st.textContent = EDIT_CSS;
      document.head.appendChild(st);
      St.editStyleEl = st;
    }

    document.addEventListener('mousemove', onMouseMove, true);
    document.addEventListener('click', onClick, true);
    document.addEventListener('auxclick', onAuxClick, true);
    document.addEventListener('mousedown', onMouseDown, true);
    document.addEventListener('submit', onBlock, true);
    document.addEventListener('dragstart', onBlock, true);
    document.addEventListener('keydown', onKeyDown, true);
    window.addEventListener('scroll', onScroll, { capture: true, passive: true });
    window.addEventListener('resize', onResize, true);

    St.ui.chip.hidden = false;
    if (St.ui.chip) St.ui.chip.style.display = 'flex';
  }

  function deactivate(opts) {
    if (!St.active) return;
    St.active = false;
    document.removeEventListener('mousemove', onMouseMove, true);
    document.removeEventListener('click', onClick, true);
    document.removeEventListener('auxclick', onAuxClick, true);
    document.removeEventListener('mousedown', onMouseDown, true);
    document.removeEventListener('submit', onBlock, true);
    document.removeEventListener('dragstart', onBlock, true);
    document.removeEventListener('keydown', onKeyDown, true);
    window.removeEventListener('scroll', onScroll, true);
    window.removeEventListener('resize', onResize, true);
    if (St.cleanupDrag) { St.cleanupDrag(); St.cleanupDrag = null; }

    clearTimeout(St.saveTimer);
    clearPreview();
    clearPreviewMarks();
    if (St.editStyleEl) { try { St.editStyleEl.remove(); } catch (e) { /* ignore */ } St.editStyleEl = null; }
    unmount();
    St.el = null;
    St.sel = null;
    St.rootNode = null;
    hoveredEl = null;
    reportSession(false);
    PFS.editor.onStopped && PFS.editor.onStopped();
  }

  // ---------- رویدادهای صفحه ----------
  function isOurUI(e) {
    if (!St.host) return false;
    const path = e.composedPath ? e.composedPath() : [];
    if (path.includes(St.host)) return true;
    // هر UI افزونه (دیالوگ و ...) را هم نادیده بگیر
    for (const n of path) {
      try {
        if (n && n.nodeType === 1 && n.getAttribute && n.getAttribute('data-pfs-ui') === '1') return true;
      } catch (err) { /* ignore */ }
    }
    return false;
  }

  function targetFromEvent(e) {
    const path = e.composedPath ? e.composedPath() : [e.target];
    for (const n of path) {
      if (n && n.nodeType === 1) {
        if (n === St.host || (St.host && St.host.contains(n))) return null;
        try {
          if (n.getAttribute && n.getAttribute('data-pfs-ui') === '1') return null;
        } catch (err) { /* ignore */ }
        if (n === document.documentElement || n === document.body) continue;
        return n;
      }
    }
    return null;
  }

  function onMouseMove(e) {
    if (isOurUI(e)) { setHover(null); return; }
    // مستقیم و بدون rAF (در تب‌های پس‌زمینه rAF اجرا نمی‌شود)
    const el = targetFromEvent(e);
    setHover(el);
  }

  function onMouseDown(e) {
    if (isOurUI(e)) return;
    // جلوگیری از انتخاب متن/دکمه‌های فعال در حالت ویرایش
    e.preventDefault();
    e.stopPropagation();
  }

  function onAuxClick(e) {
    if (isOurUI(e)) return;
    e.preventDefault();
    e.stopPropagation();
  }

  function onClick(e) {
    if (isOurUI(e)) return;
    e.preventDefault();
    e.stopPropagation();
    // جلوگیری از کلیک‌های قبلاً ثبت‌شده در capture خودِ صفحه
    const el = targetFromEvent(e);
    if (!el) {
      try {
        const path = e.composedPath ? e.composedPath() : [e.target];
        dbg({
          op: 'click-no-target',
          target: e.target && e.target.nodeType === 1 ? (e.target.localName + (e.target.id ? '#' + e.target.id : '')) : String(e.target),
          pathLen: path.length,
          host: !!St.host,
          hostConnected: !!(St.host && St.host.isConnected),
          first: path.slice(0, 4).map((n) => n && n.nodeType === 1 ? (n.localName + (n.id ? '#' + n.id : '')) : (n ? String(n.nodeType) : 'null'))
        });
      } catch (err) { /* ignore */ }
      return;
    }
    try {
      select(el);
    } catch (err) {
      dbg({ op: 'select-error', err: String((err && err.message) || err), stack: String((err && err.stack) || '').slice(0, 400) });
    }
  }

  function onBlock(e) {
    if (isOurUI(e)) return;
    e.preventDefault();
    e.stopPropagation();
  }

  function onScroll() {
    if (St.rafId) return;
    St.rafId = setTimeout(() => {
      St.rafId = 0;
      refreshOverlays();
    }, 30);
  }

  function onResize() {
    refreshOverlays();
    const panel = St.ui.panel;
    if (panel && !panel.hidden) {
      const r = panel.getBoundingClientRect();
      if (r.left > window.innerWidth - 40) panel.style.left = Math.max(4, window.innerWidth - r.width - 4) + 'px';
      if (r.top > window.innerHeight - 60) panel.style.top = Math.max(4, window.innerHeight - 80) + 'px';
    }
  }

  function onKeyDown(e) {
    if (isOurUI(e)) {
      if (e.key === 'Escape') {
        e.stopPropagation();
        if (St.el) deselect();
        else PFS.editor.stop();
        return;
      }
      return;
    }
    if (e.key === 'Escape') {
      e.preventDefault();
      if (St.el) deselect();
      else PFS.editor.stop();
      return;
    }
    if (e.altKey && e.shiftKey && (e.code === 'KeyE' || e.key === 'E' || e.key === 'e')) {
      e.preventDefault();
      e.stopPropagation();
      PFS.editor.stop();
      return;
    }
  }

  // ---------- API ----------
  PFS.editor = {
    isActive() {
      return St.active;
    },
    start() {
      if (St.active) return;
      activate();
      teardownGuard = 0;
    },
    stop() {
      deactivate();
    },
    toggle() {
      if (St.active) deactivate();
      else activate();
    },
    refreshOverlays,
    resync() {
      if (!St.active) return;
      // اگر المان انتخاب‌شده از DOM حذف شد
      if (St.el && !St.el.isConnected) deselect();
      if (St.host) PFS.font.loadFaces().catch(() => {});
      refreshOverlays();
    },
    resetForNavigation() {
      if (!St.active) return;
      deselect();
    },
    _state: St
  };

  let teardownGuard = 0;
})();
