import {
  AlertTriangle,
  ArrowDown,
  ArrowLeft,
  ArrowUp,
  Bell,
  Calculator,
  Check,
  Clock,
  Coins,
  Database,
  History,
  RefreshCw,
  Repeat,
  Settings,
  Share2,
  Wifi,
  WifiOff,
} from 'lucide-react';
import React, {useEffect, useState} from 'react';
import type {AppSettings, MarketSnapshot, SettingsSubTab, TabId} from '../types/market';
import {
  formatDateTimeShortAr,
  formatFxRate,
  formatGregorianDateAr,
  formatHijriDateAr,
  formatSar,
  formatTimeAr,
} from '../utils/formatters';
import {BrandLogo} from './BrandLogo';
import {PWAInstallButton} from './PWAInstallButton';
import {TrendIndicator} from './TrendIndicator';

interface DashboardViewProps {
  snapshot: MarketSnapshot | null;
  isLoading: boolean;
  isRefreshing: boolean;
  isOnline: boolean;
  isCachedData: boolean;
  errorMessage: string | null;
  settings: AppSettings;
  historyCount: number;
  unreadAlertsCount: number;
  onRefresh: () => void;
  onNavigate: (tab: TabId, settingsSubTab?: SettingsSubTab) => void;
}

export const DashboardView: React.FC<DashboardViewProps> = ({
  snapshot,
  isLoading,
  isRefreshing,
  isOnline,
  isCachedData,
  errorMessage,
  settings,
  historyCount,
  unreadAlertsCount,
  onRefresh,
  onNavigate,
}) => {
  const [now, setNow] = useState<Date>(() => new Date());
  const [shareCopied, setShareCopied] = useState(false);

  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(timer);
  }, []);

  const handleSharePrices = () => {
    if (!snapshot) return;
    const g24 = snapshot.gold.find((g) => g.id === '24k');
    const g21 = snapshot.gold.find((g) => g.id === '21k');
    const usd = snapshot.currencies.find((c) => c.code === 'USD');
    const summary = [
      'أسعار الذهب والعملات في السعودية:',
      g24 ? `ذهب عيار 24: ${formatSar(g24.currentSar)} ر.س/جم` : '',
      g21 ? `ذهب عيار 21: ${formatSar(g21.currentSar)} ر.س/جم` : '',
      usd ? `الدولار الأمريكي: ${formatFxRate(usd.sarPerUnit)} ر.س` : '',
      `التحديث: ${formatDateTimeShortAr(snapshot.fetchedAt)}`,
    ]
      .filter(Boolean)
      .join('\n');

    if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
      navigator.clipboard.writeText(summary).catch(() => {});
    }
    setShareCopied(true);
    setTimeout(() => setShareCopied(false), 2500);
  };

  const featuredGoldIds = ['24k', '21k', '18k', 'ounce'] as const;
  const featuredGold = snapshot
    ? featuredGoldIds
        .map((id) => snapshot.gold.find((g) => g.id === id))
        .filter((g): g is NonNullable<typeof g> => Boolean(g))
    : [];

  const featuredCurrencyCodes = ['USD', 'EUR', 'GBP', 'AED', 'KWD', 'EGP'];
  const featuredCurrencies = snapshot
    ? featuredCurrencyCodes
        .map((code) => snapshot.currencies.find((c) => c.code === code))
        .filter((c): c is NonNullable<typeof c> => Boolean(c))
    : [];

  const gold24 = snapshot?.gold.find((g) => g.id === '24k');
  const goldTrendDirection = gold24?.direction ?? 'flat';
  const hijriDate = settings.showHijriDate ? formatHijriDateAr(now) : '';

  const isPartialCached =
    snapshot && (snapshot.goldStatus === 'cached' || snapshot.currencyStatus === 'cached');

  return (
    <div className="space-y-6">
      {/* Offline Explicit Alert Banner */}
      {!isOnline && (
        <div
          role="status"
          className="flex items-start gap-3 rounded-2xl border border-amber-300 bg-amber-50 p-4 text-amber-950 dark:border-amber-800/60 dark:bg-amber-950/40 dark:text-amber-200"
        >
          <WifiOff className="mt-0.5 h-5 w-5 shrink-0 text-amber-700 dark:text-amber-400" />
          <div className="text-xs leading-relaxed sm:text-sm">
            <p className="font-bold">لا يوجد اتصال بالإنترنت حالياً — وضع العمل دون إنترنت</p>
            <p className="mt-0.5 opacity-90">
              الأسعار المعروضة هي آخر أسعار محفوظة بنجاح على جهازك وليست أسعاراً لحظية. سيتم التحديث تلقائياً فور عودة الاتصال.
            </p>
          </div>
        </div>
      )}

      {/* Upstream Error Banner while preserving cached data */}
      {isOnline && errorMessage && snapshot && (
        <div
          role="status"
          className="flex items-start gap-3 rounded-2xl border border-amber-300 bg-amber-50 p-4 text-amber-950 dark:border-amber-800/60 dark:bg-amber-950/40 dark:text-amber-200"
        >
          <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-amber-700 dark:text-amber-400" />
          <div className="text-xs leading-relaxed sm:text-sm">
            <p className="font-bold">تعذر الوصول إلى مزود البيانات حالياً</p>
            <p className="mt-0.5 opacity-90">
              {errorMessage} تم الاحتفاظ بآخر أسعار صحيحة محفوظة على جهازك دون استبدالها.
            </p>
          </div>
        </div>
      )}

      {/* Hero Brand & Live Status Card */}
      <section className="overflow-hidden rounded-3xl border border-[#093326]/15 bg-gradient-to-bl from-[#093326] via-[#0B2920] to-[#071612] p-5 text-white shadow-sm sm:p-7">
        <div className="flex flex-col gap-6 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex items-start gap-4">
            <BrandLogo size={54} className="mt-0.5 rounded-2xl shadow-md" />
            <div className="min-w-0">
              <h1 className="font-display text-xl font-extrabold tracking-tight text-white sm:text-2xl">
                أسعار الذهب والعملات السعودية
              </h1>
              <p className="mt-0.5 font-mono-num text-xs font-medium tracking-wide text-[#E5C158] sm:text-sm">
                Saudi Gold &amp; Currency
              </p>
              <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1.5 text-xs text-emerald-100/85 sm:text-sm">
                <span>{formatGregorianDateAr(now)}</span>
                {hijriDate && (
                  <>
                    <span className="text-emerald-300/40" aria-hidden="true">
                      ·
                    </span>
                    <span>{hijriDate}</span>
                  </>
                )}
                <span className="text-emerald-300/40" aria-hidden="true">
                  ·
                </span>
                <span className="inline-flex items-center gap-1.5 font-mono-num text-white">
                  <Clock className="h-3.5 w-3.5 text-[#E5C158]" />
                  {formatTimeAr(now)}
                </span>
              </div>
            </div>
          </div>

          <div className="flex flex-col items-stretch gap-3 sm:flex-row sm:items-center lg:flex-col lg:items-end">
            <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-xs">
              <span
                className={`inline-flex items-center gap-1.5 font-semibold ${
                  isOnline ? 'text-emerald-300' : 'text-amber-300'
                }`}
              >
                {isOnline ? <Wifi className="h-4 w-4" /> : <WifiOff className="h-4 w-4" />}
                {isOnline ? 'متصل بالإنترنت' : 'غير متصل بالإنترنت'}
              </span>
              <span className="text-emerald-200/40" aria-hidden="true">
                ·
              </span>
              <span className="text-emerald-100/85">
                آخر مزامنة:{' '}
                <strong className="font-mono-num font-semibold text-white">
                  {snapshot ? formatDateTimeShortAr(snapshot.fetchedAt) : 'جاري التحميل...'}
                </strong>
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <PWAInstallButton />
              {snapshot && (
                <button
                  type="button"
                  onClick={handleSharePrices}
                  aria-label="مشاركة ملخص الأسعار"
                  className="inline-flex min-h-[40px] items-center justify-center gap-2 rounded-xl border border-white/20 bg-white/10 px-3.5 py-2 text-xs font-semibold text-white transition hover:border-[#E5C158]/60 hover:bg-white/15"
                >
                  {shareCopied ? (
                    <>
                      <Check className="h-3.5 w-3.5 text-emerald-300" />
                      <span>تم نسخ الأسعار</span>
                    </>
                  ) : (
                    <>
                      <Share2 className="h-3.5 w-3.5 text-[#E5C158]" />
                      <span>مشاركة السعر</span>
                    </>
                  )}
                </button>
              )}
            </div>
          </div>
        </div>

        {/* Data Freshness & Per-Type Timestamps Banner */}
        <div className="mt-5 flex flex-col gap-3 border-t border-white/10 pt-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-2.5 text-xs leading-relaxed sm:items-center sm:text-sm">
            {isCachedData || !isOnline || isPartialCached ? (
              <>
                <Database className="mt-0.5 h-4 w-4 shrink-0 text-amber-300 sm:mt-0" />
                <p className="text-amber-100">
                  <strong>تنبيه:</strong> الأسعار المعروضة محفوظة من آخر اتصال ناجح وليست أسعاراً لحظية
                  {snapshot ? ` (${formatDateTimeShortAr(snapshot.fetchedAt)})` : ''}.
                </p>
              </>
            ) : (
              <>
                <span
                  className={`mt-0.5 inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full sm:mt-0 ${
                    goldTrendDirection === 'up'
                      ? 'bg-emerald-500/20 text-emerald-300'
                      : goldTrendDirection === 'down'
                        ? 'bg-rose-500/20 text-rose-300'
                        : 'bg-white/10 text-emerald-100'
                  }`}
                >
                  {goldTrendDirection === 'down' ? (
                    <ArrowDown className="h-3.5 w-3.5" />
                  ) : (
                    <ArrowUp className="h-3.5 w-3.5" />
                  )}
                </span>
                <p className="text-emerald-50/95">
                  <strong>حالة الأسعار:</strong> محدثة الآن من المصدر المباشر ·{' '}
                  <span className="text-[#E5C158]">
                    {goldTrendDirection === 'up'
                      ? 'مؤشر الذهب في اتجاه صاعد اليوم'
                      : goldTrendDirection === 'down'
                        ? 'مؤشر الذهب في اتجاه هابط اليوم'
                        : 'مؤشر الذهب مستقر مقارنة بالإغلاق السابق'}
                  </span>
                </p>
              </>
            )}
          </div>

          {snapshot && (
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-emerald-200/80">
              <span>الذهب: {snapshot.sources.gold}</span>
              <span aria-hidden="true">·</span>
              <span>العملات: {snapshot.sources.currency}</span>
            </div>
          )}
        </div>
      </section>

      {(errorMessage || (!isLoading && !isRefreshing)) && !snapshot && (
        <div
          role="status"
          className="flex flex-col gap-3 rounded-2xl border border-amber-300 bg-amber-50 p-4 text-amber-950 sm:flex-row sm:items-center sm:justify-between dark:border-amber-800/60 dark:bg-amber-950/40 dark:text-amber-200"
        >
          <div className="flex items-start gap-3">
            <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-amber-700 dark:text-amber-400" />
            <div>
              <p className="text-sm font-bold">
                {errorMessage ? 'تعذر تحميل الأسعار المباشرة حالياً' : 'بانتظار توفر أسعار محدثة'}
              </p>
              <p className="mt-0.5 text-xs leading-relaxed opacity-90">
                {errorMessage ||
                  'تأكد من اتصالك بالإنترنت ثم اضغط إعادة المحاولة لجلب أحدث أسعار الذهب والعملات.'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onRefresh}
            disabled={isRefreshing}
            className="inline-flex min-h-[40px] shrink-0 items-center justify-center gap-2 rounded-xl bg-[#093326] px-4 py-2 text-xs font-semibold text-white transition hover:bg-[#0E4A38] disabled:opacity-60 dark:bg-[#C59B27] dark:text-[#0B0F0E]"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${isRefreshing ? 'animate-spin' : ''}`} />
            <span>{isRefreshing ? 'جاري المحاولة...' : 'إعادة المحاولة'}</span>
          </button>
        </div>
      )}

      {/* Quick Action Bar */}
      <section aria-label="إجراءات سريعة" className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
        <button
          type="button"
          onClick={onRefresh}
          disabled={isRefreshing}
          className="flex min-h-[52px] items-center justify-center gap-2 rounded-2xl border border-[#093326]/15 bg-[#093326] px-4 py-3 text-xs font-semibold text-white transition hover:bg-[#0E4A38] disabled:opacity-60 sm:text-sm dark:border-[#C59B27]/30 dark:bg-[#C59B27] dark:text-[#0B0F0E] dark:hover:bg-[#D4AF37]"
        >
          <RefreshCw className={`h-4 w-4 shrink-0 ${isRefreshing ? 'animate-spin' : ''}`} />
          <span>تحديث الأسعار</span>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('gold')}
          className="flex min-h-[52px] items-center justify-center gap-2 rounded-2xl border border-neutral-200 bg-white px-3 py-3 text-xs font-semibold text-neutral-900 transition hover:border-[#C59B27] hover:bg-neutral-50 sm:text-sm dark:border-neutral-800 dark:bg-[#111816] dark:text-neutral-100 dark:hover:border-[#C59B27]/60"
        >
          <Calculator className="h-4 w-4 shrink-0 text-[#B5851B] dark:text-[#E5C158]" />
          <span>حاسبة الذهب</span>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('currencies')}
          className="flex min-h-[52px] items-center justify-center gap-2 rounded-2xl border border-neutral-200 bg-white px-3 py-3 text-xs font-semibold text-neutral-900 transition hover:border-[#C59B27] hover:bg-neutral-50 sm:text-sm dark:border-neutral-800 dark:bg-[#111816] dark:text-neutral-100 dark:hover:border-[#C59B27]/60"
        >
          <Repeat className="h-4 w-4 shrink-0 text-[#093326] dark:text-emerald-400" />
          <span>محول العملات</span>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('history')}
          className="flex min-h-[52px] items-center justify-center gap-2 rounded-2xl border border-neutral-200 bg-white px-3 py-3 text-xs font-semibold text-neutral-900 transition hover:border-[#C59B27] hover:bg-neutral-50 sm:text-sm dark:border-neutral-800 dark:bg-[#111816] dark:text-neutral-100 dark:hover:border-[#C59B27]/60"
        >
          <History className="h-4 w-4 shrink-0 text-neutral-600 dark:text-neutral-300" />
          <span>سجل الأسعار ({historyCount})</span>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('settings', 'alerts')}
          className="flex min-h-[52px] items-center justify-center gap-2 rounded-2xl border border-neutral-200 bg-white px-3 py-3 text-xs font-semibold text-neutral-900 transition hover:border-[#C59B27] hover:bg-neutral-50 sm:text-sm dark:border-neutral-800 dark:bg-[#111816] dark:text-neutral-100 dark:hover:border-[#C59B27]/60"
        >
          <Bell className="h-4 w-4 shrink-0 text-[#B5851B] dark:text-[#E5C158]" />
          <span>
            التنبيهات الذكية{unreadAlertsCount > 0 ? ` (${unreadAlertsCount})` : ''}
          </span>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('settings', 'general')}
          className="flex min-h-[52px] items-center justify-center gap-2 rounded-2xl border border-neutral-200 bg-white px-3 py-3 text-xs font-semibold text-neutral-900 transition hover:border-[#C59B27] hover:bg-neutral-50 sm:text-sm dark:border-neutral-800 dark:bg-[#111816] dark:text-neutral-100 dark:hover:border-[#C59B27]/60"
        >
          <Settings className="h-4 w-4 shrink-0 text-neutral-600 dark:text-neutral-300" />
          <span>الإعدادات</span>
        </button>
      </section>

      {/* Main 2-Column Dashboard Cards */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Gold Summary Card */}
        <section className="flex flex-col rounded-3xl border border-neutral-200 bg-white p-5 sm:p-6 lg:col-span-6 dark:border-neutral-800 dark:bg-[#111816]">
          <div className="flex items-center justify-between gap-4 border-b border-neutral-100 pb-4 dark:border-neutral-800">
            <div className="flex items-center gap-3">
              <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-[#C59B27]/12 text-[#9A721C] dark:bg-[#C59B27]/20 dark:text-[#E5C158]">
                <Coins className="h-5 w-5" />
              </div>
              <div>
                <h2 className="font-display text-lg font-bold text-neutral-950 dark:text-white">
                  أسعار الذهب في السعودية
                </h2>
                <p className="text-xs text-neutral-500 dark:text-neutral-400">
                  آخر تحديث للذهب:{' '}
                  <span className="font-mono-num">
                    {snapshot ? formatDateTimeShortAr(snapshot.goldUpdatedAt || snapshot.fetchedAt) : '—'}
                  </span>
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('gold')}
              className="inline-flex min-h-[40px] items-center gap-1.5 text-xs font-semibold text-[#093326] hover:underline dark:text-[#E5C158]"
            >
              <span>كامل الأسعار</span>
              <ArrowLeft className="h-4 w-4" />
            </button>
          </div>

          {isLoading && !snapshot ? (
            <div className="mt-4 space-y-3">
              {[1, 2, 3, 4].map((idx) => (
                <div
                  key={idx}
                  className="h-16 animate-pulse rounded-2xl bg-neutral-100 dark:bg-neutral-800/60"
                />
              ))}
            </div>
          ) : (
            <div className="mt-2 divide-y divide-neutral-100 dark:divide-neutral-800/80">
              {featuredGold.map((item) => (
                <div key={item.id} className="flex items-center justify-between gap-3 py-3.5">
                  <div>
                    <p className="font-display text-sm font-bold text-neutral-900 sm:text-base dark:text-white">
                      {item.labelAr}
                    </p>
                    <p className="mt-0.5 text-xs text-neutral-500 dark:text-neutral-400">
                      {item.unitAr} · السابق:{' '}
                      <span className="font-mono-num">{formatSar(item.previousSar)}</span> ر.س
                    </p>
                  </div>
                  <div className="text-left">
                    <p className="font-mono-num text-base font-bold text-neutral-950 sm:text-lg dark:text-white">
                      {formatSar(item.currentSar)}{' '}
                      <span className="text-xs font-medium text-neutral-500 dark:text-neutral-400">
                        ر.س
                      </span>
                    </p>
                    <div className="mt-0.5 flex justify-end">
                      <TrendIndicator
                        direction={item.direction}
                        changeAmount={item.changeSar}
                        changePercent={item.changePercent}
                      />
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}

          <div className="mt-auto border-t border-neutral-100 pt-4 dark:border-neutral-800">
            <button
              type="button"
              onClick={() => onNavigate('gold')}
              className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl bg-neutral-100 px-4 py-2.5 text-sm font-semibold text-neutral-900 transition hover:bg-[#C59B27]/15 dark:bg-neutral-800/80 dark:text-white dark:hover:bg-[#C59B27]/20"
            >
              <Calculator className="h-4 w-4 text-[#B5851B] dark:text-[#E5C158]" />
              <span>افتح جميع الأعيرة وحاسبة الذهب</span>
            </button>
          </div>
        </section>

        {/* Currencies Summary Card */}
        <section className="flex flex-col rounded-3xl border border-neutral-200 bg-white p-5 sm:p-6 lg:col-span-6 dark:border-neutral-800 dark:bg-[#111816]">
          <div className="flex items-center justify-between gap-4 border-b border-neutral-100 pb-4 dark:border-neutral-800">
            <div className="flex items-center gap-3">
              <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-[#093326]/10 text-[#093326] dark:bg-emerald-500/15 dark:text-emerald-400">
                <Repeat className="h-5 w-5" />
              </div>
              <div>
                <h2 className="font-display text-lg font-bold text-neutral-950 dark:text-white">
                  أسعار العملات مقابل الريال
                </h2>
                <p className="text-xs text-neutral-500 dark:text-neutral-400">
                  آخر تحديث للعملات:{' '}
                  <span className="font-mono-num">
                    {snapshot
                      ? formatDateTimeShortAr(snapshot.currencyUpdatedAt || snapshot.fetchedAt)
                      : '—'}
                  </span>
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('currencies')}
              className="inline-flex min-h-[40px] items-center gap-1.5 text-xs font-semibold text-[#093326] hover:underline dark:text-[#E5C158]"
            >
              <span>14 عملة</span>
              <ArrowLeft className="h-4 w-4" />
            </button>
          </div>

          {isLoading && !snapshot ? (
            <div className="mt-4 space-y-3">
              {[1, 2, 3, 4, 5, 6].map((idx) => (
                <div
                  key={idx}
                  className="h-12 animate-pulse rounded-2xl bg-neutral-100 dark:bg-neutral-800/60"
                />
              ))}
            </div>
          ) : (
            <div className="mt-2 divide-y divide-neutral-100 dark:divide-neutral-800/80">
              {featuredCurrencies.map((cur) => (
                <div key={cur.code} className="flex items-center justify-between gap-3 py-3">
                  <div className="flex items-center gap-3">
                    <span className="flex h-9 w-11 shrink-0 items-center justify-center rounded-xl bg-neutral-100 font-mono-num text-xs font-bold text-neutral-800 dark:bg-neutral-800 dark:text-neutral-200">
                      {cur.code}
                    </span>
                    <div>
                      <p className="text-sm font-bold text-neutral-900 dark:text-white">
                        {cur.nameAr}
                      </p>
                      <p className="text-xs text-neutral-500 dark:text-neutral-400">
                        {cur.countryAr}
                      </p>
                    </div>
                  </div>
                  <div className="text-left">
                    <p className="font-mono-num text-sm font-bold text-neutral-950 sm:text-base dark:text-white">
                      {formatFxRate(cur.sarPerUnit)}{' '}
                      <span className="text-xs font-medium text-neutral-500 dark:text-neutral-400">
                        ر.س
                      </span>
                    </p>
                    <div className="mt-0.5 flex justify-end">
                      <TrendIndicator
                        direction={cur.direction}
                        changeAmount={cur.changeSar}
                        changePercent={cur.changePercent}
                        decimals={4}
                        compact
                      />
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}

          <div className="mt-auto border-t border-neutral-100 pt-4 dark:border-neutral-800">
            <button
              type="button"
              onClick={() => onNavigate('currencies')}
              className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl bg-neutral-100 px-4 py-2.5 text-sm font-semibold text-neutral-900 transition hover:bg-[#093326]/10 dark:bg-neutral-800/80 dark:text-white dark:hover:bg-emerald-500/15"
            >
              <Repeat className="h-4 w-4 text-[#093326] dark:text-emerald-400" />
              <span>عرض كافة العملات ومحول العملات</span>
            </button>
          </div>
        </section>
      </div>

      {/* Advisory Note */}
      <p className="text-center text-xs leading-relaxed text-neutral-500 dark:text-neutral-400">
        تنويه: الأسعار المعروضة استرشادية مستمدة من أسعار الصرف والذهب الفورية العالمية، وقد تختلف أسعار البيع والشراء والمصنعية بين محلات الذهب وشركات الصرافة.
      </p>
    </div>
  );
};
