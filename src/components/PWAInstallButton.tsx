import {Download, Share, Smartphone, X} from 'lucide-react';
import React, {useState} from 'react';
import {usePWAInstall} from '../hooks/usePWAInstall';

interface PWAInstallButtonProps {
  variant?: 'default' | 'card';
}

export const PWAInstallButton: React.FC<PWAInstallButtonProps> = ({variant = 'default'}) => {
  const {isInstallable, isInstalled, isIOS, isAndroid, isEmbedded, install} = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);
  const [showAndroidGuide, setShowAndroidGuide] = useState(false);

  if (isInstalled) {
    if (variant === 'card') {
      return (
        <p className="text-sm font-medium text-emerald-700 dark:text-emerald-400">
          التطبيق مثبت ويعمل حالياً كتطبيق مستقل على جهازك.
        </p>
      );
    }
    return null;
  }

  if (isInstallable) {
    return (
      <button
        type="button"
        onClick={install}
        className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl bg-[#093326] px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-[#0D4735] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#C59B27] dark:bg-[#C59B27] dark:text-[#0B0F0E] dark:hover:bg-[#D4AF37]"
      >
        <Download className="h-4 w-4 shrink-0" />
        <span className="whitespace-nowrap">تثبيت التطبيق على الجهاز</span>
      </button>
    );
  }

  if (isIOS) {
    return (
      <>
        <button
          type="button"
          onClick={() => setShowIOSGuide(true)}
          className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl border border-[#093326]/20 bg-white px-4 py-2.5 text-sm font-semibold text-[#093326] transition hover:bg-[#093326]/5 dark:border-[#C59B27]/30 dark:bg-[#141C19] dark:text-[#F0D78C]"
        >
          <Share className="h-4 w-4 shrink-0" />
          <span className="whitespace-nowrap">طريقة التثبيت على iPhone / iPad</span>
        </button>

        {showIOSGuide && (
          <div
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-xs"
            role="dialog"
            aria-modal="true"
            aria-labelledby="ios-install-title"
          >
            <div className="w-full max-w-sm rounded-2xl border border-neutral-200 bg-white p-6 shadow-2xl dark:border-neutral-800 dark:bg-[#111816]">
              <div className="flex items-center justify-between gap-4">
                <h3
                  id="ios-install-title"
                  className="font-display text-lg font-bold text-neutral-900 dark:text-white"
                >
                  تثبيت التطبيق على iOS
                </h3>
                <button
                  type="button"
                  onClick={() => setShowIOSGuide(false)}
                  className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl text-neutral-500 hover:bg-neutral-100 dark:hover:bg-neutral-800"
                  aria-label="إغلاق"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>
              <ol className="mt-4 space-y-3 text-sm leading-relaxed text-neutral-700 dark:text-neutral-300">
                <li>1. افتح التطبيق في متصفح Safari.</li>
                <li>2. اضغط على زر المشاركة (Share) في شريط المتصفح بالأسفل.</li>
                <li>3. مرّر للأسفل واختر «إضافة إلى الشاشة الرئيسية» (Add to Home Screen).</li>
              </ol>
              <button
                type="button"
                onClick={() => setShowIOSGuide(false)}
                className="mt-6 min-h-[44px] w-full rounded-xl bg-[#093326] py-2.5 text-sm font-semibold text-white hover:bg-[#0D4735] dark:bg-[#C59B27] dark:text-[#0B0F0E]"
              >
                فهمت ذلك
              </button>
            </div>
          </div>
        )}
      </>
    );
  }

  if (variant === 'card') {
    return (
      <div className="space-y-3">
        <p className="text-xs leading-relaxed text-neutral-600 dark:text-neutral-400">
          {isEmbedded
            ? 'أنت تتصفح التطبيق حالياً داخل إطار معاينة. لتثبيت التطبيق على شاشة هاتف Android، افتح رابط التطبيق المباشر في متصفح Chrome ثم اضغط على «تثبيت التطبيق».'
            : isAndroid
              ? 'لتثبيت التطبيق على شاشة Android الرئيسية: افتح قائمة متصفح Chrome (⋮) في الأعلى واختر «تثبيت التطبيق» أو «إضافة إلى الشاشة الرئيسية».'
              : 'يدعم التطبيق التثبيت كتطبيق ويب تقدمي (PWA). في متصفح Chrome أو Edge على الهاتف أو الحاسوب، اختر «تثبيت التطبيق» من قائمة المتصفح أو شريط العنوان للوصول السريع والعمل دون إنترنت.'}
        </p>

        <button
          type="button"
          onClick={() => setShowAndroidGuide(true)}
          className="inline-flex min-h-[42px] w-full items-center justify-center gap-2 rounded-xl border border-[#093326]/20 bg-[#093326]/5 px-4 text-xs font-semibold text-[#093326] transition hover:bg-[#093326]/10 dark:border-[#C59B27]/35 dark:bg-[#C59B27]/10 dark:text-[#F0D78C] dark:hover:bg-[#C59B27]/20"
        >
          <Smartphone className="h-4 w-4 shrink-0" />
          <span>خطوات التثبيت على هواتف Android</span>
        </button>

        {showAndroidGuide && (
          <div
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-xs"
            role="dialog"
            aria-modal="true"
            aria-labelledby="android-install-title"
          >
            <div className="w-full max-w-sm rounded-2xl border border-neutral-200 bg-white p-6 shadow-2xl dark:border-neutral-800 dark:bg-[#111816]">
              <div className="flex items-center justify-between gap-4">
                <h3
                  id="android-install-title"
                  className="font-display text-lg font-bold text-neutral-900 dark:text-white"
                >
                  تثبيت التطبيق على Android
                </h3>
                <button
                  type="button"
                  onClick={() => setShowAndroidGuide(false)}
                  className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl text-neutral-500 hover:bg-neutral-100 dark:hover:bg-neutral-800"
                  aria-label="إغلاق"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>
              <ol className="mt-4 space-y-3 text-sm leading-relaxed text-neutral-700 dark:text-neutral-300">
                <li>1. افتح رابط التطبيق المباشر عبر HTTPS في متصفح Google Chrome (خارج إطار المعاينة).</li>
                <li>2. اضغط على زر «تثبيت التطبيق على الجهاز» عند ظهوره، أو افتح قائمة Chrome (⋮) في الزاوية العلوية.</li>
                <li>3. اختر «تثبيت التطبيق» (Install app) أو «إضافة إلى الشاشة الرئيسية» (Add to Home screen).</li>
                <li>4. بعد التثبيت سيظهر التطبيق بأيقونته وشاشة البداية ويعمل دون إنترنت عبر البيانات المحفوظة.</li>
              </ol>
              <button
                type="button"
                onClick={() => setShowAndroidGuide(false)}
                className="mt-6 min-h-[44px] w-full rounded-xl bg-[#093326] py-2.5 text-sm font-semibold text-white hover:bg-[#0D4735] dark:bg-[#C59B27] dark:text-[#0B0F0E]"
              >
                فهمت ذلك
              </button>
            </div>
          </div>
        )}
      </div>
    );
  }

  return null;
};
