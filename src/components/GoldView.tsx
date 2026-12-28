import {AlertCircle, Calculator, Check, Coins, RefreshCw, Share2, WifiOff} from 'lucide-react';
import React, {useEffect, useMemo, useState} from 'react';
import type {AppSettings, GoldItem, MarketSnapshot} from '../types/market';
import {formatDateTimeShortAr, formatSar} from '../utils/formatters';
import {TrendIndicator} from './TrendIndicator';

interface GoldViewProps {
  snapshot: MarketSnapshot | null;
  isLoading: boolean;
  isRefreshing: boolean;
  isOnline?: boolean;
  isCachedData?: boolean;
  settings: AppSettings;
  onRefresh: () => void;
}

type WeightUnit = 'gram' | 'ounce' | 'kilo';

export const GoldView: React.FC<GoldViewProps> = ({
  snapshot,
  isLoading,
  isRefreshing,
  isOnline = true,
  isCachedData = false,
  settings,
  onRefresh,
}) => {
  const [selectedKaratId, setSelectedKaratId] = useState<GoldItem['id']>(settings.defaultKarat);
  const [weightInput, setWeightInput] = useState<string>('10');
  const [weightUnit, setWeightUnit] = useState<WeightUnit>('gram');
  const [makingFeePerGram, setMakingFeePerGram] = useState<string>('0');
  const [calcCopied, setCalcCopied] = useState<boolean>(false);

  useEffect(() => {
    setSelectedKaratId(settings.defaultKarat);
  }, [settings.defaultKarat]);

  const karatOptions = useMemo(() => {
    if (!snapshot) return [];
    return snapshot.gold.filter((g) =>
      ['24k', '22k', '21k', '18k', '14k', '12k'].includes(g.id),
    );
  }, [snapshot]);

  const activeKaratItem = useMemo(() => {
    return (
      karatOptions.find((g) => g.id === selectedKaratId) ||
      karatOptions[0] ||
      null
    );
  }, [karatOptions, selectedKaratId]);

  const calculation = useMemo(() => {
    if (!activeKaratItem) {
      return {grams: 0, rawGoldSar: 0, makingTotalSar: 0, totalSar: 0};
    }
    const rawWeight = Number.parseFloat(weightInput);
    const weight = Number.isFinite(rawWeight) && rawWeight > 0 ? rawWeight : 0;

    const unitMultiplier =
      weightUnit === 'ounce' ? 31.1034768 : weightUnit === 'kilo' ? 1000 : 1;
    const grams = weight * unitMultiplier;

    const feeRaw = Number.parseFloat(makingFeePerGram);
    const fee = Number.isFinite(feeRaw) && feeRaw > 0 ? feeRaw : 0;

    const rawGoldSar = grams * activeKaratItem.currentSar;
    const makingTotalSar = grams * fee;
    const totalSar = rawGoldSar + makingTotalSar;

    return {grams, rawGoldSar, makingTotalSar, totalSar};
  }, [activeKaratItem, weightInput, weightUnit, makingFeePerGram]);

  const handleShareCalculation = () => {
    if (!activeKaratItem || calculation.totalSar <= 0) return;
    const text = [
      `حساب قيمة الذهب (${activeKaratItem.shortLabelAr}):`,
      `الوزن: ${formatSar(calculation.grams)} جم`,
      `الإجمالي التقديري: ${formatSar(calculation.totalSar)} ر.س`,
    ].join('\n');

    if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
      navigator.clipboard.writeText(text).catch(() => {});
    }
    setCalcCopied(true);
    setTimeout(() => setCalcCopied(false), 2500);
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="font-display text-2xl font-extrabold text-neutral-950 dark:text-white">
            أسعار الذهب في السعودية
          </h1>
          <p className="mt-1 text-xs text-neutral-500 sm:text-sm dark:text-neutral-400">
            متابعة حية لجميع الأعيرة والأونصة والكيلو بالريال السعودي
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
          <span>تحديث أسعار الذهب</span>
        </button>
      </div>

      {(!isOnline || isCachedData || snapshot?.goldStatus === 'cached') && snapshot && (
        <div
          role="status"
          className="flex items-start gap-3 rounded-2xl border border-amber-300 bg-amber-50 p-3.5 text-amber-950 dark:border-amber-800/60 dark:bg-amber-950/40 dark:text-amber-200"
        >
          <WifiOff className="mt-0.5 h-4 w-4 shrink-0 text-amber-700 dark:text-amber-400" />
          <p className="text-xs leading-relaxed sm:text-sm">
            <strong>وضع عدم الاتصال / بيانات محفوظة:</strong> هذه أسعار آخر تحديث محفوظة بتاريخ{' '}
            <span className="font-mono-num font-bold">
              {formatDateTimeShortAr(snapshot.goldUpdatedAt || snapshot.fetchedAt)}
            </span>{' '}
            وليست أسعاراً مباشرة، وسيتم تحديثها تلقائياً فور عودة الإنترنت.
          </p>
        </div>
      )}

      {/* Main Split: Gold Prices + Calculator */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Gold Price Table / Cards */}
        <section className="rounded-3xl border border-neutral-200 bg-white p-4 sm:p-6 lg:col-span-7 dark:border-neutral-800 dark:bg-[#111816]">
          <div className="flex items-center justify-between border-b border-neutral-100 pb-4 dark:border-neutral-800">
            <div className="flex items-center gap-2.5">
              <Coins className="h-5 w-5 text-[#B5851B] dark:text-[#E5C158]" />
              <h2 className="font-display text-lg font-bold text-neutral-950 dark:text-white">
                نشرة أسعار الذهب المباشرة
              </h2>
            </div>
            {snapshot && (
              <span className="text-xs text-neutral-500 dark:text-neutral-400">
                مرجع المقارنة: {snapshot.previousReferenceDate}
              </span>
            )}
          </div>

          {isLoading && !snapshot ? (
            <div className="mt-4 space-y-3">
              {[1, 2, 3, 4, 5, 6, 7, 8].map((n) => (
                <div
                  key={n}
                  className="h-16 animate-pulse rounded-2xl bg-neutral-100 dark:bg-neutral-800/60"
                />
              ))}
            </div>
          ) : !snapshot ? (
            <div className="py-12 text-center">
              <p className="text-sm font-semibold text-neutral-700 dark:text-neutral-300">
                لا توجد أسعار ذهب محفوظة محلياً بعد.
              </p>
              <p className="mt-1 text-xs text-neutral-500 dark:text-neutral-400">
                اتصل بالإنترنت واضغط «تحديث أسعار الذهب» لحفظ الأسعار للعمل دون إنترنت لاحقاً.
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
          ) : (
            <div className="mt-2 divide-y divide-neutral-100 dark:divide-neutral-800/80">
              {snapshot?.gold.map((item) => (
                <div
                  key={item.id}
                  className="flex flex-col gap-2 py-4 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div className="flex items-center justify-between sm:block">
                    <div>
                      <h3 className="font-display text-base font-bold text-neutral-950 dark:text-white">
                        {item.labelAr}
                      </h3>
                      <p className="mt-0.5 text-xs text-neutral-500 dark:text-neutral-400">
                        {item.unitAr} · نقاء {item.purity}%
                      </p>
                    </div>
                    <div className="text-left sm:hidden">
                      <p className="font-mono-num text-lg font-bold text-neutral-950 dark:text-white">
                        {formatSar(item.currentSar)}{' '}
                        <span className="text-xs font-medium text-neutral-500">ر.س</span>
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center justify-between gap-6 sm:justify-end">
                    <div className="text-right sm:text-left">
                      <p className="text-[11px] text-neutral-500 dark:text-neutral-400">
                        السعر السابق
                      </p>
                      <p className="font-mono-num text-xs font-semibold text-neutral-700 sm:text-sm dark:text-neutral-300">
                        {formatSar(item.previousSar)} ر.س
                      </p>
                    </div>

                    <div className="hidden text-left sm:block sm:min-w-[130px]">
                      <p className="text-[11px] text-neutral-500 dark:text-neutral-400">
                        السعر الحالي
                      </p>
                      <p className="font-mono-num text-lg font-bold text-neutral-950 dark:text-white">
                        {formatSar(item.currentSar)}{' '}
                        <span className="text-xs font-medium text-neutral-500">ر.س</span>
                      </p>
                    </div>

                    <div className="min-w-[140px] text-left">
                      <p className="text-[11px] text-neutral-500 dark:text-neutral-400">
                        مقدار ونسبة التغير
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
                </div>
              ))}
            </div>
          )}
        </section>

        {/* Gold Calculator */}
        <section className="flex flex-col gap-5 lg:col-span-5">
          <div className="rounded-3xl border border-[#C59B27]/35 bg-white p-5 sm:p-6 dark:border-[#C59B27]/25 dark:bg-[#111816]">
            <div className="flex items-center gap-3 border-b border-neutral-100 pb-4 dark:border-neutral-800">
              <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-[#093326] text-[#E5C158]">
                <Calculator className="h-5 w-5" />
              </div>
              <div>
                <h2 className="font-display text-lg font-bold text-neutral-950 dark:text-white">
                  حاسبة قيمة الذهب
                </h2>
                <p className="text-xs text-neutral-500 dark:text-neutral-400">
                  احسب القيمة التقديرية بالريال السعودي فوراً
                </p>
              </div>
            </div>

            <div className="mt-5 space-y-4">
              {/* Karat Selector */}
              <div>
                <label className="block text-xs font-semibold text-neutral-700 dark:text-neutral-300">
                  اختر العيار
                </label>
                <div className="mt-2 grid grid-cols-3 gap-2">
                  {karatOptions.map((k) => {
                    const active = k.id === selectedKaratId;
                    return (
                      <button
                        key={k.id}
                        type="button"
                        onClick={() => setSelectedKaratId(k.id)}
                        className={`min-h-[44px] rounded-xl border px-3 py-2 text-xs font-bold transition ${
                          active
                            ? 'border-[#093326] bg-[#093326] text-white dark:border-[#C59B27] dark:bg-[#C59B27] dark:text-[#0B0F0E]'
                            : 'border-neutral-200 bg-neutral-50 text-neutral-800 hover:border-[#C59B27] dark:border-neutral-800 dark:bg-[#17211E] dark:text-neutral-200'
                        }`}
                      >
                        {k.shortLabelAr}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Weight & Unit */}
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <div className="sm:col-span-2">
                  <label
                    htmlFor="gold-weight-input"
                    className="block text-xs font-semibold text-neutral-700 dark:text-neutral-300"
                  >
                    الوزن المطلوب
                  </label>
                  <input
                    id="gold-weight-input"
                    type="number"
                    min="0"
                    step="any"
                    inputMode="decimal"
                    value={weightInput}
                    onChange={(e) => setWeightInput(e.target.value)}
                    placeholder="مثال: 10"
                    className="mt-1.5 min-h-[46px] w-full rounded-xl border border-neutral-300 bg-white px-3.5 py-2 font-mono-num text-base font-semibold text-neutral-950 focus:border-[#C59B27] focus:outline-none dark:border-neutral-700 dark:bg-[#0B0F0E] dark:text-white"
                  />
                </div>

                <div>
                  <label
                    htmlFor="gold-unit-select"
                    className="block text-xs font-semibold text-neutral-700 dark:text-neutral-300"
                  >
                    الوحدة
                  </label>
                  <select
                    id="gold-unit-select"
                    value={weightUnit}
                    onChange={(e) => setWeightUnit(e.target.value as WeightUnit)}
                    className="mt-1.5 min-h-[46px] w-full rounded-xl border border-neutral-300 bg-white px-3 py-2 text-sm font-semibold text-neutral-950 focus:border-[#C59B27] focus:outline-none dark:border-neutral-700 dark:bg-[#0B0F0E] dark:text-white"
                  >
                    <option value="gram">جرام</option>
                    <option value="ounce">أونصة</option>
                    <option value="kilo">كيلوجرام</option>
                  </select>
                </div>
              </div>

              {/* Quick Weight Buttons */}
              <div className="flex flex-wrap gap-2">
                {['5', '10', '20', '50', '100'].map((preset) => (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => {
                      setWeightUnit('gram');
                      setWeightInput(preset);
                    }}
                    className="min-h-[36px] rounded-lg border border-neutral-200 bg-neutral-50 px-3 text-xs font-semibold text-neutral-700 hover:border-[#C59B27] dark:border-neutral-800 dark:bg-[#17211E] dark:text-neutral-300"
                  >
                    {preset} جم
                  </button>
                ))}
              </div>

              {/* Optional Making Fee */}
              <div>
                <label
                  htmlFor="making-fee-input"
                  className="block text-xs font-semibold text-neutral-700 dark:text-neutral-300"
                >
                  المصنعية التقديرية للجرام (اختياري - ر.س)
                </label>
                <input
                  id="making-fee-input"
                  type="number"
                  min="0"
                  step="any"
                  inputMode="decimal"
                  value={makingFeePerGram}
                  onChange={(e) => setMakingFeePerGram(e.target.value)}
                  placeholder="0"
                  className="mt-1.5 min-h-[44px] w-full rounded-xl border border-neutral-300 bg-white px-3.5 py-2 font-mono-num text-sm font-semibold text-neutral-950 focus:border-[#C59B27] focus:outline-none dark:border-neutral-700 dark:bg-[#0B0F0E] dark:text-white"
                />
              </div>

              {/* Result Panel */}
              <div className="rounded-2xl bg-[#093326] p-5 text-white">
                <p className="text-xs text-emerald-100/80">القيمة التقديرية للذهب</p>
                <p className="mt-1 font-mono-num text-3xl font-extrabold text-[#F5DF96]">
                  {formatSar(calculation.totalSar)}{' '}
                  <span className="text-sm font-semibold text-white">ر.س</span>
                </p>

                <div className="mt-4 space-y-1.5 border-t border-white/15 pt-3 text-xs text-emerald-100/90">
                  <div className="flex justify-between">
                    <span>الوزن الإجمالي بالجرام</span>
                    <span className="font-mono-num font-semibold">
                      {formatSar(calculation.grams)} جم
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span>سعر الجرام ({activeKaratItem?.shortLabelAr ?? '—'})</span>
                    <span className="font-mono-num font-semibold">
                      {activeKaratItem ? `${formatSar(activeKaratItem.currentSar)} ر.س` : '—'}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span>قيمة الذهب الصافي</span>
                    <span className="font-mono-num font-semibold">
                      {formatSar(calculation.rawGoldSar)} ر.س
                    </span>
                  </div>
                  {calculation.makingTotalSar > 0 && (
                    <div className="flex justify-between">
                      <span>إجمالي المصنعية المضافة</span>
                      <span className="font-mono-num font-semibold">
                        {formatSar(calculation.makingTotalSar)} ر.س
                      </span>
                    </div>
                  )}
                </div>

                {calculation.totalSar > 0 && (
                  <div className="mt-4 border-t border-white/15 pt-3">
                    <button
                      type="button"
                      onClick={handleShareCalculation}
                      aria-label="مشاركة نتيجة حساب الذهب"
                      className="inline-flex min-h-[38px] w-full items-center justify-center gap-2 rounded-xl border border-white/20 bg-white/10 px-3 py-2 text-xs font-semibold text-white transition hover:border-[#E5C158]/70 hover:bg-white/15"
                    >
                      {calcCopied ? (
                        <>
                          <Check className="h-3.5 w-3.5 text-emerald-300" />
                          <span>تم نسخ نتيجة الحساب</span>
                        </>
                      ) : (
                        <>
                          <Share2 className="h-3.5 w-3.5 text-[#E5C158]" />
                          <span>مشاركة نتيجة الحساب</span>
                        </>
                      )}
                    </button>
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Disclaimer */}
          <div className="flex items-start gap-3 rounded-2xl border border-amber-200 bg-amber-50/90 p-4 text-xs leading-relaxed text-amber-950 dark:border-amber-900/40 dark:bg-amber-950/30 dark:text-amber-200">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-amber-700 dark:text-amber-400" />
            <p>
              <strong>ملاحظة هامة:</strong> الأسعار المعروضة استرشادية وفق السعر العالمي للذهب وسعر صرف الريال السعودي، وقد تختلف أسعار البيع والشراء والمصنعية والضريبة بين محلات الصاغة والمجوهرات.
            </p>
          </div>
        </section>
      </div>
    </div>
  );
};
