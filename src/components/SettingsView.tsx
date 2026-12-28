import {
  Bell,
  Calendar,
  Clock,
  Coins,
  History,
  Info,
  MessageSquare,
  Moon,
  RefreshCw,
  ShieldCheck,
  Smartphone,
  Sun,
  Trash2,
} from 'lucide-react';
import React, {useState} from 'react';
import {APP_BUILD_DATE, APP_VERSION} from '../config/version';
import type {
  AppSettings,
  InfoPageId,
  MarketSnapshot,
  NotificationSettings,
  PriceTarget,
  SettingsSubTab,
  SmartNotificationItem,
  TabId,
} from '../types/market';
import {formatDateTimeShortAr} from '../utils/formatters';
import {PWAInstallButton} from './PWAInstallButton';
import {SmartAlertsPanel} from './SmartAlertsPanel';

interface SettingsViewProps {
  settings: AppSettings;
  snapshot: MarketSnapshot | null;
  historyCount: number;
  subTab: SettingsSubTab;
  onChangeSubTab: (sub: SettingsSubTab) => void;
  targets: PriceTarget[];
  notifications: SmartNotificationItem[];
  unreadCount: number;
  onUpdateSettings: (partial: Partial<AppSettings>) => void;
  onUpdateNotificationSettings: (partial: Partial<NotificationSettings>) => void;
  onAddTarget: (target: Omit<PriceTarget, 'id' | 'createdAt' | 'active'>) => void;
  onToggleTargetActive: (target: PriceTarget) => void;
  onDeleteTarget: (id: string) => void;
  onMarkAllRead: () => void;
  onClearNotifications: () => void;
  onClearHistory: () => void;
  onClearAllData: () => void;
  onNavigateTab: (tab: TabId) => void;
  onOpenInfoPage: (page: InfoPageId) => void;
  isOfflineReady: boolean;
  hasAppUpdate: boolean;
  isCheckingUpdate: boolean;
  updateStatusMessage: string | null;
  onCheckAppUpdate: () => void;
  onApplyAppUpdate: () => void;
}

