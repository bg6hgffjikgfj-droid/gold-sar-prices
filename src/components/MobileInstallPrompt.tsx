import {Download, Share, Smartphone, X} from 'lucide-react';
import React, {useEffect, useState} from 'react';
import {usePWAInstall} from '../hooks/usePWAInstall';
import {BrandLogo} from './BrandLogo';

const INSTALL_DISMISS_KEY = 'saudi_gold_pwa_prompt_dismissed_ts';
const DISMISS_COOLDOWN_MS = 7 * 24 * 60 * 60 * 1000; // 7 days so it never repeats intrusively

function isPromptRecentlyDismissed(): boolean {
  try {
    const raw = localStorage.getItem(INSTALL_DISMISS_KEY);
    if (!raw) return false;
    const ts = Number(raw);
    return Number.isFinite(ts) && Date.now() - ts < DISMISS_COOLDOWN_MS;
  } catch {
    return false;
  }
}

export const MobileInstallPrompt: React.FC = () => {
  const {
    isInstallable,
    isInstalled,
    isIOS,
    isAndroid,
    isEmbedded,
    isNativeCapacitor,
    install,
  } = usePWAInstall();

  const [dismissed, setDismissed] = useState<boolean>(() => isPromptRecentlyDismissed());
  const [readyToShow, setReadyToShow] = useState<boolean>(false);
  const [isPrompting, setIsPrompting] = useState<boolean>(false);
  const [showManualGuide, setShowManualGuide] = useState<boolean>(false);

  // Subtle delay so splash screen clears cleanly and the banner feels non-intrusive
  useEffect(() => {
    if (isInstalled || isNativeCapacitor || dismissed) return;
    const timer = setTimeout(() => setReadyToShow(true), 2200);
    return () => clearTimeout(timer);
  }, [isInstalled, isNativeCapacitor, dismissed]);

  if (isInstalled || isNativeCapacitor || dismissed || !readyToShow) {
    return null;
  }

  const handleDismiss = () => {
    setDismissed(true);
    setShowManualGuide(false);
    try {
      localStorage.setItem(INSTALL_DISMISS_KEY, String(Date.now()));
    } catch {
      // Ignore storage failures
    }
  };

  const handleInstallClick = async () => {
    if (isInstallable) {
      setIsPrompting(true);
      try {
        const accepted = await install();
        if (accepted) {
          setShowManualGuide(false);
        }
      } finally {
        setIsPrompting(false);
      }
      return;
    }
    setShowManualGuide(true);
  };

  return (
    <>
      <aside
        aria-label="تثبيت التطبيق"
        className="fixed inset-x-3 bottom-[76px] z-40 mx-auto max-w-md md:inset-x-auto md:bottom-6 md:left-6 md:mx-0 md:w-[390px]"
      >
        <div className="overflow-hidden rounded-2xl border border-[#C59B27]/45 bg-gradient-to-bl from-[#0B3B2C] via-[#093326] to-[#061C15] p-3.5 text-white shadow-2xl backdrop-blur-md">
          <div className="flex items-start justify-between gap-3">
            <div className="flex min-w-0 items-start gap-3">
              <BrandLogo size={42} className="mt-0.5 rounded-xl shadow-sm" />
              <div className="min-w-0">
                <p className="font-display text-sm font-extrabold text-white">
                  تثبيت تطبيق أسعار الذهب والعملات
                </p>
                <p className="mt-0.5 text-xs leading-relaxed text-emerald-100/85">
                  أضفه إلى شاشتك الرئيسية للوصول الفوري ومتابعة الأسعار حتى دون إنترنت.
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={handleDismiss}
              aria-label="إغلاق رسالة التثبيت"
              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl text-emerald-100/75 transition hover:bg-white/10 hover:text-white"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <div className="mt-3 flex items-center gap-2 border-t border-white/10 pt-3">
            <button
              type="button"
              onClick={handleInstallClick}
              disabled={isPrompting}
              className="inline-flex min-h-[42px] flex-1 items-center justify-center gap-2 rounded-xl bg-[#C59B27] px-4 text-xs font-bold text-[#0B0F0E] shadow-xs transition hover:bg-[#D4AF37] disabled:opacity-60"
            >
              {isIOS && !isInstallable ? (
                <Share className="h-4 w-4 shrink-0" />
              ) : (
                <Download className="h-4 w-4 shrink-0" />
              )}
              <span>{isPrompting ? 'جاري التثبيت...' : 'تثبيت التطبيق'}</span>
            </button>

            <button
              type="button"
              onClick={handleDismiss}
              className="inline-flex min-h-[42px] items-center justify-center rounded-xl border border-white/15 bg-white/5 px-4 text-xs font-semibold text-emerald-50 transition hover:bg-white/10"
            >
              لاحقاً
            </button>
          </div>
        </div>
      </aside>

      {showManualGuide && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          aria-labelledby="pwa-manual-install-title"
        >
          <div className="w-full max-w-sm rounded-3xl border border-[#C59B27]/35 bg-white p-6 shadow-2xl dark:border-[#C59B27]/30 dark:bg-[#111816]">
            <div className="flex items-center justify-between gap-4 border-b border-neutral-100 pb-3.5 dark:border-neutral-800">
              <div className="flex items-center gap-2.5">
                <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#093326] text-[#E5C158]">
                  {isIOS ? <Share className="h-4 w-4" /> : <Smartphone className="h-4 w-4" />}
                </div>
                <h3
                  id="pwa-manual-install-title"
                  className="font-display text-base font-bold text-neutral-950 dark:text-white"
                >
                  {isIOS
                    ? 'تثبيت التطبيق على iPhone / iPad'
                    : isAndroid
                      ? 'تثبيت التطبيق على Android'
                      : 'تثبيت التطبيق على جهازك'}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setShowManualGuide(false)}
                className="flex min-h-[40px] min-w-[40px] items-center justify-center rounded-xl text-neutral-500 hover:bg-neutral-100 dark:hover:bg-neutral-800"
                aria-label="إغلاق"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {isIOS ? (
              <ol className="mt-4 space-y-3 text-sm leading-relaxed text-neutral-700 dark:text-neutral-300">
                <li>1. افتح التطبيق عبر متصفح Safari.</li>
                <li>2. اضغط على زر المشاركة (Share) في شريط المتصفح بالأسفل.</li>
                <li>3. مرّر للأسفل واختر «إضافة إلى الشاشة الرئيسية» (Add to Home Screen).</li>
                <li>4. اضغط «إضافة» ليظهر التطبيق بأيقونته على شاشتك.</li>
              </ol>
            ) : (
              <ol className="mt-4 space-y-3 text-sm leading-relaxed text-neutral-700 dark:text-neutral-300">
                {isEmbedded && (
                  <li>
                    1. أنت تتصفح داخل إطار معاينة؛ افتح رابط التطبيق المباشر في متصفح Chrome أو Edge خارج الإطار لتفعيل التثبيت الفوري.
                  </li>
                )}
                <li>
                  {isEmbedded ? '2.' : '1.'} افتح قائمة المتصفح (⋮) في الزاوية العلوية (أو أيقونة التثبيت في شريط العنوان على الحاسوب).
                </li>
                <li>
                  {isEmbedded ? '3.' : '2.'} اختر «تثبيت التطبيق» (Install app) أو «إضافة إلى الشاشة الرئيسية».
                </li>
                <li>
                  {isEmbedded ? '4.' : '3.'} أكد التثبيت ليعمل التطبيق كتطبيق مستقل ويدعم التشغيل دون إنترنت.
                </li>
              </ol>
            )}

            <div className="mt-6 flex gap-2">
              <button
                type="button"
                onClick={() => setShowManualGuide(false)}
                className="min-h-[44px] flex-1 rounded-xl bg-[#093326] py-2.5 text-sm font-semibold text-white hover:bg-[#0D4735] dark:bg-[#C59B27] dark:text-[#0B0F0E]"
              >
                فهمت ذلك
              </button>
              <button
                type="button"
                onClick={handleDismiss}
                className="min-h-[44px] rounded-xl border border-neutral-200 px-4 text-xs font-semibold text-neutral-700 hover:bg-neutral-50 dark:border-neutral-700 dark:text-neutral-300 dark:hover:bg-neutral-800"
              >
                عدم الإظهار لاحقاً
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
};
