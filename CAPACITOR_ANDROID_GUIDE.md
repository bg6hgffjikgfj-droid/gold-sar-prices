# دليل تحويل وبناء تطبيق Android APK (من الهاتف فقط أو عبر Android Studio)

تم تجهيز المشروع بالكامل للتحويل إلى تطبيق أندرويد أصيل (`APK` و `AAB`) عبر مجلد `android/` وملف `.github/workflows/build-android-apk.yml` وإعدادات `capacitor.config.ts`.

---

## الطريقة الأولى: بناء ملف APK من الهاتف فقط (بدون كمبيوتر)

يمكنك بناء وتنزيل ملف `.apk` جاهز للتثبيت مباشرة على هاتفك عبر **GitHub Actions** مجاناً:

1. ارفع ملفات المشروع إلى مستودع على حسابك في **GitHub** من متصفح الهاتف (تأكد من وجود مجلد `.github/workflows/build-android-apk.yml` ومجلد `android/`).
2. افتح المستودع من متصفح الهاتف أو تطبيق GitHub، ثم انتقل إلى تبويب **Actions**.
3. اختر **Build Android APK (Phone Friendly)** واضغط **Run workflow**.
4. انتظر 3 إلى 5 دقائق حتى تظهر علامة النجاح الخضراء ✅.
5. افتح قسم **Releases** في المستودع واختر **Saudi Gold & Currency Android APK** ثم اضغط على **`saudi-gold-currency.apk`** لتنزيله وتثبيته مباشرة على هاتفك (أو نزّل ملف `saudi-gold-currency-apk` من أسفل صفحة الـ Workflow داخل Actions).

> **تلميح لتثبيت ملف APK على الهاتف:** عند أول تثبيت من المتصفح قد يطلب نظام Android تفعيل «السماح بتثبيت التطبيقات من هذا المصدر».

---

## الطريقة الثانية: البناء عبر Android Studio (على الكمبيوتر)

### المتطلبات المسبقة
1. تثبيت **Node.js 22+**
2. تثبيت **Android Studio** (مع Android SDK و JDK 21)

### 1. مزامنة ملفات الويب مع مشروع أندرويد
```bash
npm run cap:sync
```

### 2. فتح المشروع في Android Studio
```bash
npm run cap:open
```
أو افتح مجلد `android/` يدوياً من داخل **Android Studio -> Open**.

### 3. إنتاج ملف APK أو Android App Bundle (AAB)
- للتجربة المباشرة: **Build -> Build Bundle(s) / APK(s) -> Build APK(s)**
- للنشر على Google Play: **Build -> Generate Signed Bundle / APK...**

---

## التجهيزات المدمجة في المشروع لأجهزة Android
- **تخزين محلي أصيل دائم (`@capacitor/preferences`):** حفظ آخر أسعار الذهب والعملات ووقتها وإعدادات التطبيق في `SharedPreferences` بالتوازي مع `IndexedDB` و`localStorage`.
- **مراقبة الشبكة والتحديث التلقائي (`@capacitor/network` + `@capacitor/app`):** كشف انقطاع الإنترنت وعودته فورياً مع التحديث التلقائي عند استعادة الاتصال أو العودة للتطبيق، ودعم زر الرجوع الأصلي في Android.
- **التوافق مع جميع شاشات الهواتف:** دعم `viewport-fit=cover`، و`pt-safe` / `pb-safe` للشاشات ذات النوتش وشريط الإيماءات وإصدارات Android الحديثة (API 24 حتى API 36)، ودعم RTL الكامل.
- **أمان الشبكة والصلاحيات:** ملف `network_security_config.xml`، وصلاحيات `INTERNET` و`ACCESS_NETWORK_STATE` و`POST_NOTIFICATIONS`.
- **هوية التطبيق:** الأيقونات الكاملة وشاشة البداية باللون الأخضر (`#093326`) والذهبي (`#C59B27`).