export const SettingsView: React.FC<SettingsViewProps> = ({
  settings,
  snapshot,
  historyCount,
  subTab,
  onChangeSubTab,
  targets,
  notifications,
  unreadCount,
  onUpdateSettings,
  onUpdateNotificationSettings,
  onAddTarget,
  onToggleTargetActive,
  onDeleteTarget,
  onMarkAllRead,
  onClearNotifications,
  onClearHistory,
  onClearAllData,
  onNavigateTab,
  onOpenInfoPage,
  isOfflineReady,
  hasAppUpdate,
  isCheckingUpdate,
  updateStatusMessage,
  onCheckAppUpdate,
  onApplyAppUpdate,
}) => {
  const [confirmClearHistory, setConfirmClearHistory] = useState(false);
  const [confirmClearAll, setConfirmClearAll] = useState(false);

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="font-display text-2xl font-extrabold text-neutral-950 dark:text-white">
            الإعدادات والتنبيهات الذكية
          </h1>
          <p className="mt-1 text-xs text-neutral-500 sm:text-sm dark:text-neutral-400">
            تحكم في التحديث التلقائي، المظهر، الإشعارات، الإعلانات، والبيانات المخزنة محلياً
          </p>
        </div>

        <div className="flex items-center gap-1 self-start rounded-xl bg-neutral-200/70 p-1 dark:bg-[#111816]">
          <button
            type="button"
            onClick={() => onChangeSubTab('general')}
            className={`inline-flex min-h-[40px] items-center gap-1.5 rounded-lg px-4 text-xs font-semibold transition ${
              subTab === 'general'
                ? 'bg-white text-[#093326] shadow-xs dark:bg-[#1B2622] dark:text-[#E5C158]'
                : 'text-neutral-600 dark:text-neutral-400'
            }`}
          >
            <span>الإعدادات العامة</span>
          </button>
          <button
            type="button"
            onClick={() => onChangeSubTab('alerts')}
            className={`inline-flex min-h-[40px] items-center gap-1.5 rounded-lg px-4 text-xs font-semibold transition ${
              subTab === 'alerts'
                ? 'bg-white text-[#093326] shadow-xs dark:bg-[#1B2622] dark:text-[#E5C158]'
                : 'text-neutral-600 dark:text-neutral-400'
            }`}
          >
            <Bell className="h-3.5 w-3.5" />
            <span>
              الإشعارات الذكية
              {unreadCount > 0 ? ` (${unreadCount})` : ''}
            </span>
          </button>
        </div>
      </div>

      {subTab === 'alerts' ? (
        <SmartAlertsPanel
          snapshot={snapshot}
          settings={settings.notifications}
          targets={targets}
          notifications={notifications}
          onUpdateNotificationSettings={onUpdateNotificationSettings}
          onAddTarget={onAddTarget}
          onToggleTargetActive={onToggleTargetActive}
          onDeleteTarget={onDeleteTarget}
          onMarkAllRead={onMarkAllRead}
          onClearNotifications={onClearNotifications}
        />
      ) : (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <div className="space-y-6 lg:col-span-7">
            {/* Theme Appearance */}
            <section className="rounded-3xl border border-neutral-200 bg-white p-5 sm:p-6 dark:border-neutral-800 dark:bg-[#111816]">
              <h2 className="font-display text-base font-bold text-neutral-950 dark:text-white">
                المظهر والألوان
              </h2>
              <p className="mt-1 text-xs text-neutral-500 dark:text-neutral-400">
                اختر الوضع الليلي أو النهاري المفضل لك
              </p>

              <div className="mt-4 grid grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={() => onUpdateSettings({theme: 'light'})}
                  className={`flex min-h-[52px] items-center justify-center gap-2.5 rounded-2xl border px-4 py-3 text-sm font-semibold transition ${
                    settings.theme === 'light'
                      ? 'border-[#093326] bg-[#093326] text-white'
                      : 'border-neutral-200 bg-neutral-50 text-neutral-800 dark:border-neutral-800 dark:bg-[#0B0F0E] dark:text-neutral-200'
                  }`}
                >
                  <Sun className="h-4 w-4" />
                  <span>الوضع النهاري</span>
                </button>

                <button
                  type="button"
                  onClick={() => onUpdateSettings({theme: 'dark'})}
                  className={`flex min-h-[52px] items-center justify-center gap-2.5 rounded-2xl border px-4 py-3 text-sm font-semibold transition ${
                    settings.theme === 'dark'
                      ? 'border-[#C59B27] bg-[#C59B27] text-[#0B0F0E]'
                      : 'border-neutral-200 bg-neutral-50 text-neutral-800 dark:border-neutral-800 dark:bg-[#0B0F0E] dark:text-neutral-200'
                  }`}
                >
                  <Moon className="h-4 w-4" />
                  <span>الوضع الليلي</span>
                </button>
              </div>
            </section>

            {/* Notifications & Ads Quick Switches */}
            <section className="rounded-3xl border border-neutral-200 bg-white p-5 sm:p-6 dark:border-neutral-800 dark:bg-[#111816]">
              <h2 className="font-display text-base font-bold text-neutral-950 dark:text-white">
                الإشعارات والإعلانات
              </h2>

              <div className="mt-4 divide-y divide-neutral-100 dark:divide-neutral-800">
                {/* Master Notifications Switch */}
                <div className="flex items-center justify-between gap-4 py-3.5">
                  <div className="flex items-center gap-2.5">
                    <Bell className="h-4 w-4 text-[#B5851B] dark:text-[#E5C158]" />
                    <div>
                      <p className="text-sm font-bold text-neutral-900 dark:text-white">
                        تشغيل الإشعارات الذكية
                      </p>
                      <p className="text-xs text-neutral-500 dark:text-neutral-400">
                        تنبيهات تغير أسعار الذهب والعملات والأسعار المستهدفة
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={settings.notifications.enabled}
                    onClick={() =>
                      onUpdateNotificationSettings({enabled: !settings.notifications.enabled})
                    }
                    className={`relative inline-flex h-7 w-12 shrink-0 items-center rounded-full transition-colors ${
                      settings.notifications.enabled
                        ? 'bg-[#093326] dark:bg-[#C59B27]'
                        : 'bg-neutral-300 dark:bg-neutral-700'
                    }`}
                  >
                    <span
                      className={`inline-block h-5 w-5 transform rounded-full bg-white transition-transform ${
                        settings.notifications.enabled ? '-translate-x-6' : '-translate-x-1'
                      }`}
                    />
                  </button>
                </div>
              </div>
            </section>

            {/* Auto Refresh & Calculator Defaults */}
            <section className="rounded-3xl border border-neutral-200 bg-white p-5 sm:p-6 dark:border-neutral-800 dark:bg-[#111816]">
              <div className="space-y-5">
                <div>
                  <div className="flex items-center gap-2">
                    <Clock className="h-4 w-4 text-[#B5851B] dark:text-[#E5C158]" />
                    <h2 className="font-display text-base font-bold text-neutral-950 dark:text-white">
                      فترة تحديث الأسعار التلقائي
                    </h2>
                  </div>
                  <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4">
                    {[
                      {value: 0 as const, label: 'عند الفتح فقط'},
                      {value: 1 as const, label: 'كل دقيقة'},
                      {value: 5 as const, label: 'كل 5 دقائق'},
                      {value: 15 as const, label: 'كل 15 دقيقة'},
                    ].map((opt) => (
                      <button
                        key={opt.value}
                        type="button"
                        onClick={() => onUpdateSettings({autoRefreshMinutes: opt.value})}
                        className={`min-h-[44px] rounded-xl border px-3 text-xs font-semibold transition ${
                          settings.autoRefreshMinutes === opt.value
                            ? 'border-[#093326] bg-[#093326] text-white dark:border-[#C59B27] dark:bg-[#C59B27] dark:text-[#0B0F0E]'
                            : 'border-neutral-200 bg-neutral-50 text-neutral-700 dark:border-neutral-800 dark:bg-[#0B0F0E] dark:text-neutral-300'
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="border-t border-neutral-100 pt-5 dark:border-neutral-800">
                  <div className="flex items-center gap-2">
                    <Coins className="h-4 w-4 text-[#B5851B] dark:text-[#E5C158]" />
                    <h2 className="font-display text-base font-bold text-neutral-950 dark:text-white">
                      العيار الافتراضي في حاسبة الذهب
                    </h2>
                  </div>
                  <div className="mt-3 grid grid-cols-3 gap-2 sm:grid-cols-6">
                    {[
                      {id: '24k' as const, label: '24'},
                      {id: '22k' as const, label: '22'},
                      {id: '21k' as const, label: '21'},
                      {id: '18k' as const, label: '18'},
                      {id: '14k' as const, label: '14'},
                      {id: '12k' as const, label: '12'},
                    ].map((k) => (
                      <button
                        key={k.id}
                        type="button"
                        onClick={() => onUpdateSettings({defaultKarat: k.id})}
                        className={`min-h-[44px] rounded-xl border px-3 text-xs font-bold transition ${
                          settings.defaultKarat === k.id
                            ? 'border-[#093326] bg-[#093326] text-white dark:border-[#C59B27] dark:bg-[#C59B27] dark:text-[#0B0F0E]'
                            : 'border-neutral-200 bg-neutral-50 text-neutral-700 dark:border-neutral-800 dark:bg-[#0B0F0E] dark:text-neutral-300'
                        }`}
                      >
                        عيار {k.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="flex items-center justify-between gap-4 border-t border-neutral-100 pt-5 dark:border-neutral-800">
                  <div className="flex items-center gap-2.5">
                    <Calendar className="h-4 w-4 text-[#093326] dark:text-emerald-400" />
                    <div>
                      <p className="text-sm font-bold text-neutral-900 dark:text-white">
                        عرض التاريخ الهجري
                      </p>
                      <p className="text-xs text-neutral-500 dark:text-neutral-400">
                        إظهار تقويم أم القرى بجانب التاريخ الميلادي
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={settings.showHijriDate}
                    onClick={() => onUpdateSettings({showHijriDate: !settings.showHijriDate})}
                    className={`relative inline-flex h-7 w-12 shrink-0 items-center rounded-full transition-colors ${
                      settings.showHijriDate
                        ? 'bg-[#093326] dark:bg-[#C59B27]'
                        : 'bg-neutral-300 dark:bg-neutral-700'
                    }`}
                  >
                    <span
                      className={`inline-block h-5 w-5 transform rounded-full bg-white transition-transform ${
                        settings.showHijriDate ? '-translate-x-6' : '-translate-x-1'
                      }`}
                    />
                  </button>
                </div>
              </div>
            </section>
          </div>

          {/* Right Column: PWA, Version/Last Update, History & Data Management, Info Links */}
          <div className="space-y-6 lg:col-span-5">
            <section className="rounded-3xl border border-neutral-200 bg-white p-5 sm:p-6 dark:border-neutral-800 dark:bg-[#111816]">
              <div className="flex items-center gap-2.5">
                <Smartphone className="h-5 w-5 text-[#B5851B] dark:text-[#E5C158]" />
                <h2 className="font-display text-base font-bold text-neutral-950 dark:text-white">
                  تثبيت التطبيق والنسخة (PWA)
                </h2>
              </div>

              <div className="mt-3 space-y-2 text-xs text-neutral-600 dark:text-neutral-400">
                <div className="flex justify-between gap-2">
                  <span>إصدار التطبيق</span>
                  <span className="font-mono-num font-bold text-neutral-900 dark:text-white">
                    v{APP_VERSION} ({APP_BUILD_DATE})
                  </span>
                </div>
                <div className="flex justify-between gap-2">
                  <span>آخر تحديث ناجح للذهب</span>
                  <span className="font-mono-num font-semibold text-neutral-900 dark:text-white">
                    {snapshot ? formatDateTimeShortAr(snapshot.goldUpdatedAt || snapshot.fetchedAt) : '—'}
                  </span>
                </div>
                <div className="flex justify-between gap-2">
                  <span>آخر تحديث ناجح للعملات</span>
                  <span className="font-mono-num font-semibold text-neutral-900 dark:text-white">
                    {snapshot
                      ? formatDateTimeShortAr(snapshot.currencyUpdatedAt || snapshot.fetchedAt)
                      : '—'}
                  </span>
                </div>
                <div className="flex justify-between gap-2">
                  <span>وضع العمل دون إنترنت</span>
                  <span
                    className={`font-semibold ${
                      isOfflineReady
                        ? 'text-emerald-700 dark:text-emerald-400'
                        : 'text-neutral-600 dark:text-neutral-300'
                    }`}
                  >
                    {isOfflineReady ? 'مفعّل وجاهز (Service Worker)' : 'جاري التجهيز...'}
                  </span>
                </div>
              </div>

              <div className="mt-4 space-y-2.5">
                <PWAInstallButton variant="card" />

                {hasAppUpdate ? (
                  <button
                    type="button"
                    onClick={onApplyAppUpdate}
                    className="inline-flex min-h-[42px] w-full items-center justify-center gap-2 rounded-xl bg-[#C59B27] px-4 text-xs font-bold text-[#0B0F0E] transition hover:bg-[#D4AF37]"
                  >
                    <RefreshCw className="h-4 w-4" />
                    <span>تثبيت التحديث الجديد الآن (مع حفظ البيانات)</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={onCheckAppUpdate}
                    disabled={isCheckingUpdate}
                    className="inline-flex min-h-[42px] w-full items-center justify-center gap-2 rounded-xl border border-neutral-200 bg-neutral-50 px-4 text-xs font-semibold text-neutral-800 transition hover:border-[#C59B27] disabled:opacity-60 dark:border-neutral-700 dark:bg-[#0B0F0E] dark:text-neutral-200"
                  >
                    <RefreshCw className={`h-3.5 w-3.5 ${isCheckingUpdate ? 'animate-spin' : ''}`} />
                    <span>{isCheckingUpdate ? 'جاري الفحص...' : 'التحقق من وجود تحديث للتطبيق'}</span>
                  </button>
                )}

                {updateStatusMessage && (
                  <p className="text-center text-[11px] font-medium text-neutral-600 dark:text-neutral-400">
                    {updateStatusMessage}
                  </p>
                )}
              </div>
            </section>

            {/* History & Data Management */}
            <section className="rounded-3xl border border-neutral-200 bg-white p-5 sm:p-6 dark:border-neutral-800 dark:bg-[#111816]">
              <h2 className="font-display text-base font-bold text-neutral-950 dark:text-white">
                إدارة سجل الأسعار والبيانات
              </h2>
              <div className="mt-3 space-y-2 text-xs text-neutral-600 dark:text-neutral-400">
                <div className="flex justify-between gap-2">
                  <span>القراءات التاريخية المحفوظة</span>
                  <span className="font-mono-num font-semibold text-neutral-900 dark:text-white">
                    {historyCount} قراءة
                  </span>
                </div>
              </div>

              <div className="mt-4 space-y-2.5">
                <button
                  type="button"
                  onClick={() => onNavigateTab('history')}
                  className="inline-flex min-h-[42px] w-full items-center justify-center gap-2 rounded-xl border border-neutral-200 bg-neutral-50 px-4 text-xs font-semibold text-neutral-800 hover:border-[#C59B27] dark:border-neutral-700 dark:bg-[#0B0F0E] dark:text-neutral-200"
                >
                  <History className="h-4 w-4" />
                  <span>فتح سجل الأسعار التاريخي</span>
                </button>

                {historyCount > 0 && !confirmClearHistory && (
                  <button
                    type="button"
                    onClick={() => setConfirmClearHistory(true)}
                    className="inline-flex min-h-[42px] w-full items-center justify-center gap-2 rounded-xl border border-rose-200 bg-rose-50 px-4 text-xs font-semibold text-rose-700 hover:bg-rose-100 dark:border-rose-900/40 dark:bg-rose-950/30 dark:text-rose-300"
                  >
                    <Trash2 className="h-4 w-4" />
                    <span>حذف سجل الأسعار ({historyCount})</span>
                  </button>
                )}

                {confirmClearHistory && (
                  <div className="rounded-2xl border border-rose-200 bg-rose-50 p-3.5 dark:border-rose-900/50 dark:bg-rose-950/40">
                    <p className="text-xs font-semibold text-rose-900 dark:text-rose-200">
                      هل أنت متأكد من حذف جميع السجلات التاريخية من IndexedDB؟
                    </p>
                    <div className="mt-3 flex gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          onClearHistory();
                          setConfirmClearHistory(false);
                        }}
                        className="min-h-[38px] flex-1 rounded-xl bg-rose-600 px-3 text-xs font-semibold text-white hover:bg-rose-700"
                      >
                        تأكيد الحذف
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmClearHistory(false)}
                        className="min-h-[38px] flex-1 rounded-xl border border-neutral-300 bg-white px-3 text-xs font-semibold text-neutral-700 dark:border-neutral-700 dark:bg-[#111816] dark:text-neutral-200"
                      >
                        إلغاء
                      </button>
                    </div>
                  </div>
                )}

                {!confirmClearAll ? (
                  <button
                    type="button"
                    onClick={() => setConfirmClearAll(true)}
                    className="inline-flex min-h-[42px] w-full items-center justify-center gap-2 rounded-xl border border-neutral-200 px-4 text-xs font-semibold text-rose-700 hover:bg-rose-50 dark:border-neutral-800 dark:text-rose-400 dark:hover:bg-rose-950/20"
                  >
                    <Trash2 className="h-4 w-4" />
                    <span>مسح جميع بيانات التطبيق وإعادة التعيين</span>
                  </button>
                ) : (
                  <div className="rounded-2xl border border-rose-300 bg-rose-50 p-3.5 dark:border-rose-900/60 dark:bg-rose-950/40">
                    <p className="text-xs font-semibold text-rose-900 dark:text-rose-200">
                      سيتم حذف سجل الأسعار والأهداف والإشعارات وإعادة الإعدادات للوضع الافتراضي. هل تريد المتابعة؟
                    </p>
                    <div className="mt-3 flex gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          onClearAllData();
                          setConfirmClearAll(false);
                        }}
                        className="min-h-[38px] flex-1 rounded-xl bg-rose-600 px-3 text-xs font-semibold text-white hover:bg-rose-700"
                      >
                        نعم، امسح الكل
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmClearAll(false)}
                        className="min-h-[38px] flex-1 rounded-xl border border-neutral-300 bg-white px-3 text-xs font-semibold text-neutral-700 dark:border-neutral-700 dark:bg-[#111816] dark:text-neutral-200"
                      >
                        إلغاء
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </section>

            {/* Info Pages Links */}
            <section className="rounded-3xl border border-neutral-200 bg-white p-5 sm:p-6 dark:border-neutral-800 dark:bg-[#111816]">
              <h2 className="font-display text-base font-bold text-neutral-950 dark:text-white">
                عن التطبيق والخصوصية
              </h2>
              <div className="mt-3 divide-y divide-neutral-100 dark:divide-neutral-800">
                {[
                  {id: 'about' as const, label: 'من نحن', icon: Info},
                  {id: 'privacy' as const, label: 'سياسة الخصوصية', icon: ShieldCheck},
                  {id: 'contact' as const, label: 'اتصل بنا', icon: MessageSquare},
                ].map((link) => {
                  const Icon = link.icon;
                  return (
                    <button
                      key={link.id}
                      type="button"
                      onClick={() => onOpenInfoPage(link.id)}
                      className="flex min-h-[46px] w-full items-center justify-between text-right text-sm font-semibold text-neutral-800 hover:text-[#093326] dark:text-neutral-200 dark:hover:text-[#E5C158]"
                    >
                      <span className="inline-flex items-center gap-2.5">
                        <Icon className="h-4 w-4 text-[#B5851B] dark:text-[#E5C158]" />
                        <span>{link.label}</span>
                      </span>
                      <span className="text-xs text-neutral-400">عرض</span>
                    </button>
                  );
                })}
              </div>
            </section>
          </div>
        </div>
      )}
    </div>
  );
};
