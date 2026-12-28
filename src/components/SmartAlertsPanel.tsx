import {
  Bell,
  BellOff,
  CheckCheck,
  Info,
  Plus,
  RotateCcw,
  Target,
  Trash2,
} from 'lucide-react';
import React, {useState} from 'react';
import {
  getBrowserNotificationPermission,
  isBrowserNotificationSupported,
  requestBrowserNotificationPermission,
} from '../services/notificationEngine';
import type {
  MarketSnapshot,
  NotificationSettings,
  PriceTarget,
  SmartNotificationItem,
} from '../types/market';
import {formatDateTimeShortAr, formatFxRate, formatSar} from '../utils/formatters';
import {TARGET_CURRENCIES} from '../utils/marketBuilder';

interface SmartAlertsPanelProps {
  snapshot: MarketSnapshot | null;
  settings: NotificationSettings;
  targets: PriceTarget[];
  notifications: SmartNotificationItem[];
  onUpdateNotificationSettings: (partial: Partial<NotificationSettings>) => void;
  onAddTarget: (target: Omit<PriceTarget, 'id' | 'createdAt' | 'active'>) => void;
  onToggleTargetActive: (target: PriceTarget) => void;
  onDeleteTarget: (id: string) => void;
  onMarkAllRead: () => void;
  onClearNotifications: () => void;
}

const GOLD_TARGETS = [
  {id: '24k', label: 'ذهب عيار 24 (جرام)'},
  {id: '21k', label: 'ذهب عيار 21 (جرام)'},
  {id: '18k', label: 'ذهب عيار 18 (جرام)'},
  {id: 'ounce', label: 'أونصة الذهب'},
];

const ALL_CURRENCIES = TARGET_CURRENCIES.map((c) => ({
  code: c.code,
  label: `${c.nameAr} (${c.code})`,
}));

