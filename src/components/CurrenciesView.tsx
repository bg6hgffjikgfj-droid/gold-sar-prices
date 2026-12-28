import {ArrowLeftRight, Check, RefreshCw, Search, Share2, WifiOff, X} from 'lucide-react';
import React, {useMemo, useState} from 'react';
import type {MarketSnapshot} from '../types/market';
import {
  CURRENCY_SYMBOLS,
  formatDateTimeShortAr,
  formatFxRate,
  formatSar,
} from '../utils/formatters';
import {TrendIndicator} from './TrendIndicator';

interface CurrenciesViewProps {
  snapshot: MarketSnapshot | null;
  isLoading: boolean;
  isRefreshing: boolean;
  isOnline?: boolean;
  isCachedData?: boolean;
  onRefresh: () => void;
}

interface SelectableCurrency {
  code: string;
  nameAr: string;
  sarPerUnit: number;
}

export const CurrenciesView: React.FC<CurrenciesViewProps> = ({
  snapshot,
  isLoading,
  isRefreshing,
  isOnline = true,
  isCachedData = false,
  onRefresh,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [amountInput, setAmountInput] = useState('100');
  const [fromCode, setFromCode] = useState('USD');
  const [toCode, setToCode] = useState('SAR');
  const [showInverse, setShowInverse] = useState(false);
  const [convCopied, setConvCopied] = useState(false);

  const allSelectableCurrencies = useMemo<SelectableCurrency[]>(() => {
    const sarOption: SelectableCurrency = {
      code: 'SAR',
      nameAr: 'الريال السعودي',
      sarPerUnit: 1,
    };
    const list =
      snapshot?.currencies.map((c) => ({
        code: c.code,
        nameAr: c.nameAr,
        sarPerUnit: c.sarPerUnit,
      })) ?? [];
    return [sarOption, ...list];
  }, [snapshot]);

  const filteredCurrencies = useMemo(() => {
    if (!snapshot) return [];
    const q = searchQuery.trim().toLowerCase();
    if (!q) return snapshot.currencies;
    return snapshot.currencies.filter(
      (c) =>
        c.code.toLowerCase().includes(q) ||
        c.nameAr.includes(searchQuery.trim()) ||
        c.nameEn.toLowerCase().includes(q) ||
        c.countryAr.includes(searchQuery.trim()),
    );
  }, [snapshot, searchQuery]);

  const conversion = useMemo(() => {
    const amountRaw = Number.parseFloat(amountInput);
    const amount = Number.isFinite(amountRaw) && amountRaw >= 0 ? amountRaw : 0;
    const fromCur = allSelectableCurrencies.find((c) => c.code === fromCode);
    const toCur = allSelectableCurrencies.find((c) => c.code === toCode);

    if (!fromCur || !toCur || fromCur.sarPerUnit <= 0 || toCur.sarPerUnit <= 0) {
      return {convertedAmount: 0, valueInSar: 0, unitRate: 0};
    }

    const valueInSar = amount * fromCur.sarPerUnit;
    const convertedAmount = valueInSar / toCur.sarPerUnit;
    const unitRate = fromCur.sarPerUnit / toCur.sarPerUnit;

    return {convertedAmount, valueInSar, unitRate};
  }, [amountInput, fromCode, toCode, allSelectableCurrencies]);

  const handleSwap = () => {
    setFromCode(toCode);
    setToCode(fromCode);
  };

  const handleShareConversion = () => {
    if (conversion.convertedAmount <= 0) return;
    const text = `تحويل العملات: ${amountInput || '0'} ${fromCode} = ${formatSar(
      conversion.convertedAmount,
      conversion.convertedAmount < 10 ? 4 : 2,
    )} ${toCode}`;
    if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
      navigator.clipboard.writeText(text).catch(() => {});
    }
    setConvCopied(true);
    setTimeout(() => setConvCopied(false), 2500);
  };

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="font-display text-2xl font-extrabold text-neutral-950 dark:text-white">
            أسعار العملات مقابل الريال السعودي
          </h1>
          <p className="mt-1 text-xs text-neutral-500 sm:text-sm dark:text-neutral-400">
            أسعار الصرف المباشرة لأهم 14 عملة عربية وعالمية مع محول العملات الفوري
            {snapshot ? ` · آخر تحديث: ${formatDateTimeShortAr(snapshot.fetchedAt)}` : ''}
          </p>
        </div>

        <button
          type="button"
          onClick={onRefresh}
          disabled={isRefreshing}
          className="inline-flex min-h-[44px] items-center justify-center gap-2 self-start rounded-xl border border-neutral-200 bg-white px-4 py-2 text-xs font-semibold text-neutral-800 transition hover:border-[#C59B27] dark:border-neutral-800 dark:bg-[#111816] dark:text-neutral-100"
        >
          <RefreshCw className={`h-4 w-4 ${isRefreshing ? 'animate-spin' : ''}`} />
          <span>تحديث العملات</span>
        </button>
      </div>

      {(!isOnline || isCachedData || snapshot?.currencyStatus === 'cached') && snapshot && (
        <div
          role="status"
          className="flex items-start gap-3 rounded-2xl border border-amber-300 bg-amber-50 p-3.5 text-amber-950 dark:border-amber-800/60 dark:bg-amber-950/40 dark:text-amber-200"
        >
          <WifiOff className="mt-0.5 h-4 w-4 shrink-0 text-amber-700 dark:text-amber-400" />
          <p className="text-xs leading-relaxed sm:text-sm">
            <strong>وضع عدم الاتصال / بيانات محفوظة:</strong> هذه أسعار آخر تحديث محفوظة بتاريخ{' '}
            <span className="font-mono-num font-bold">
              {formatDateTimeShortAr(snapshot.currencyUpdatedAt || snapshot.fetchedAt)}
            </span>{' '}
            وليست أسعاراً مباشرة، ويعمل المحوّل حالياً وفق آخر أسعار محفوظة وسيتم التحديث تلقائياً فور عودة الإنترنت.
          </p>
        </div>
      )}

      {/* Currency Converter Card */}
      <section className="rounded-3xl border border-[#093326]/20 bg-white p-5 sm:p-6 dark:border-[#C59B27]/25 dark:bg-[#111816]">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-neutral-100 pb-4 dark:border-neutral-800">
          <div>
            <h2 className="font-display text-lg font-bold text-neutral-950 dark:text-white">
              محول العملات الفوري
            </h2>
            <p className="text-xs text-neutral-500 dark:text-neutral-400">
              حوّل أي مبلغ بين العملات واعرف قيمته المقابلة بالريال السعودي مباشرة
            </p>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {['1', '100', '500', '1000'].map((val) => (
              <button
                key={val}
                type="button"
                onClick={() => setAmountInput(val)}
                className="min-h-[36px] rounded-lg border border-neutral-200 bg-neutral-50 px-3 font-mono-num text-xs font-semibold text-neutral-700 hover:border-[#C59B27] dark:border-neutral-800 dark:bg-[#17211E] dark:text-neutral-200"
              >
                {val}
              </button>
            ))}
          </div>
        </div>

        <div className="mt-5 grid grid-cols-1 items-end gap-4 lg:grid-cols-12">
          {/* Amount */}
          <div className="lg:col-span-3">
            <label
              htmlFor="converter-amount"
              className="block text-xs font-semibold text-neutral-700 dark:text-neutral-300"
            >
              المبلغ
            </label>
            <input
              id="converter-amount"
              type="number"
              min="0"
              step="any"
              inputMode="decimal"
              value={amountInput}
              onChange={(e) => setAmountInput(e.target.value)}
              className="mt-1.5 min-h-[48px] w-full rounded-xl border border-neutral-300 bg-white px-3.5 py-2 font-mono-num text-lg font-bold text-neutral-950 focus:border-[#C59B27] focus:outline-none dark:border-neutral-700 dark:bg-[#0B0F0E] dark:text-white"
            />
          </div>

          {/* From Currency */}
          <div className="lg:col-span-4">
            <label
              htmlFor="converter-from"
              className="block text-xs font-semibold text-neutral-700 dark:text-neutral-300"
            >
              من عملة
            </label>
            <select
              id="converter-from"
              value={fromCode}
              onChange={(e) => setFromCode(e.target.value)}
              className="mt-1.5 min-h-[48px] w-full rounded-xl border border-neutral-300 bg-white px-3.5 py-2 text-sm font-semibold text-neutral-950 focus:border-[#C59B27] focus:outline-none dark:border-neutral-700 dark:bg-[#0B0F0E] dark:text-white"
            >
              {allSelectableCurrencies.map((c) => (
                <option key={c.code} value={c.code}>
                  {c.nameAr} ({c.code})
                </option>
              ))}
            </select>
          </div>

          {/* Swap Button */}
          <div className="flex justify-center lg:col-span-1">
            <button
              type="button"
              onClick={handleSwap}
              aria-label="تبديل العملتين"
              className="flex min-h-[48px] min-w-[48px] items-center justify-center rounded-xl border border-neutral-200 bg-neutral-50 text-[#093326] transition hover:border-[#C59B27] hover:bg-[#C59B27]/15 dark:border-neutral-700 dark:bg-[#17211E] dark:text-[#E5C158]"
            >
              <ArrowLeftRight className="h-5 w-5" />
            </button>
          </div>

          {/* To Currency */}
          <div className="lg:col-span-4">
            <label
              htmlFor="converter-to"
              className="block text-xs font-semibold text-neutral-700 dark:text-neutral-300"
            >
              إلى عملة
            </label>
            <select
              id="converter-to"
              value={toCode}
              onChange={(e) => setToCode(e.target.value)}
              className="mt-1.5 min-h-[48px] w-full rounded-xl border border-neutral-300 bg-white px-3.5 py-2 text-sm font-semibold text-neutral-950 focus:border-[#C59B27] focus:outline-none dark:border-neutral-700 dark:bg-[#0B0F0E] dark:text-white"
            >
              {allSelectableCurrencies.map((c) => (
                <option key={c.code} value={c.code}>
                  {c.nameAr} ({c.code})
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Result Box */}
        <div className="mt-5 grid grid-cols-1 gap-4 rounded-2xl bg-[#093326] p-5 text-white sm:grid-cols-2 sm:items-center">
          <div>
            <p className="text-xs text-emerald-100/80">النتيجة المحوّلة</p>
            <p className="mt-1 font-mono-num text-2xl font-extrabold text-[#F5DF96] sm:text-3xl">
              {formatSar(conversion.convertedAmount, conversion.convertedAmount < 10 ? 4 : 2)}{' '}
              <span className="text-sm font-semibold text-white">
                {CURRENCY_SYMBOLS[toCode] || toCode} ({toCode})
              </span>
            </p>
            <p className="mt-1 font-mono-num text-xs text-emerald-100/80">
              1 {fromCode} = {formatFxRate(conversion.unitRate)} {toCode}
            </p>
          </div>

          <div className="border-t border-white/15 pt-3 sm:border-r sm:border-t-0 sm:pr-5 sm:pt-0">
            <p className="text-xs text-emerald-100/80">القيمة المعادلة بالريال السعودي</p>
            <p className="mt-1 font-mono-num text-xl font-bold text-white sm:text-2xl">
              {formatSar(conversion.valueInSar, conversion.valueInSar < 10 ? 4 : 2)}{' '}
              <span className="text-xs font-medium text-[#E5C158]">ر.س (SAR)</span>
            </p>
          </div>

          {conversion.convertedAmount > 0 && (
            <div className="border-t border-white/15 pt-3 sm:col-span-2 flex justify-end">
              <button
                type="button"
                onClick={handleShareConversion}
                aria-label="مشاركة نتيجة تحويل العملة"
                className="inline-flex min-h-[38px] items-center justify-center gap-2 rounded-xl border border-white/20 bg-white/10 px-4 py-2 text-xs font-semibold text-white transition hover:border-[#E5C158]/70 hover:bg-white/15"
              >
                {convCopied ? (
                  <>
                    <Check className="h-3.5 w-3.5 text-emerald-300" />
                    <span>تم نسخ نتيجة التحويل</span>
                  </>
                ) : (
                  <>
                    <Share2 className="h-3.5 w-3.5 text-[#E5C158]" />
                    <span>مشاركة نتيجة التحويل</span>
                  </>
                )}
              </button>
            </div>
          )}
        </div>
      </section>

      {/* Search & Display Mode Bar */}
      <section className="rounded-3xl border border-neutral-200 bg-white p-4 sm:p-6 dark:border-neutral-800 dark:bg-[#111816]">
        <div className="flex flex-col gap-3 border-b border-neutral-100 pb-4 sm:flex-row sm:items-center sm:justify-between dark:border-neutral-800">
          <div className="relative flex-1 sm:max-w-md">
            <Search className="pointer-events-none absolute right-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-neutral-400" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="ابحث عن عملة (مثال: الدولار، المصري، USD، TRY)..."
              className="min-h-[44px] w-full rounded-xl border border-neutral-200 bg-neutral-50 pr-10 pl-10 text-sm text-neutral-900 placeholder:text-neutral-400 focus:border-[#C59B27] focus:bg-white focus:outline-none dark:border-neutral-800 dark:bg-[#0B0F0E] dark:text-white"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                aria-label="مسح البحث"
                className="absolute left-2 top-1/2 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-lg text-neutral-400 hover:text-neutral-700 dark:hover:text-neutral-200"
              >
                <X className="h-4 w-4" />
              </button>
            )}
          </div>

          <div className="flex items-center gap-1 rounded-xl bg-neutral-100 p-1 dark:bg-[#0B0F0E]">
            <button
              type="button"
              onClick={() => setShowInverse(false)}
              className={`min-h-[38px] rounded-lg px-3 text-xs font-semibold transition ${
                !showInverse
                  ? 'bg-white text-[#093326] shadow-xs dark:bg-[#17211E] dark:text-[#E5C158]'
                  : 'text-neutral-600 dark:text-neutral-400'
              }`}
            >
              قيمة العملة بالريال
            </button>
            <button
              type="button"
              onClick={() => setShowInverse(true)}
              className={`min-h-[38px] rounded-lg px-3 text-xs font-semibold transition ${
                showInverse
                  ? 'bg-white text-[#093326] shadow-xs dark:bg-[#17211E] dark:text-[#E5C158]'
                  : 'text-neutral-600 dark:text-neutral-400'
              }`}
            >
              قيمة الريال بالعملة
            </button>
          </div>
        </div>

        {isLoading && !snapshot ? (
          <div className="mt-4 space-y-3">
            {[1, 2, 3, 4, 5, 6].map((n) => (
              <div
                key={n}
                className="h-16 animate-pulse rounded-2xl bg-neutral-100 dark:bg-neutral-800/60"
              />
            ))}
          </div>
        ) : !snapshot ? (
          <div className="py-12 text-center">
            <p className="text-sm font-semibold text-neutral-700 dark:text-neutral-300">
              لا توجد أسعار عملات محفوظة محلياً بعد.
            </p>
            <p className="mt-1 text-xs text-neutral-500 dark:text-neutral-400">
              اتصل بالإنترنت واضغط «تحديث العملات» لحفظ الأسعار للعمل دون إنترنت لاحقاً.
            </p>
            <button
              type="button"
              onClick={onRefresh}
              disabled={isRefreshing}
              className="mt-4 min-h-[42px] rounded-xl bg-[#093326] px-4 text-xs font-semibold text-white hover:bg-[#0E4A38] disabled:opacity-60 dark:bg-[#C59B27] dark:text-[#0B0F0E]"
            >
              محاولة التحديث الآن
            </button>
          </div>
        ) : filteredCurrencies.length === 0 ? (
          <div className="py-12 text-center">
            <p className="text-sm font-semibold text-neutral-700 dark:text-neutral-300">
              لا توجد عملة مطابقة لعبارة البحث «{searchQuery}»
            </p>
            <button
              type="button"
              onClick={() => setSearchQuery('')}
              className="mt-3 min-h-[40px] rounded-xl bg-neutral-100 px-4 text-xs font-semibold text-neutral-800 hover:bg-neutral-200 dark:bg-neutral-800 dark:text-neutral-200"
            >
              عرض جميع العملات
            </button>
          </div>
        ) : (
          <div className="mt-2 divide-y divide-neutral-100 dark:divide-neutral-800/80">
            {filteredCurrencies.map((cur) => (
              <div
                key={cur.code}
                className="flex flex-col gap-3 py-4 sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="flex items-center gap-3.5">
                  <div className="flex h-11 w-14 shrink-0 items-center justify-center rounded-2xl border border-neutral-200 bg-neutral-50 font-mono-num text-sm font-bold text-[#093326] dark:border-neutral-700 dark:bg-[#17211E] dark:text-[#E5C158]">
                    {cur.code}
                  </div>
                  <div>
                    <h3 className="font-display text-base font-bold text-neutral-950 dark:text-white">
                      {cur.nameAr}
                    </h3>
                    <p className="text-xs text-neutral-500 dark:text-neutral-400">
                      {cur.countryAr} · {cur.nameEn}
                    </p>
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-4 sm:justify-end sm:gap-6">
                  <div>
                    <p className="text-[11px] text-neutral-500 dark:text-neutral-400">
                      السعر السابق
                    </p>
                    <p className="font-mono-num text-xs font-semibold text-neutral-700 sm:text-sm dark:text-neutral-300">
                      {formatFxRate(cur.prevSarPerUnit)} ر.س
                    </p>
                  </div>

                  <div className="min-w-[125px] text-left">
                    <p className="text-[11px] text-neutral-500 dark:text-neutral-400">
                      {showInverse ? `1 ر.س =` : `1 ${cur.code} =`}
                    </p>
                    <p className="font-mono-num text-base font-bold text-neutral-950 sm:text-lg dark:text-white">
                      {showInverse
                        ? `${formatFxRate(cur.unitsPerSar)} ${cur.code}`
                        : `${formatFxRate(cur.sarPerUnit)} ر.س`}
                    </p>
                  </div>

                  <div className="min-w-[130px] text-left">
                    <p className="text-[11px] text-neutral-500 dark:text-neutral-400">
                      التغير اليومي
                    </p>
                    <div className="mt-0.5 flex justify-end">
                      <TrendIndicator
                        direction={cur.direction}
                        changeAmount={cur.changeSar}
                        changePercent={cur.changePercent}
                        decimals={4}
                      />
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => {
                      setFromCode(cur.code);
                      setToCode('SAR');
                      window.scrollTo({top: 0, behavior: 'smooth'});
                    }}
                    className="min-h-[40px] rounded-xl border border-neutral-200 px-3.5 text-xs font-semibold text-[#093326] transition hover:border-[#C59B27] hover:bg-[#C59B27]/10 dark:border-neutral-700 dark:text-[#E5C158]"
                  >
                    تحويل
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
};
