import {ArrowLeftRight, CalendarRange, Coins, Download, History, Repeat} from 'lucide-react';
import React, {useEffect, useMemo, useState} from 'react';
import {queryHistoryByRange} from '../services/marketStorage';
import type {HistoryEntry} from '../types/market';
import {
  formatDateTimeShortAr,
  formatFxRate,
  formatSar,
} from '../utils/formatters';
import {TARGET_CURRENCIES} from '../utils/marketBuilder';
import {TrendIndicator} from './TrendIndicator';

interface HistoryViewProps {
  totalHistoryCount: number;
  refreshTrigger: number;
  onRefresh: () => void;
}

type PeriodFilter = 'day' | 'week' | 'month' | 'all';
type HistoryTabMode = 'gold' | 'currencies' | 'compare';

const GOLD_OPTIONS = [
  {id: 'gold24Sar', label: 'ذهب عيار 24'},
  {id: 'gold22Sar', label: 'ذهب عيار 22'},
  {id: 'gold21Sar', label: 'ذهب عيار 21'},
  {id: 'gold18Sar', label: 'ذهب عيار 18'},
  {id: 'gold14Sar', label: 'ذهب عيار 14'},
  {id: 'gold12Sar', label: 'ذهب عيار 12'},
  {id: 'ounceSar', label: 'أونصة الذهب'},
  {id: 'kiloSar', label: 'كيلو الذهب'},
] as const;

const CURRENCY_OPTIONS = TARGET_CURRENCIES.map((c) => ({
  code: c.code,
  label: `${c.nameAr} (${c.code})`,
}));

function getGoldMetric(entry: HistoryEntry, key: (typeof GOLD_OPTIONS)[number]['id']): number {
  return entry[key] ?? 0;
}

function getCurrencyMetric(entry: HistoryEntry, code: string): number {
  if (entry.currencies && typeof entry.currencies[code] === 'number') {
    return entry.currencies[code];
  }
  if (code === 'USD') return entry.usdSar;
  if (code === 'EUR') return entry.eurSar;
  if (code === 'EGP') return entry.egpSar;
  if (code === 'KWD') return entry.kwdSar;
  return 0;
}

