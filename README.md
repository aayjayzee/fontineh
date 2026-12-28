# فونتینه (Fontineh)

ساخته شده توسط [aayjayzee](https://github.com/aayjayzee).

افزونه‌ی Chrome/Edge (Manifest V3) و Firefox برای اعمال فونت فارسی دلخواه روی سایت‌هایی که خودت انتخاب می‌کنی، با حالت ویرایش بصری برای شخصی‌سازی استایل هر المان و ذخیره‌ی دائمی قوانین.

## قابلیت‌ها
- اعمال فونت فارسی **وزیرمتن RD (وزیرمتن)** یا **دستخط** فقط روی سایت‌هایی که خودت انتخاب می‌کنی (پیش‌فرض: غیرفعال).
- **فونت جدا برای هر سایت** + امکان خاموش/روشن کردن فونت فقط برای یک سایت (بدون تغییر تنظیم سراسری).
- فونت‌های محلی داخل افزونه:
  - `fonts/Vazirmatn-RD-Medium.ttf` برای وزن‌های 100 تا 500
  - `fonts/Vazirmatn-RD-Bold.ttf` برای وزن‌های 600 تا 900
  - و معادل‌های دستخط؛ فقط فونت‌های لازم بارگذاری می‌شوند (وزیرمتن همیشه، دستخط فقط وقتی انتخاب شده باشد).
- بدون خراب کردن آیکون‌فونت‌ها، `code/pre/kbd/samp`، ویرایشگرهای کد و SVG.
- پوشش **Shadow DOM باز** و **iframe**های same-origin (با `all_frames`).
- حالت ویرایش درون‌صفحه (میان‌بر `Alt+Shift+E`، خروج با `Esc`):
  - هایلایت المان زیر ماوس + نمایش tag/ابعاد
  - انتخاب با کلیک (بدون باز شدن لینک/ارسال فرم)
  - پنل شناور Shadow DOM: اندازه فونت (اسلایدر/عدد/+/-)، جهت RTL/LTR، تراز، ارتفاع خط، فونت پیش‌فرض برای المان، مخفی کردن المان
  - پیش‌نمایش زنده + ذخیره‌ی خودکار (بدون دکمه ذخیره)
  - بازگردانی آخرین تغییر، حذف استایل همین المان، حذف همه‌ی استایل‌های این صفحه (با تأیید)
  - انتخاب والد/فرزند، اعمال روی المان‌های مشابه
- ذخیره‌ی قوانین در `chrome.storage.local` (بدون نیاز به اکانت) با scope «همین صفحه» یا «کل این دامنه».
- انتخابگر پایدار (id ثابت / data-* / aria / class معنادار / مسیر ساختاری با nth-of-type) و رد کردن classهای تصادفی (CSS Modules/hashed).
- اعمال مجدد خودکار روی محتوای دیرلود/SPA با `MutationObserver` (و پولینگ فقط در مرورگرهای بدون Navigation API).
- Popup فارسی: روشن/خاموش کردن سایت، فونت و حالت ویرایش، فعال/غیرفعال یا حذف هر هدف قانون، تعداد قوانین صفحه.
- صفحه‌ی تنظیمات: مدیریت قوانین به تفکیک سایت، ویرایش/غیرفعال/حذف، بازنشانی کامل، خروجی/ورود JSON با اعتبارسنجی (شامل سایت‌های فعال/خاموش، فونت هر سایت و تنظیمات کلی).
- بدون هیچ درخواست شبکه‌ای به سرور خارجی/CDN؛ فونت‌ها محلی هستند.

## نصب
### Chrome / Edge
1. فایل `fontineh-v1.0.1-desktop.zip` را از Release (یا پوشه‌ی `dist/`) دانلود و استخراج کنید.
2. به `chrome://extensions` (یا `edge://extensions`) بروید.
3. **Developer mode** را روشن کنید.
4. روی **Load unpacked** کلیک کنید و پوشه‌ی استخراج‌شده‌ای را انتخاب کنید که `manifest.json` در آن است.
5. برای توسعه‌ی محلی می‌توانید همین پوشه‌ی پروژه را هم مستقیم Load unpacked کنید (manifest.json فقط تنظیمات Chrome/Edge را دارد).

### Firefox
> نیازمند **Firefox 128** یا بالاتر است (به‌خاطر `world: "MAIN"` و `match_origin_as_fallback` در content scriptها).
1. فایل `fontineh-v1.0.1-firefox.zip` را دانلود و استخراج کنید.
2. به `about:debugging#/runtime/this-firefox` بروید.
3. روی **Load Temporary Add-on...** کلیک کنید و `manifest.json` داخل پوشه‌ی استخراج‌شده را انتخاب کنید.
   (فایل Firefox شامل `browser_specific_settings` با `data_collection_permissions: none` و `background.scripts` است؛ اسکریپت build این تفاوت‌ها را خودکار می‌سازد.)

## استفاده
- **فعال‌سازی سایت:** به‌صورت پیش‌فرض فونت روی هیچ سایتی فعال نیست. از popup روی «فعال در این سایت» بزن (یا ورود به حالت ویرایش همان سایت را فعال می‌کند).
- **فونت هر سایت:** از popup می‌توانی فونت همان سایت (وزیرمتن/دستخط) را عوض کنی یا فونت را فقط برای همان سایت خاموش کنی.
- **حالت ویرایش:** روی آیکن افزونه بزنید و «ورود به حالت ویرایش» را انتخاب کنید، یا میان‌بر `Alt+Shift+E` را بزنید. روی هر المان کلیک کنید و از پنل تنظیمات را تغییر دهید. خروج با `Esc`.
- **حذف/بازگردانی:** از دکمه‌های پایین پنل استفاده کنید.
- **مدیریت قوانین:** از «تنظیمات و قوانین ذخیره‌شده» در popup وارد صفحه‌ی Options شوید؛ خروجی JSON بگیرید یا فایل JSON معتبر وارد کنید.

## چرا این دسترسی‌ها لازم است؟
- `storage`: ذخیره‌ی قوانین/تنظیمات کاربر به‌صورت محلی.
- `host_permissions: <all_urls>` + content script روی `<all_urls>`: برای اعمال فونت و اجرای حالت ویرایش روی هر سایتی که کاربر باز می‌کند (بدون ارسال هیچ داده‌ای به بیرون).
- مجوز `tabs` درخواست نشده؛ URL تب‌های مجاز از طریق همان `host_permissions` خوانده می‌شود و صفحات داخلی مرورگر به‌صورت «پشتیبانی‌نشده» نمایش داده می‌شوند.

## ساختار پروژه
```
fontineh/
  manifest.json          ← نسخه‌ی Chrome/Edge (فقط service_worker)
  background.js          ← service worker / event page (تنها نویسنده‌ی storage)
  src/                   ← content scripts + utils
    constants.js         ← کاتالوگ فونت‌ها، استثناها، کلیدهای storage (مشترک بین SW و صفحات)
    shadow-hook.js       ← هوک attachShadow در دنیای MAIN
    selector.js / rules.js / font.js / editor.js / dialog.js / icons.js / store.js / main.js
  popup/  options/  ui/  icons/  fonts/  _locales/
  tools/
    build.mjs            ← ساخت dist/fontineh-v<version>-{desktop,firefox}.zip (بدون وابستگی خارجی)
    smoke-test.mjs       ← تست دود اختیاری با puppeteer-core (خارج از بسته‌ی انتشار)
    make-icons.js
  dist/                  ← بسته‌های آماده‌ی انتشار
  CHROMEWEBSTORE.md      ← اطلاعات آماده‌سازی انتشار در Chrome Web Store
  PRIVACY.md             ← متن سیاست حفظ حریم خصوصی
```

## ساخت بسته‌ی انتشار
```bash
node tools/build.mjs
```
- خروجی‌ها: `dist/fontineh-v<version>-desktop.zip` و `dist/fontineh-v<version>-firefox.zip`
- پیش از ساخت، وجود همه‌ی فایل‌های ارجاع‌شده در manifest (آیکون‌ها، content scriptها، popup، options، فونت‌ها) بررسی می‌شود.
- فایل‌های اضافی (README، CHROMEWEBSTORE، tools، dist، .git) داخل zip قرار نمی‌گیرند.

## تست‌های انجام‌شده
تست دود (smoke) خودکار با Puppeteer روی Microsoft Edge 159 (Chromium، حالت headless) با بارگذاری افزونه‌ی unpacked روی یک fixture محلی و بررسی ۲۸ مورد:

- بارگذاری service worker با `importScripts('src/constants.js')` و خواندن `DEFAULT_SETTINGS` مشترک. ✅
- عدم اعمال فونت پیش از فعال‌سازی سایت (پیش‌فرض خاموش) و اعمال «وزیرمتن RD» بعد از فعال‌سازی. ✅
- دست‌نخورده ماندن `code/pre` و بارگذاری فقط دو وزن وزیرمتن (بارگذاری دستخط فقط وقتی انتخاب شود). ✅
- ذخیره‌ی قانون (اندازه/جهت/ارتفاع خط)، اعمال روی صفحه، و غیرفعال/فعال کردن یک هدف بدون دست‌زدن به کل قانون. ✅
- Popup: نمایش وضعیت سایت/فونت/قانون‌ها، خاموش کردن فونت فقط برای همان سایت (`__off__`) و روشن کردن مجدد، دکمه‌ی چشم برای هدف. ✅
- پشتیبان: اعتبارسنجی و بازیابی `domainsOn` / `siteFonts` / `fontFamily`، رد کردن فونت نامعتبر، پاک‌سازی patch تنظیمات. ✅
- دکمه‌ی «بازنشانی کامل» (عملیات `reset-all`) و برگشتن صفحه به حالت اولیه. ✅
- بدون خطای کنسول/exception در service worker، popup، options و صفحه‌ی fixture. ✅
- بارگذاری فونت دستخط برای سایت دارای override و برگشت به وزیرمتن پس از حذف override (تست جداگانه). ✅

اجرای مجدد:
```bash
npm i --no-save puppeteer-core
node tools/smoke-test.mjs          # یا با PFS_BROWSER=<مسیر msedge.exe/chrome.exe>
```

موارد تست‌شده‌ی نسخه‌ی قبل (Playwright) که رفتارشان حفظ شده: پوشش Shadow DOM باز و iframe same-origin، MutationObserver برای محتوای دیرلود/SPA، جلوگیری از باز شدن لینک در حالت ویرایش، CSP سخت‌گیرانه (`font-src 'none'`) با تزریق بایت از service worker، و سایت‌های واقعی GitHub و fa.wikipedia.org.

### تست‌نشده/محدودیت
- صفحات داخلی مرورگر مانند `chrome://*` و **Chrome Web Store** به content script اجازه نمی‌دهند (محدودیت مرورگر). این مورد قابل دورزدن نیست.
- Shadow DOM بسته (`closed`) از بیرون قابل دسترسی نیست.
- بسته‌ی Firefox به‌صورت خودکار تست نشده است (تست‌ها روی Edge/Chromium انجام شده)؛ منطق `background.js` برای event page سازگار نگه داشته شده است.

## نکات فنی
- تزریق فونت: سرویس‌ورکر بایت TTF را به content script می‌فرستد و content script با `FontFace` ثبت می‌کند (سازگار با CSP).
- اعمال فونت: `CSSStyleSheet` + `document.adoptedStyleSheets` (با fallback `<style>`).
- پنل ویرایش داخل Shadow DOM تا استایل سایت روی آن اثر نگذارد.
- `background.js` ثابت‌های مشترک را از `src/constants.js` می‌گیرد (در Chrome با `importScripts`، در Firefox با `background.scripts`).
- همه‌ی عملیات نوشتن در `background.js` اعتبارسنجی/پاک‌سازی می‌شوند و state فقط در `chrome.storage` نگه داشته می‌شود (SW فقط کش فونت و صف نوشتن دارد).

## تغییرات نسخه 1.0.1
- رفع باگ دکمه‌ی «بازنشانی کامل» (عملیات `reset-all` در service worker وجود نداشت).
- رفع باگ سوییچ «اعمال فونت» در popup که به‌جای همین سایت، فونت را در همه‌ی سایت‌ها خاموش می‌کرد؛ حالا فقط برای همان سایت است.
- رفع باگ فعال/غیرفعال کردن یک هدف در popup که کل قانون را تغییر می‌داد (عملیات جدید `set-target-enabled`).
- خروجی/ورودی پشتیبان حالا سایت‌های فعال، فونت هر سایت و فونت پیش‌فرض را هم شامل می‌شود.
- پاک‌سازی و اعتبارسنجی ورودی‌ها در service worker (تنظیمات، فونت سایت، دامنه‌ها، حذف هدف با شناسه/زنجیره‌ی Shadow DOM).
- بارگذاری انتخابی فونت‌ها (حذف بارگذاری بی‌مورد دستخط در سایت‌های وزیرمتن).
- حذف `background.scripts` و `browser_specific_settings` از manifest اصلی (Chrome MV3 خالص) و انتقال آن‌ها به بسته‌ی Firefox در اسکریپت build.
- حذف فایل بلااستفاده‌ی `src/sessions.js` و اصلاح پیام خوش‌آمد صفحه‌ی تنظیمات.
- افزودن `tools/build.mjs`، `CHROMEWEBSTORE.md` و `PRIVACY.md`.

## کردیت فونت‌ها
- [Vazirmatn / وزیرمتن](https://github.com/rastikerdar/vazirmatn)
- [Dastkhat / دستخط](https://github.com/dastyar-io/dastkhat-font)
