# أسعار الذهب والعملات السعودية | Saudi Gold & Currency

تطبيق متكامل لمتابعة أسعار الذهب بجميع الأعيرة (24، 22، 21، 18، 14، 12، الأونصة، والكيلو) وأسعار 14 عملة عربية وعالمية مقابل الريال السعودي، مع حاسبة الذهب ومحول العملات الفوري وسجل الأسعار التاريخي والتنبيهات الذكية ودعم كامل للعمل **Online وOffline**.

## المميزات الرئيسية
- **أسعار حية ودقيقة + عمل دون إنترنت (Offline-First):** حفظ تلقائي لآخر أسعار الذهب والعملات في `@capacitor/preferences` (SharedPreferences على Android) بالتوازي مع `IndexedDB` و`localStorage`، مع كشف حالة الشبكة والتحديث التلقائي فور عودة الإنترنت.
- **حاسبة الذهب ومحول العملات:** تعملان بسلاسة في وضع الاتصال أو عدم الاتصال مع حفظ الأسعار التاريخية.
- **تطبيق ويب تقدمي (PWA) + Android APK أصيل عبر Capacitor:** جاهز للتثبيت على الهاتف كـ PWA أو بناؤه كملف `.apk` مباشر.
- **خادم خلفي مدمج (`server.ts`):** يوفر مسارات `/api/health` و`/api/rates` و`/api/gold` و`/api/currencies` ويحفظ `EXCHANGE_RATE_API_KEY` بأمان على الخادم فقط.

## هيكل الملفات الأساسي للرفع إلى GitHub
- `src/` — كامل الكود المصدري للواجهة والخدمات والخطافات والمكونات.
- `public/` — أيقونات PWA وأيقونة التطبيق الرئيسية.
- `android/` — مشروع Capacitor Android الكامل (`AndroidManifest.xml`, `build.gradle`, `gradlew`, الموارد والأيقونات).
- `.github/workflows/build-android-apk.yml` — مسار **GitHub Actions** لبناء `saudi-gold-currency.apk` سحابياً تلقائياً دون كمبيوتر.
- `capacitor.config.ts`, `package.json`, `vite.config.ts`, `tsconfig.json`, `server.ts`, `render.yaml`, `Dockerfile`.

## بناء ملف Android APK عبر GitHub Actions (من الهاتف فقط)
1. ارفع جميع ملفات المشروع إلى مستودع في **GitHub** (تأكد من وجود مجلد `.github/workflows/build-android-apk.yml` ومجلد `android/`).
2. افتح تبويب **Actions** في المستودع واختر **Build Android APK (Phone Friendly)** ثم اضغط **Run workflow**.
3. بعد اكتمال البناء، انتقل إلى قسم **Releases** داخل المستودع وحمّل ملف **`saudi-gold-currency.apk`** مباشرة على هاتفك.

راجع أيضاً:
- `CAPACITOR_ANDROID_GUIDE.md` — دليل بناء APK عبر الهاتف أو Android Studio.
- `BACKEND_MOBILE_DEPLOY.md` — دليل نشر الخادم الخلفي مجاناً من الهاتف عبر Render.
