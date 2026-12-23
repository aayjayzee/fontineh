/* آیکون‌های SVG به‌صورت رشته — بدون درخواست شبکه و بدون آیکون‌فونت */
(function () {
  'use strict';
  const PFS = (globalThis.PFS = globalThis.PFS || {});
  if (PFS.icons) return;

  const s = (body, extra) =>
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="20" height="20" fill="none" ' +
    'stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" ' +
    (extra || '') + '>' + body + '</svg>';

  PFS.icons = {
    cursor: s('<path d="M4 3l7 17 2.5-6.5L20 11z"/>'),
    type: s('<path d="M5 6V4h14v2"/><path d="M12 4v16"/><path d="M9 20h6"/>'),
    alignRight: s('<path d="M4 6h16"/><path d="M10 12h10"/><path d="M6 18h14"/>'),
    alignLeft: s('<path d="M4 6h16"/><path d="M4 12h10"/><path d="M4 18h14"/>'),
    alignCenter: s('<path d="M4 6h16"/><path d="M7 12h10"/><path d="M5 18h14"/>'),
    alignJustify: s('<path d="M4 6h16"/><path d="M4 12h16"/><path d="M4 18h16"/>'),
    direction: s('<path d="M3 12h18"/><path d="M7 8l-4 4 4 4"/><path d="M17 8l4 4-4 4"/>'),
    lineHeight: s('<path d="M4 5h9"/><path d="M4 12h9"/><path d="M4 19h9"/><path d="M19 4v16"/><path d="M16 7l3-3 3 3"/><path d="M16 17l3 3 3-3"/>'),
    eyeOff: s('<path d="M3 3l18 18"/><path d="M10.6 5.1A10.9 10.9 0 0 1 12 5c5 0 9 4.5 9 7a11 11 0 0 1-2.2 2.9"/><path d="M6.2 6.3A12.5 12.5 0 0 0 3 12c0 2.5 4 7 9 7a10.6 10.6 0 0 0 4.5-1"/><path d="M9.9 9.9a3 3 0 0 0 4.2 4.2"/>'),
    eye: s('<path d="M3 12s3.5-7 9-7 9 7 9 7-3.5 7-9 7-9-7-9-7z"/><circle cx="12" cy="12" r="3"/>'),
    undo: s('<path d="M4 9h9a5 5 0 0 1 0 10H8"/><path d="M8 5L4 9l4 4"/>'),
    trash: s('<path d="M4 7h16"/><path d="M9 7V4h6v3"/><path d="M6 7l1 13h10l1-13"/><path d="M10 11v5"/><path d="M14 11v5"/>'),
    plus: s('<path d="M12 5v14"/><path d="M5 12h14"/>'),
    minus: s('<path d="M5 12h14"/>'),
    close: s('<path d="M6 6l12 12"/><path d="M18 6L6 18"/>'),
    drag: s('<circle cx="9" cy="6" r="1.4"/><circle cx="9" cy="12" r="1.4"/><circle cx="9" cy="18" r="1.4"/><circle cx="15" cy="6" r="1.4"/><circle cx="15" cy="12" r="1.4"/><circle cx="15" cy="18" r="1.4"/>'),
    chevronUp: s('<path d="M6 15l6-6 6 6"/>'),
    chevronRight: s('<path d="M9 6l6 6-6 6"/>'),
    scope: s('<path d="M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18z"/><path d="M3 12h18"/><path d="M12 3a14 14 0 0 1 0 18"/><path d="M12 3a14 14 0 0 0 0 18"/>'),
    font: s('<path d="M4 19V7a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2v12"/><path d="M8 11h8"/><path d="M10.5 11v6"/><path d="M13.5 11v6"/><path d="M8 17h8"/>'),
    save: s('<path d="M5 3h11l3 3v15H5z"/><path d="M8 3v6h8V3"/><path d="M8 21v-6h8v6"/>')
  };
})();
