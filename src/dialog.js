/* دیالوگ تأیید در Shadow DOM (به‌جای confirm مسدودشده در برخی صفحات) */
(function () {
  'use strict';
  const PFS = (globalThis.PFS = globalThis.PFS || {});
  const C = PFS.C;
  const FONT_FAMILY = '"Vazirmatn RD", Tahoma, system-ui, sans-serif';

  const CSS = `
:host { all: initial !important; position: fixed !important; inset: 0 !important; z-index: 2147483647 !important; }
:host, :host * { box-sizing: border-box; font-family: ${FONT_FAMILY} !important; }
.backdrop { position: fixed; inset: 0; background: rgba(4,8,14,.55); display: flex; align-items: center; justify-content: center; direction: rtl; }
.box { width: min(92vw, 380px); background: #0d1219; border: 1px solid #253044; border-radius: 14px;
  box-shadow: 0 24px 70px rgba(0,0,0,.6); color: #dbe4f2; padding: 16px; }
h2 { margin: 0 0 8px; font-size: 14px !important; font-weight: 700 !important; color: #eaf1fb; }
p { margin: 0 0 14px; font-size: 12.5px !important; line-height: 1.9 !important; color: #a9bdd6; direction: ltr; text-align: right; word-break: break-word; }
.btns { display: flex; gap: 8px; }
button { flex: 1 1 0; height: 32px; border-radius: 8px; cursor: pointer; font: inherit !important; font-size: 12.5px !important;
  background: #172131; color: #d7e3f4; border: 1px solid #26364b; }
button:hover { background: #1e2b3e; }
button.ok { background: #16a97d; border-color: #16a97d; color: #04140f; font-weight: 700 !important; }
button.ok.danger { background: #c0392b; border-color: #c0392b; color: #fff; }
button:focus-visible { outline: 2px solid #4f8cff; outline-offset: 2px; }
`;

  function confirmDialog(opts) {
    return new Promise((resolve) => {
      const host = document.createElement('div');
      host.setAttribute('data-pfs-ui', '1');
      const root = host.attachShadow({ mode: 'open' });
      const style = document.createElement('style');
      style.textContent = CSS;

      const backdrop = document.createElement('div');
      backdrop.className = 'backdrop';
      const box = document.createElement('div');
      box.className = 'box';
      const title = document.createElement('h2');
      title.textContent = opts.title || 'تأیید';
      const body = document.createElement('p');
      body.textContent = opts.body || '';
      const btns = document.createElement('div');
      btns.className = 'btns';
      const cancel = document.createElement('button');
      cancel.type = 'button';
      cancel.textContent = opts.cancel || 'انصراف';
      const ok = document.createElement('button');
      ok.type = 'button';
      ok.className = 'ok' + (opts.danger ? ' danger' : '');
      ok.textContent = opts.confirm || 'تأیید';

      btns.append(ok, cancel);
      box.append(title, body, btns);
      backdrop.appendChild(box);
      root.append(style, backdrop);

      const close = (v) => {
        document.removeEventListener('keydown', onKey, true);
        try { host.remove(); } catch (e) { /* ignore */ }
        resolve(v);
      };
      const onKey = (e) => {
        if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); close(false); }
        if (e.key === 'Enter') { e.preventDefault(); e.stopPropagation(); close(true); }
      };
      ok.addEventListener('click', () => close(true));
      cancel.addEventListener('click', () => close(false));
      backdrop.addEventListener('click', (e) => { if (e.target === backdrop) close(false); });
      document.addEventListener('keydown', onKey, true);

      (document.body || document.documentElement).appendChild(host);
      setTimeout(() => ok.focus(), 30);
    });
  }

  PFS.ui = Object.assign(PFS.ui || {}, { confirm: confirmDialog });
})();
