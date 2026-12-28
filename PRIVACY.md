# Privacy Policy for Fontineh (فونتینه)

Last updated: 2026-12-28

Fontineh is a browser extension that applies a user-selected Persian font (Vazirmatn RD or Dastkhat) to websites the user explicitly enables, and lets the user restyle individual page elements with an in-page editor.

## What Data We Collect

Fontineh does **not** collect, store, or transmit any personal data, browsing history, page content, or usage analytics.

The only data the extension stores is the user's own configuration, kept locally on the user's device:

- Global settings (font on/off, selected font, default rule scope, editor panel position).
- The list of website origins the user enabled or disabled.
- Per-site font choices.
- Style rules the user created (CSS selectors of chosen elements and style properties such as font size, line height, direction, alignment, visibility).
- Whether the in-page editor is currently active for a tab (session-only).

## How Data Is Stored

All data is stored with the browser's `chrome.storage.local` API (and `chrome.storage.session` for the temporary editor-active flag) on the user's own device. Nothing is synced to a server and nothing leaves the browser.

## How Data Is Used

Stored settings and rules are read only to apply the user's chosen font and styles to the matching web pages. The extension makes no network requests to any external server or CDN; font files are bundled inside the extension package.

## Third-Party Services

Fontineh does not use any third-party services, analytics, telemetry, remote code, or advertising.

## Data Sharing

No data is shared, sold, or transferred to any third party.

## Data Retention and Deletion

Data stays on the device until the user deletes it. Users can delete individual rules or all rules in the extension's settings page, or remove everything with "Reset all". Uninstalling the extension also removes all locally stored data.

## Permissions

- `storage`: save the user's settings and style rules locally.
- Host access (`<all_urls>`): apply the chosen font and the user's saved styles, and run the in-page editor, on the websites the user opens. The extension does not read page content for any other purpose and sends nothing off the device.

## Changes to This Policy

If this policy changes, the updated version will be published in this repository with a new "Last updated" date.

## Contact

For privacy questions, please open an issue at: https://github.com/aayjayzee/fontineh/issues