export const HistoryView: React.FC<HistoryViewProps> = ({
  totalHistoryCount,
  refreshTrigger,
  onRefresh,
}) => {
  const [period, setPeriod] = useState<PeriodFilter>('month');
  const [mode, setMode] = useState<HistoryTabMode>('gold');
  const [selectedGoldKey, setSelectedGoldKey] =
    useState<(typeof GOLD_OPTIONS)[number]['id']>('gold24Sar');
  const [selectedCurrencyCode, setSelectedCurrencyCode] = useState<string>('USD');
  const [entries, setEntries] = useState<HistoryEntry[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [visibleRows, setVisibleRows] = useState<number>(25);
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);

  const [compareAId, setCompareAId] = useState<string>('');
  const [compareBId, setCompareBId] = useState<string>('');

  useEffect(() => {
    let active = true;
    setIsLoading(true);
    setVisibleRows(25);

    const now = Date.now();
    const startMs =
      period === 'day'
        ? now - 86_400_000
        : period === 'week'
          ? now - 7 * 86_400_000
          : period === 'month'
            ? now - 30 * 86_400_000
            : 0;

    queryHistoryByRange({startMs, endMs: now + 60_000, limit: 1500})
      .then((rows) => {
        if (!active) return;
        setEntries(rows);
        if (rows.length >= 2) {
          setCompareAId((prev) => (rows.some((r) => r.id === prev) ? prev : rows[rows.length - 1].id));
          setCompareBId((prev) => (rows.some((r) => r.id === prev) ? prev : rows[0].id));
        } else if (rows.length === 1) {
          setCompareAId(rows[0].id);
          setCompareBId(rows[0].id);
        }
      })
      .finally(() => {
        if (active) setIsLoading(false);
      });

    return () => {
      active = false;
    };
  }, [period, refreshTrigger, totalHistoryCount]);

  // Downsample up to 60 points for smooth fast SVG rendering even with thousands of records
  const chartData = useMemo(() => {
    if (entries.length === 0) return [];
    const chronological = [...entries].reverse();
    const maxPoints = 60;
    let sampled: HistoryEntry[] = chronological;
    if (chronological.length > maxPoints) {
      const step = (chronological.length - 1) / (maxPoints - 1);
      sampled = [];
      for (let i = 0; i < maxPoints; i++) {
        sampled.push(chronological[Math.round(i * step)]);
      }
    }

    const values = sampled.map((e) =>
      mode === 'currencies'
        ? getCurrencyMetric(e, selectedCurrencyCode)
        : getGoldMetric(e, selectedGoldKey),
    );
    const min = Math.min(...values);
    const max = Math.max(...values);
    const range = max - min || 1;
    const width = 680;
    const height = 200;
    const padX = 20;
    const padY = 22;

    return sampled.map((entry, idx) => {
      const value = values[idx];
      const x =
        sampled.length === 1
          ? width / 2
          : padX + (idx / (sampled.length - 1)) * (width - padX * 2);
      const y = height - padY - ((value - min) / range) * (height - padY * 2);
      return {x, y, value, entry};
    });
  }, [entries, mode, selectedGoldKey, selectedCurrencyCode]);

  const periodDelta = useMemo(() => {
    if (entries.length < 2) return null;
    const newest = entries[0];
    const oldest = entries[entries.length - 1];
    const newVal =
      mode === 'currencies'
        ? getCurrencyMetric(newest, selectedCurrencyCode)
        : getGoldMetric(newest, selectedGoldKey);
    const oldVal =
      mode === 'currencies'
        ? getCurrencyMetric(oldest, selectedCurrencyCode)
        : getGoldMetric(oldest, selectedGoldKey);

    const diff = newVal - oldVal;
    const pct = oldVal > 0 ? (diff / oldVal) * 100 : 0;
    const direction = diff > 0.00001 ? ('up' as const) : diff < -0.00001 ? ('down' as const) : ('flat' as const);
    return {newVal, oldVal, diff, pct, direction};
  }, [entries, mode, selectedGoldKey, selectedCurrencyCode]);

  const comparePair = useMemo(() => {
    const a = entries.find((e) => e.id === compareAId) || entries[entries.length - 1] || null;
    const b = entries.find((e) => e.id === compareBId) || entries[0] || null;
    return {a, b};
  }, [entries, compareAId, compareBId]);

  const handleExportCsv = () => {
    if (entries.length === 0) return;
    const headers = [
      'التاريخ والوقت',
      'عيار 24',
      'عيار 22',
      'عيار 21',
      'عيار 18',
      'أونصة',
      'كيلو',
      'USD',
      'EUR',
      'GBP',
      'EGP',
      'SDG',
      'AED',
      'KWD',
      'TRY',
      'المصدر',
    ];
    const rows = entries.map((h) => [
      new Date(h.timestamp).toLocaleString('en-GB', {timeZone: 'Asia/Riyadh'}),
      h.gold24Sar.toFixed(2),
      h.gold22Sar.toFixed(2),
      h.gold21Sar.toFixed(2),
      h.gold18Sar.toFixed(2),
      h.ounceSar.toFixed(2),
      h.kiloSar.toFixed(2),
      getCurrencyMetric(h, 'USD').toFixed(4),
      getCurrencyMetric(h, 'EUR').toFixed(4),
      getCurrencyMetric(h, 'GBP').toFixed(4),
      getCurrencyMetric(h, 'EGP').toFixed(4),
      getCurrencyMetric(h, 'SDG').toFixed(4),
      getCurrencyMetric(h, 'AED').toFixed(4),
      getCurrencyMetric(h, 'KWD').toFixed(4),
      getCurrencyMetric(h, 'TRY').toFixed(4),
      h.sourceLabel,
    ]);
    const csvContent =
      '\uFEFF' +
      [headers, ...rows]
        .map((row) => row.map((cell) => `"${String(cell).replace(/"/g, '""')}"`).join(','))
        .join('\n');

    const blob = new Blob([csvContent], {type: 'text/csv;charset=utf-8;'});
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `saudi-gold-currency-history-${period}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const polylinePath = chartData.map((p) => `${p.x},${p.y}`).join(' ');
  const activePoint = hoveredIdx !== null && chartData[hoveredIdx] ? chartData[hoveredIdx] : null;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="font-display text-2xl font-extrabold text-neutral-950 dark:text-white">
            سجل الأسعار التاريخي
          </h1>
          <p className="mt-1 text-xs text-neutral-500 sm:text-sm dark:text-neutral-400">
            محفوظ محلياً في قاعدة بيانات الجهاز (IndexedDB) · إجمالي القراءات:{' '}
            <span className="font-mono-num font-semibold text-neutral-800 dark:text-neutral-200">
              {totalHistoryCount}
            </span>
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {entries.length > 0 && (
            <button
              type="button"
              onClick={handleExportCsv}
              className="inline-flex min-h-[42px] items-center gap-2 rounded-xl border border-neutral-200 bg-white px-4 py-2 text-xs font-semibold text-neutral-800 hover:border-[#C59B27] dark:border-neutral-800 dark:bg-[#111816] dark:text-neutral-100"
            >
              <Download className="h-4 w-4" />
              <span>تصدير CSV</span>
            </button>
          )}
        </div>
      </div>

      {/* Period & Mode Filter Bar */}
      <div className="flex flex-col gap-3 rounded-2xl border border-neutral-200 bg-white p-3 sm:flex-row sm:items-center sm:justify-between dark:border-neutral-800 dark:bg-[#111816]">
        <div className="flex flex-wrap items-center gap-1 rounded-xl bg-neutral-100 p-1 dark:bg-[#0B0F0E]">
          {[
            {id: 'gold' as const, label: 'سجل الذهب', icon: Coins},
            {id: 'currencies' as const, label: 'سجل العملات', icon: Repeat},
            {id: 'compare' as const, label: 'مقارنة فترتين', icon: ArrowLeftRight},
          ].map((tab) => {
            const Icon = tab.icon;
            const active = mode === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setMode(tab.id)}
                className={`inline-flex min-h-[40px] items-center gap-1.5 rounded-lg px-3.5 text-xs font-semibold transition ${
                  active
                    ? 'bg-white text-[#093326] shadow-xs dark:bg-[#17211E] dark:text-[#E5C158]'
                    : 'text-neutral-600 dark:text-neutral-400'
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center gap-1 rounded-xl bg-neutral-100 p-1 dark:bg-[#0B0F0E]">
          {[
            {id: 'day' as const, label: 'اليوم'},
            {id: 'week' as const, label: 'الأسبوع'},
            {id: 'month' as const, label: 'الشهر'},
            {id: 'all' as const, label: 'الكل'},
          ].map((p) => {
            const active = period === p.id;
            return (
              <button
                key={p.id}
                type="button"
                onClick={() => setPeriod(p.id)}
                className={`min-h-[38px] rounded-lg px-3 text-xs font-semibold transition ${
                  active
                    ? 'bg-[#093326] text-white dark:bg-[#C59B27] dark:text-[#0B0F0E]'
                    : 'text-neutral-600 hover:text-neutral-900 dark:text-neutral-400 dark:hover:text-white'
                }`}
              >
                {p.label}
              </button>
            );
          })}
        </div>
      </div>

      {isLoading ? (
        <div className="space-y-4">
          <div className="h-56 animate-pulse rounded-3xl bg-neutral-200/70 dark:bg-neutral-800/60" />
          <div className="h-48 animate-pulse rounded-3xl bg-neutral-200/70 dark:bg-neutral-800/60" />
        </div>
      ) : entries.length === 0 ? (
        <section className="rounded-3xl border border-neutral-200 bg-white p-10 text-center dark:border-neutral-800 dark:bg-[#111816]">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-neutral-100 text-neutral-500 dark:bg-neutral-800 dark:text-neutral-400">
            <History className="h-6 w-6" />
          </div>
          <h2 className="mt-4 font-display text-lg font-bold text-neutral-900 dark:text-white">
            لا توجد قراءات مسجلة في هذه الفترة
          </h2>
          <p className="mt-1.5 text-sm text-neutral-500 dark:text-neutral-400">
            يتم حفظ جميع القراءات تلقائياً في IndexedDB عند كل تحديث ناجح للأسعار.
          </p>
          <button
            type="button"
            onClick={onRefresh}
            className="mt-5 min-h-[44px] rounded-xl bg-[#093326] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#0D4735] dark:bg-[#C59B27] dark:text-[#0B0F0E]"
          >
            جلب وحفظ القراءة الحالية
          </button>
        </section>
      ) : mode === 'compare' ? (
        /* Two-Period Comparison Mode */
        <section className="space-y-5 rounded-3xl border border-neutral-200 bg-white p-5 sm:p-6 dark:border-neutral-800 dark:bg-[#111816]">
          <div className="flex items-center gap-2.5 border-b border-neutral-100 pb-4 dark:border-neutral-800">
            <CalendarRange className="h-5 w-5 text-[#B5851B] dark:text-[#E5C158]" />
            <div>
              <h2 className="font-display text-lg font-bold text-neutral-950 dark:text-white">
                مقارنة الأسعار بين فترتين
              </h2>
              <p className="text-xs text-neutral-500 dark:text-neutral-400">
                اختر قراءتين من السجل لمقارنة تغير أسعار الذهب والعملات بينهما
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label
                htmlFor="compare-period-a"
                className="block text-xs font-semibold text-neutral-700 dark:text-neutral-300"
              >
                الفترة الأولى (الأساس)
              </label>
              <select
                id="compare-period-a"
                value={compareAId}
                onChange={(e) => setCompareAId(e.target.value)}
                className="mt-1.5 min-h-[44px] w-full rounded-xl border border-neutral-300 bg-white px-3 py-2 font-mono-num text-xs font-semibold text-neutral-900 dark:border-neutral-700 dark:bg-[#0B0F0E] dark:text-white"
              >
                {entries.map((e) => (
                  <option key={e.id} value={e.id}>
                    {formatDateTimeShortAr(e.timestamp)} — عيار 24: {formatSar(e.gold24Sar)} ر.س
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                htmlFor="compare-period-b"
                className="block text-xs font-semibold text-neutral-700 dark:text-neutral-300"
              >
                الفترة الثانية (المقارنة)
              </label>
              <select
                id="compare-period-b"
                value={compareBId}
                onChange={(e) => setCompareBId(e.target.value)}
                className="mt-1.5 min-h-[44px] w-full rounded-xl border border-neutral-300 bg-white px-3 py-2 font-mono-num text-xs font-semibold text-neutral-900 dark:border-neutral-700 dark:bg-[#0B0F0E] dark:text-white"
              >
                {entries.map((e) => (
                  <option key={e.id} value={e.id}>
                    {formatDateTimeShortAr(e.timestamp)} — عيار 24: {formatSar(e.gold24Sar)} ر.س
                  </option>
                ))}
              </select>
            </div>
          </div>

          {comparePair.a && comparePair.b && (
            <div className="divide-y divide-neutral-100 dark:divide-neutral-800/80">
              {[
                ...GOLD_OPTIONS.slice(0, 4).map((g) => ({
                  label: g.label,
                  valA: getGoldMetric(comparePair.a!, g.id),
                  valB: getGoldMetric(comparePair.b!, g.id),
                  decimals: 2,
                })),
                ...['USD', 'EUR', 'GBP', 'EGP', 'KWD', 'TRY'].map((code) => ({
                  label: CURRENCY_OPTIONS.find((c) => c.code === code)?.label || code,
                  valA: getCurrencyMetric(comparePair.a!, code),
                  valB: getCurrencyMetric(comparePair.b!, code),
                  decimals: 4,
                })),
              ].map((row) => {
                const diff = row.valB - row.valA;
                const pct = row.valA > 0 ? (diff / row.valA) * 100 : 0;
                const dir =
                  diff > 0.00001
                    ? ('up' as const)
                    : diff < -0.00001
                      ? ('down' as const)
                      : ('flat' as const);
                return (
                  <div
                    key={row.label}
                    className="flex flex-col gap-2 py-3.5 sm:flex-row sm:items-center sm:justify-between"
                  >
                    <p className="font-display text-sm font-bold text-neutral-900 dark:text-white">
                      {row.label}
                    </p>
                    <div className="flex flex-wrap items-center justify-between gap-4 sm:justify-end sm:gap-6">
                      <div className="text-right sm:text-left">
                        <p className="text-[11px] text-neutral-500">الفترة الأولى</p>
                        <p className="font-mono-num text-xs font-semibold text-neutral-700 dark:text-neutral-300">
                          {row.decimals === 2 ? formatSar(row.valA) : formatFxRate(row.valA)} ر.س
                        </p>
                      </div>
                      <div className="text-right sm:text-left">
                        <p className="text-[11px] text-neutral-500">الفترة الثانية</p>
                        <p className="font-mono-num text-sm font-bold text-neutral-950 dark:text-white">
                          {row.decimals === 2 ? formatSar(row.valB) : formatFxRate(row.valB)} ر.س
                        </p>
                      </div>
                      <div className="min-w-[140px] text-left">
                        <p className="text-[11px] text-neutral-500">الفارق</p>
                        <TrendIndicator
                          direction={dir}
                          changeAmount={diff}
                          changePercent={pct}
                          decimals={row.decimals}
                        />
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      ) : (
        <>
          {/* Interactive Chart Section */}
          <section className="rounded-3xl border border-neutral-200 bg-white p-5 sm:p-6 dark:border-neutral-800 dark:bg-[#111816]">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <h2 className="font-display text-base font-bold text-neutral-950 dark:text-white">
                  {mode === 'gold' ? 'مخطط حركة أسعار الذهب' : 'مخطط حركة أسعار العملات'}
                </h2>
                <p className="text-xs text-neutral-500 dark:text-neutral-400">
                  {entries.length} قراءة محفوظة في الفترة المحددة
                  {activePoint && (
                    <span className="mr-2 font-mono-num font-semibold text-[#093326] dark:text-[#E5C158]">
                      · {formatDateTimeShortAr(activePoint.entry.timestamp)}:{' '}
                      {mode === 'currencies'
                        ? formatFxRate(activePoint.value)
                        : formatSar(activePoint.value)}{' '}
                      ر.س
                    </span>
                  )}
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-3">
                {mode === 'gold' ? (
                  <select
                    aria-label="اختر عيار الذهب للرسم البياني"
                    value={selectedGoldKey}
                    onChange={(e) =>
                      setSelectedGoldKey(e.target.value as (typeof GOLD_OPTIONS)[number]['id'])
                    }
                    className="min-h-[40px] rounded-xl border border-neutral-200 bg-neutral-50 px-3 text-xs font-semibold text-neutral-900 dark:border-neutral-700 dark:bg-[#0B0F0E] dark:text-white"
                  >
                    {GOLD_OPTIONS.map((g) => (
                      <option key={g.id} value={g.id}>
                        {g.label}
                      </option>
                    ))}
                  </select>
                ) : (
                  <select
                    aria-label="اختر العملة للرسم البياني"
                    value={selectedCurrencyCode}
                    onChange={(e) => setSelectedCurrencyCode(e.target.value)}
                    className="min-h-[40px] rounded-xl border border-neutral-200 bg-neutral-50 px-3 text-xs font-semibold text-neutral-900 dark:border-neutral-700 dark:bg-[#0B0F0E] dark:text-white"
                  >
                    {CURRENCY_OPTIONS.map((c) => (
                      <option key={c.code} value={c.code}>
                        {c.label}
                      </option>
                    ))}
                  </select>
                )}

                {periodDelta && (
                  <TrendIndicator
                    direction={periodDelta.direction}
                    changeAmount={periodDelta.diff}
                    changePercent={periodDelta.pct}
                    decimals={mode === 'currencies' ? 4 : 2}
                  />
                )}
              </div>
            </div>

            {chartData.length >= 2 ? (
              <div className="mt-4 w-full overflow-hidden">
                <svg
                  viewBox="0 0 680 200"
                  className="h-48 w-full"
                  role="img"
                  aria-label="رسم بياني لحركة الأسعار"
                >
                  <defs>
                    <linearGradient id="histAreaGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop
                        offset="0%"
                        stopColor={mode === 'gold' ? '#C59B27' : '#10B981'}
                        stopOpacity="0.28"
                      />
                      <stop
                        offset="100%"
                        stopColor={mode === 'gold' ? '#C59B27' : '#10B981'}
                        stopOpacity="0.0"
                      />
                    </linearGradient>
                  </defs>
                  <polygon
                    points={`${chartData[0].x},182 ${polylinePath} ${chartData[chartData.length - 1].x},182`}
                    fill="url(#histAreaGrad)"
                  />
                  <polyline
                    fill="none"
                    stroke={mode === 'gold' ? '#C59B27' : '#0D9488'}
                    strokeWidth="2.5"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    points={polylinePath}
                  />
                  {chartData.map((pt, idx) => (
                    <circle
                      key={pt.entry.id}
                      cx={pt.x}
                      cy={pt.y}
                      r={hoveredIdx === idx ? 6 : 4}
                      fill="#093326"
                      stroke={mode === 'gold' ? '#E5C158' : '#34D399'}
                      strokeWidth="2"
                      className="cursor-pointer"
                      onMouseEnter={() => setHoveredIdx(idx)}
                      onMouseLeave={() => setHoveredIdx(null)}
                      onClick={() => setHoveredIdx(idx)}
                    />
                  ))}
                </svg>
              </div>
            ) : (
              <p className="mt-4 text-xs text-neutral-500 dark:text-neutral-400">
                تظهر الرسوم البيانية تلقائياً بمجرد توفر قراءتين فأكثر في الفترة المحددة.
              </p>
            )}
          </section>

          {/* Historical Table (Paginated for Fast Rendering with Large IndexedDB Stores) */}
          <section className="overflow-hidden rounded-3xl border border-neutral-200 bg-white dark:border-neutral-800 dark:bg-[#111816]">
            <div className="overflow-x-auto">
              {mode === 'gold' ? (
                <table className="w-full min-w-[700px] text-right text-sm">
                  <thead className="border-b border-neutral-200 bg-neutral-50 text-xs font-semibold text-neutral-600 dark:border-neutral-800 dark:bg-[#0B0F0E] dark:text-neutral-400">
                    <tr>
                      <th className="px-4 py-3.5">التاريخ والوقت</th>
                      <th className="px-4 py-3.5">عيار 24</th>
                      <th className="px-4 py-3.5">عيار 22</th>
                      <th className="px-4 py-3.5">عيار 21</th>
                      <th className="px-4 py-3.5">عيار 18</th>
                      <th className="px-4 py-3.5">الأونصة</th>
                      <th className="px-4 py-3.5">الكيلو</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-neutral-100 dark:divide-neutral-800/80">
                    {entries.slice(0, visibleRows).map((item, idx) => {
                      const prevRow = entries[idx + 1];
                      const diff24 = prevRow ? item.gold24Sar - prevRow.gold24Sar : 0;
                      return (
                        <tr
                          key={item.id}
                          className="transition-colors hover:bg-neutral-50/80 dark:hover:bg-neutral-800/30"
                        >
                          <td className="px-4 py-3.5">
                            <p className="font-mono-num text-xs font-semibold text-neutral-900 dark:text-white">
                              {formatDateTimeShortAr(item.timestamp)}
                            </p>
                            <p className="mt-0.5 text-[11px] text-neutral-500 dark:text-neutral-400">
                              {item.sourceLabel}
                            </p>
                          </td>
                          <td className="px-4 py-3.5 font-mono-num font-bold text-neutral-950 dark:text-white">
                            <span>{formatSar(item.gold24Sar)} ر.س</span>
                            {prevRow && Math.abs(diff24) >= 0.01 && (
                              <span
                                className={`mr-1.5 text-[11px] ${
                                  diff24 > 0
                                    ? 'text-emerald-700 dark:text-emerald-400'
                                    : 'text-rose-700 dark:text-rose-400'
                                }`}
                              >
                                ({diff24 > 0 ? '+' : ''}
                                {diff24.toFixed(2)})
                              </span>
                            )}
                          </td>
                          <td className="px-4 py-3.5 font-mono-num text-neutral-800 dark:text-neutral-200">
                            {formatSar(item.gold22Sar)} ر.س
                          </td>
                          <td className="px-4 py-3.5 font-mono-num font-semibold text-neutral-900 dark:text-neutral-100">
                            {formatSar(item.gold21Sar)} ر.س
                          </td>
                          <td className="px-4 py-3.5 font-mono-num text-neutral-800 dark:text-neutral-200">
                            {formatSar(item.gold18Sar)} ر.س
                          </td>
                          <td className="px-4 py-3.5 font-mono-num text-neutral-700 dark:text-neutral-300">
                            {formatSar(item.ounceSar)} ر.س
                          </td>
                          <td className="px-4 py-3.5 font-mono-num text-neutral-700 dark:text-neutral-300">
                            {formatSar(item.kiloSar)} ر.س
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              ) : (
                <table className="w-full min-w-[740px] text-right text-sm">
                  <thead className="border-b border-neutral-200 bg-neutral-50 text-xs font-semibold text-neutral-600 dark:border-neutral-800 dark:bg-[#0B0F0E] dark:text-neutral-400">
                    <tr>
                      <th className="px-4 py-3.5">التاريخ والوقت</th>
                      <th className="px-4 py-3.5">USD</th>
                      <th className="px-4 py-3.5">EUR</th>
                      <th className="px-4 py-3.5">GBP</th>
                      <th className="px-4 py-3.5">EGP</th>
                      <th className="px-4 py-3.5">KWD</th>
                      <th className="px-4 py-3.5">AED</th>
                      <th className="px-4 py-3.5">TRY</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-neutral-100 dark:divide-neutral-800/80">
                    {entries.slice(0, visibleRows).map((item) => (
                      <tr
                        key={item.id}
                        className="transition-colors hover:bg-neutral-50/80 dark:hover:bg-neutral-800/30"
                      >
                        <td className="px-4 py-3.5">
                          <p className="font-mono-num text-xs font-semibold text-neutral-900 dark:text-white">
                            {formatDateTimeShortAr(item.timestamp)}
                          </p>
                          <p className="mt-0.5 text-[11px] text-neutral-500 dark:text-neutral-400">
                            {item.sourceLabel}
                          </p>
                        </td>
                        {['USD', 'EUR', 'GBP', 'EGP', 'KWD', 'AED', 'TRY'].map((code) => (
                          <td
                            key={code}
                            className="px-4 py-3.5 font-mono-num text-neutral-800 dark:text-neutral-200"
                          >
                            {formatFxRate(getCurrencyMetric(item, code))}
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>

            {entries.length > visibleRows && (
              <div className="border-t border-neutral-100 p-4 text-center dark:border-neutral-800">
                <button
                  type="button"
                  onClick={() => setVisibleRows((v) => v + 25)}
                  className="min-h-[42px] rounded-xl border border-neutral-200 bg-neutral-50 px-5 text-xs font-semibold text-neutral-800 hover:border-[#C59B27] dark:border-neutral-700 dark:bg-[#0B0F0E] dark:text-neutral-200"
                >
                  عرض المزيد ({entries.length - visibleRows} قراءة متبقية)
                </button>
              </div>
            )}
          </section>
        </>
      )}
    </div>
  );
};