export const SmartAlertsPanel: React.FC<SmartAlertsPanelProps> = ({
  snapshot,
  settings,
  targets,
  notifications,
  onUpdateNotificationSettings,
  onAddTarget,
  onToggleTargetActive,
  onDeleteTarget,
  onMarkAllRead,
  onClearNotifications,
}) => {
  const [browserPerm, setBrowserPerm] = useState(() => getBrowserNotificationPermission());
  const [assetType, setAssetType] = useState<'gold' | 'currency'>('gold');
  const [assetId, setAssetId] = useState<string>('21k');
  const [condition, setCondition] = useState<'above' | 'below'>('below');
  const [targetPriceInput, setTargetPriceInput] = useState<string>('');
  const [formError, setFormError] = useState<string | null>(null);

  const browserSupported = isBrowserNotificationSupported();

  const handleToggleBrowserNotifications = async () => {
    if (!browserSupported) return;
    if (settings.useBrowserNotifications) {
      onUpdateNotificationSettings({useBrowserNotifications: false});
      return;
    }
    const perm = await requestBrowserNotificationPermission();
    setBrowserPerm(perm);
    if (perm === 'granted') {
      onUpdateNotificationSettings({useBrowserNotifications: true});
    }
  };

  const handleToggleWatchedCurrency = (code: string) => {
    const exists = settings.watchedCurrencies.includes(code);
    const next = exists
      ? settings.watchedCurrencies.filter((c) => c !== code)
      : [...settings.watchedCurrencies, code];
    onUpdateNotificationSettings({watchedCurrencies: next});
  };

  const currentSelectedPrice = (() => {
    if (!snapshot) return null;
    if (assetType === 'gold') {
      return snapshot.gold.find((g) => g.id === assetId)?.currentSar ?? null;
    }
    return snapshot.currencies.find((c) => c.code === assetId)?.sarPerUnit ?? null;
  })();

  const handleCreateTarget = (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    const val = Number.parseFloat(targetPriceInput);
    if (!Number.isFinite(val) || val <= 0) {
      setFormError('الرجاء إدخال سعر مستهدف صحيح أكبر من صفر بالريال السعودي.');
      return;
    }
    const label =
      assetType === 'gold'
        ? GOLD_TARGETS.find((g) => g.id === assetId)?.label || assetId
        : ALL_CURRENCIES.find((c) => c.code === assetId)?.label || assetId;

    onAddTarget({
      assetType,
      assetId,
      assetLabelAr: label,
      condition,
      targetPriceSar: val,
    });
    setTargetPriceInput('');
  };

  return (
    <div className="space-y-6">
      {/* Master & Browser Local Notifications */}
      <section className="rounded-3xl border border-neutral-200 bg-white p-5 sm:p-6 dark:border-neutral-800 dark:bg-[#111816]">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-[#093326]/10 text-[#093326] dark:bg-[#C59B27]/15 dark:text-[#E5C158]">
              {settings.enabled ? <Bell className="h-5 w-5" /> : <BellOff className="h-5 w-5" />}
            </div>
            <div>
              <h2 className="font-display text-lg font-bold text-neutral-950 dark:text-white">
                تفعيل نظام الإشعارات الذكية
              </h2>
              <p className="text-xs text-neutral-500 dark:text-neutral-400">
                تنبيهات غير متكررة (فترة تهدئة 15 دقيقة لمنع الإزعاج)
              </p>
            </div>
          </div>

          <button
            type="button"
            role="switch"
            aria-checked={settings.enabled}
            onClick={() => onUpdateNotificationSettings({enabled: !settings.enabled})}
            className={`relative inline-flex h-7 w-12 shrink-0 items-center rounded-full transition-colors ${
              settings.enabled ? 'bg-[#093326] dark:bg-[#C59B27]' : 'bg-neutral-300 dark:bg-neutral-700'
            }`}
          >
            <span
              className={`inline-block h-5 w-5 transform rounded-full bg-white transition-transform ${
                settings.enabled ? '-translate-x-6' : '-translate-x-1'
              }`}
            />
          </button>
        </div>

        {/* Local Notification Permission & Honest Support Note */}
        <div className="mt-5 rounded-2xl border border-neutral-200 bg-neutral-50 p-4 dark:border-neutral-800 dark:bg-[#0B0F0E]">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <p className="text-sm font-bold text-neutral-900 dark:text-white">
                إشعارات المتصفح المحلية
              </p>
              <p className="mt-0.5 text-xs text-neutral-600 dark:text-neutral-400">
                {!browserSupported
                  ? 'هذا المتصفح لا يدعم واجهة إشعارات النظام المحلية؛ ستظهر الإشعارات داخل التطبيق فقط.'
                  : browserPerm === 'granted'
                    ? 'تم منح الإذن بإرسال الإشعارات المحلية على هذا الجهاز.'
                    : browserPerm === 'denied'
                      ? 'تم حظر إذن الإشعارات من إعدادات المتصفح؛ يمكنك تفعيله من إعدادات الموقع.'
                      : 'اضغط لتفعيل إشعارات النظام المحلية عند وصول السعر أو تغيره أثناء استخدام التطبيق.'}
              </p>
            </div>

            {browserSupported && browserPerm !== 'denied' && (
              <button
                type="button"
                onClick={handleToggleBrowserNotifications}
                disabled={!settings.enabled}
                className={`min-h-[42px] shrink-0 rounded-xl px-4 text-xs font-semibold transition disabled:opacity-50 ${
                  settings.useBrowserNotifications && browserPerm === 'granted'
                    ? 'border border-emerald-300 bg-emerald-50 text-emerald-800 dark:border-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-300'
                    : 'bg-[#093326] text-white hover:bg-[#0D4735] dark:bg-[#C59B27] dark:text-[#0B0F0E]'
                }`}
              >
                {settings.useBrowserNotifications && browserPerm === 'granted'
                  ? 'إيقاف إشعارات المتصفح'
                  : 'تفعيل إشعارات المتصفح'}
              </button>
            )}
          </div>

          <div className="mt-3 flex items-start gap-2 border-t border-neutral-200/80 pt-3 text-[11px] leading-relaxed text-neutral-500 dark:border-neutral-800 dark:text-neutral-400">
            <Info className="mt-0.5 h-3.5 w-3.5 shrink-0" />
            <p>
              تنويه شفاف: الإشعارات المحلية تعمل عند فتح التطبيق أو تثبيته على المتصفحات والأنظمة الداعمة لذلك، ولا يتم تشغيل إشعارات خلفية عند إغلاق التطبيق بالكامل إذا كان المتصفح أو نظام التشغيل لا يدعمها.
            </p>
          </div>
        </div>
      </section>

      {/* Notification Categories & Watched Currencies */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <section className="rounded-3xl border border-neutral-200 bg-white p-5 sm:p-6 lg:col-span-6 dark:border-neutral-800 dark:bg-[#111816]">
          <h3 className="font-display text-base font-bold text-neutral-950 dark:text-white">
            أنواع التنبيهات المفعّلة
          </h3>

          <div className="mt-4 divide-y divide-neutral-100 dark:divide-neutral-800">
            {[
              {key: 'goldUp' as const, label: 'ارتفاع سعر الذهب', desc: 'تنبيه عند صعود عيار 24'},
              {key: 'goldDown' as const, label: 'انخفاض سعر الذهب', desc: 'تنبيه عند تراجع عيار 24'},
              {key: 'usdUp' as const, label: 'ارتفاع سعر الدولار', desc: 'تنبيه عند ارتفاع USD'},
              {key: 'usdDown' as const, label: 'انخفاض سعر الدولار', desc: 'تنبيه عند انخفاض USD'},
              {
                key: 'refreshSuccess' as const,
                label: 'نجاح تحديث الأسعار',
                desc: 'إشعار عند التحديث اليدوي الناجح',
              },
              {
                key: 'refreshError' as const,
                label: 'فشل تحديث الأسعار',
                desc: 'تنبيه عند تعذر الاتصال بمصدر البيانات',
              },
            ].map((item) => (
              <div key={item.key} className="flex items-center justify-between gap-3 py-3">
                <div>
                  <p className="text-sm font-semibold text-neutral-900 dark:text-white">
                    {item.label}
                  </p>
                  <p className="text-xs text-neutral-500 dark:text-neutral-400">{item.desc}</p>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={settings[item.key]}
                  disabled={!settings.enabled}
                  onClick={() => onUpdateNotificationSettings({[item.key]: !settings[item.key]})}
                  className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors disabled:opacity-40 ${
                    settings[item.key]
                      ? 'bg-[#093326] dark:bg-[#C59B27]'
                      : 'bg-neutral-300 dark:bg-neutral-700'
                  }`}
                >
                  <span
                    className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${
                      settings[item.key] ? '-translate-x-6' : '-translate-x-1'
                    }`}
                  />
                </button>
              </div>
            ))}
          </div>

          <div className="mt-4 border-t border-neutral-100 pt-4 dark:border-neutral-800">
            <p className="text-xs font-semibold text-neutral-700 dark:text-neutral-300">
              أقل نسبة تغير لإطلاق التنبيه
            </p>
            <div className="mt-2 grid grid-cols-4 gap-2">
              {[0.05, 0.1, 0.25, 0.5].map((pct) => (
                <button
                  key={pct}
                  type="button"
                  disabled={!settings.enabled}
                  onClick={() => onUpdateNotificationSettings({minChangePercent: pct})}
                  className={`min-h-[38px] rounded-xl border font-mono-num text-xs font-semibold transition disabled:opacity-40 ${
                    settings.minChangePercent === pct
                      ? 'border-[#093326] bg-[#093326] text-white dark:border-[#C59B27] dark:bg-[#C59B27] dark:text-[#0B0F0E]'
                      : 'border-neutral-200 bg-neutral-50 text-neutral-700 dark:border-neutral-800 dark:bg-[#0B0F0E] dark:text-neutral-300'
                  }`}
                >
                  {pct}%
                </button>
              ))}
            </div>
          </div>

          <div className="mt-5 border-t border-neutral-100 pt-4 dark:border-neutral-800">
            <p className="text-xs font-semibold text-neutral-700 dark:text-neutral-300">
              متابعة تغير سعر عملات محددة
            </p>
            <div className="mt-2.5 flex flex-wrap gap-2">
              {ALL_CURRENCIES.filter((c) => c.code !== 'USD').map((c) => {
                const selected = settings.watchedCurrencies.includes(c.code);
                return (
                  <button
                    key={c.code}
                    type="button"
                    disabled={!settings.enabled}
                    onClick={() => handleToggleWatchedCurrency(c.code)}
                    className={`min-h-[36px] rounded-xl border px-3 font-mono-num text-xs font-semibold transition disabled:opacity-40 ${
                      selected
                        ? 'border-[#093326] bg-[#093326] text-white dark:border-[#C59B27] dark:bg-[#C59B27] dark:text-[#0B0F0E]'
                        : 'border-neutral-200 bg-neutral-50 text-neutral-700 dark:border-neutral-800 dark:bg-[#0B0F0E] dark:text-neutral-300'
                    }`}
                  >
                    {c.code}
                  </button>
                );
              })}
            </div>
          </div>
        </section>

        {/* Price Targets Builder & List */}
        <section className="space-y-5 rounded-3xl border border-neutral-200 bg-white p-5 sm:p-6 lg:col-span-6 dark:border-neutral-800 dark:bg-[#111816]">
          <div className="flex items-center gap-2.5">
            <Target className="h-5 w-5 text-[#B5851B] dark:text-[#E5C158]" />
            <div>
              <h3 className="font-display text-base font-bold text-neutral-950 dark:text-white">
                منبه السعر المستهدف
              </h3>
              <p className="text-xs text-neutral-500 dark:text-neutral-400">
                حدّد سعراً مستهدفاً للذهب أو العملات ليتم إشعارك فور الوصول إليه
              </p>
            </div>
          </div>

          <form onSubmit={handleCreateTarget} className="space-y-3 rounded-2xl bg-neutral-50 p-4 dark:bg-[#0B0F0E]">
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => {
                  setAssetType('gold');
                  setAssetId('21k');
                }}
                className={`min-h-[40px] rounded-xl text-xs font-semibold transition ${
                  assetType === 'gold'
                    ? 'bg-[#093326] text-white dark:bg-[#C59B27] dark:text-[#0B0F0E]'
                    : 'border border-neutral-200 bg-white text-neutral-700 dark:border-neutral-800 dark:bg-[#111816] dark:text-neutral-300'
                }`}
              >
                الذهب
              </button>
              <button
                type="button"
                onClick={() => {
                  setAssetType('currency');
                  setAssetId('EGP');
                }}
                className={`min-h-[40px] rounded-xl text-xs font-semibold transition ${
                  assetType === 'currency'
                    ? 'bg-[#093326] text-white dark:bg-[#C59B27] dark:text-[#0B0F0E]'
                    : 'border border-neutral-200 bg-white text-neutral-700 dark:border-neutral-800 dark:bg-[#111816] dark:text-neutral-300'
                }`}
              >
                العملات
              </button>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <select
                aria-label="اختر الأصل"
                value={assetId}
                onChange={(e) => setAssetId(e.target.value)}
                className="min-h-[44px] rounded-xl border border-neutral-300 bg-white px-3 text-xs font-semibold text-neutral-900 dark:border-neutral-700 dark:bg-[#111816] dark:text-white"
              >
                {assetType === 'gold'
                  ? GOLD_TARGETS.map((g) => (
                      <option key={g.id} value={g.id}>
                        {g.label}
                      </option>
                    ))
                  : ALL_CURRENCIES.map((c) => (
                      <option key={c.code} value={c.code}>
                        {c.label}
                      </option>
                    ))}
              </select>

              <select
                aria-label="شرط التنبيه"
                value={condition}
                onChange={(e) => setCondition(e.target.value as 'above' | 'below')}
                className="min-h-[44px] rounded-xl border border-neutral-300 bg-white px-3 text-xs font-semibold text-neutral-900 dark:border-neutral-700 dark:bg-[#111816] dark:text-white"
              >
                <option value="below">عند الانخفاض إلى أو أقل (≤)</option>
                <option value="above">عند الارتفاع إلى أو أعلى (≥)</option>
              </select>
            </div>

            <div className="flex flex-col gap-2 sm:flex-row">
              <input
                type="number"
                step="any"
                min="0"
                inputMode="decimal"
                value={targetPriceInput}
                onChange={(e) => setTargetPriceInput(e.target.value)}
                placeholder={
                  currentSelectedPrice
                    ? `السعر الحالي: ${
                        assetType === 'gold'
                          ? formatSar(currentSelectedPrice)
                          : formatFxRate(currentSelectedPrice)
                      } ر.س`
                    : 'السعر المستهدف بالريال'
                }
                className="min-h-[44px] flex-1 rounded-xl border border-neutral-300 bg-white px-3.5 font-mono-num text-sm font-semibold text-neutral-900 dark:border-neutral-700 dark:bg-[#111816] dark:text-white"
              />
              <button
                type="submit"
                className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl bg-[#093326] px-4 text-xs font-semibold text-white hover:bg-[#0D4735] dark:bg-[#C59B27] dark:text-[#0B0F0E]"
              >
                <Plus className="h-4 w-4" />
                <span>إضافة هدف</span>
              </button>
            </div>

            {formError && <p className="text-xs text-rose-600 dark:text-rose-400">{formError}</p>}
          </form>

          {/* Saved Targets */}
          <div className="space-y-2">
            {targets.length === 0 ? (
              <p className="py-4 text-center text-xs text-neutral-500 dark:text-neutral-400">
                لم تضف أي أهداف سعرية بعد.
              </p>
            ) : (
              targets.map((t) => (
                <div
                  key={t.id}
                  className="flex items-center justify-between gap-3 rounded-2xl border border-neutral-200 px-3.5 py-3 dark:border-neutral-800"
                >
                  <div>
                    <p className="text-sm font-bold text-neutral-900 dark:text-white">
                      {t.assetLabelAr}
                    </p>
                    <p className="mt-0.5 font-mono-num text-xs text-neutral-500 dark:text-neutral-400">
                      {t.condition === 'above' ? '≥' : '≤'}{' '}
                      {t.assetType === 'gold'
                        ? formatSar(t.targetPriceSar)
                        : formatFxRate(t.targetPriceSar)}{' '}
                      ر.س ·{' '}
                      <span
                        className={
                          t.active
                            ? 'text-emerald-700 dark:text-emerald-400'
                            : 'text-amber-700 dark:text-amber-400'
                        }
                      >
                        {t.active ? 'نشط' : 'تم التنبيه'}
                      </span>
                    </p>
                  </div>
                  <div className="flex items-center gap-1.5">
                    {!t.active && (
                      <button
                        type="button"
                        onClick={() => onToggleTargetActive(t)}
                        title="إعادة تفعيل الهدف"
                        className="flex min-h-[38px] min-w-[38px] items-center justify-center rounded-xl border border-neutral-200 text-neutral-600 hover:border-[#C59B27] dark:border-neutral-700 dark:text-neutral-300"
                      >
                        <RotateCcw className="h-4 w-4" />
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => onDeleteTarget(t.id)}
                      title="حذف الهدف"
                      className="flex min-h-[38px] min-w-[38px] items-center justify-center rounded-xl border border-rose-200 text-rose-600 hover:bg-rose-50 dark:border-rose-900/50 dark:text-rose-400"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        </section>
      </div>

      {/* Notification Feed */}
      <section className="rounded-3xl border border-neutral-200 bg-white p-5 sm:p-6 dark:border-neutral-800 dark:bg-[#111816]">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-neutral-100 pb-4 dark:border-neutral-800">
          <div>
            <h3 className="font-display text-base font-bold text-neutral-950 dark:text-white">
              سجل التنبيهات الواردة ({notifications.length})
            </h3>
            <p className="text-xs text-neutral-500 dark:text-neutral-400">
              محفوظة محلياً لمتابعة التغيرات التي تم رصدها
            </p>
          </div>
          {notifications.length > 0 && (
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onMarkAllRead}
                className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-neutral-200 px-3 text-xs font-semibold text-neutral-700 hover:border-[#C59B27] dark:border-neutral-700 dark:text-neutral-200"
              >
                <CheckCheck className="h-4 w-4" />
                <span>تحديد كمقروء</span>
              </button>
              <button
                type="button"
                onClick={onClearNotifications}
                className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-rose-200 px-3 text-xs font-semibold text-rose-700 hover:bg-rose-50 dark:border-rose-900/40 dark:text-rose-300"
              >
                <Trash2 className="h-4 w-4" />
                <span>مسح</span>
              </button>
            </div>
          )}
        </div>

        {notifications.length === 0 ? (
          <p className="py-8 text-center text-xs text-neutral-500 dark:text-neutral-400">
            لا توجد تنبيهات مسجلة حالياً.
          </p>
        ) : (
          <div className="mt-2 divide-y divide-neutral-100 dark:divide-neutral-800">
            {notifications.map((n) => (
              <div key={n.id} className="flex items-start justify-between gap-3 py-3.5">
                <div>
                  <div className="flex items-center gap-2">
                    <p className="text-sm font-bold text-neutral-950 dark:text-white">
                      {n.title}
                    </p>
                    {!n.read && (
                      <span className="text-[11px] font-semibold text-[#B5851B] dark:text-[#E5C158]">
                        · جديد
                      </span>
                    )}
                  </div>
                  <p className="mt-0.5 text-xs leading-relaxed text-neutral-600 dark:text-neutral-300">
                    {n.message}
                  </p>
                </div>
                <span className="font-mono-num text-[11px] text-neutral-400 whitespace-nowrap">
                  {formatDateTimeShortAr(n.timestamp)}
                </span>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
};
