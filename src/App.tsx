import {App as CapacitorApp} from '@capacitor/app';
import type {PluginListenerHandle} from '@capacitor/core';
import {SplashScreen} from '@capacitor/splash-screen';
import {Bell, RefreshCw, X} from 'lucide-react';
import {useCallback, useEffect, useRef, useState} from 'react';
import {useRegisterSW} from 'virtual:pwa-register/react';
import {BottomNav} from './components/BottomNav';
import {CurrenciesView} from './components/CurrenciesView';
import {DashboardView} from './components/DashboardView';
import {GoldView} from './components/GoldView';
import {HistoryView} from './components/HistoryView';
import {InfoPagesView} from './components/InfoPagesView';
import {MobileInstallPrompt} from './components/MobileInstallPrompt';
import {SettingsView} from './components/SettingsView';
import {TopBar} from './components/TopBar';
import {APP_VERSION} from './config/version';
import {useOnlineStatus} from './hooks/useOnlineStatus';
import {capLoadSettings} from './services/capacitorStorage';
import {
  idbClearNotifications,
  idbDeleteTarget,
  idbGetNotifications,
  idbGetTargets,
  idbMarkAllNotificationsRead,
  idbSaveTarget,
} from './services/indexedDb';
import {
  fetchMarketRatesSmart,
  isNativeCapacitorApp,
  probeMarketConnectivity,
} from './services/marketClient';
import {
  clearAllAppData,
  clearAllHistory,
  DEFAULT_SETTINGS,
  getHistoryCount,
  loadBestSavedSnapshot,
  loadSavedSnapshotSync,
  loadSettings,
  migrateLegacyStorageToIndexedDb,
  persistSnapshotAndHistory,
  saveSettings,
} from './services/marketStorage';
import {
  createRefreshErrorNotification,
  evaluateSmartNotifications,
} from './services/notificationEngine';
import type {
  AppSettings,
  InfoPageId,
  MarketSnapshot,
  NotificationSettings,
  PriceTarget,
  SettingsSubTab,
  SmartNotificationItem,
  TabId,
} from './types/market';

export default function App() {
  const browserOnline = useOnlineStatus();
  const [verifiedOnline, setVerifiedOnline] = useState<boolean>(browserOnline);
  const [activeTab, setActiveTab] = useState<TabId>('dashboard');
  const [settingsSubTab, setSettingsSubTab] = useState<SettingsSubTab>('general');
  const [infoPage, setInfoPage] = useState<InfoPageId>('about');
  const [settings, setSettings] = useState<AppSettings>(() => loadSettings());

  const [snapshot, setSnapshot] = useState<MarketSnapshot | null>(() => loadSavedSnapshotSync());
  const [historyCount, setHistoryCount] = useState<number>(0);
  const [historyRefreshKey, setHistoryRefreshKey] = useState<number>(0);

  const [targets, setTargets] = useState<PriceTarget[]>([]);
  const [notifications, setNotifications] = useState<SmartNotificationItem[]>([]);
  const [activeToast, setActiveToast] = useState<SmartNotificationItem | null>(null);

  const [isLoading, setIsLoading] = useState<boolean>(() => !loadSavedSnapshotSync());
  const [isRefreshing, setIsRefreshing] = useState<boolean>(false);
  const [isCachedData, setIsCachedData] = useState<boolean>(() => Boolean(loadSavedSnapshotSync()));
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const [swOfflineReady, setSwOfflineReady] = useState<boolean>(() => isNativeCapacitorApp());
  const [isCheckingAppUpdate, setIsCheckingAppUpdate] = useState<boolean>(false);
  const [appUpdateStatusMsg, setAppUpdateStatusMsg] = useState<string | null>(null);
  const swRegistrationRef = useRef<ServiceWorkerRegistration | null>(null);

  const {
    offlineReady: [offlineReady],
    needRefresh: [needRefresh, setNeedRefresh],
    updateServiceWorker,
  } = useRegisterSW({
    onRegisteredSW(_swUrl, registration) {
      if (registration) {
        swRegistrationRef.current = registration;
        if (registration.active) {
          setSwOfflineReady(true);
        }
        setInterval(() => {
          registration.update().catch(() => {});
        }, 30 * 60_000);
      }
    },
    onOfflineReady() {
      setSwOfflineReady(true);
    },
    onRegisterError() {
      // Ignore SW errors in dev or unsupported environments
    },
  });

  const fetchingRef = useRef(false);
  const prevOnlineRef = useRef<boolean>(browserOnline);
  const snapshotRef = useRef<MarketSnapshot | null>(snapshot);
  const targetsRef = useRef<PriceTarget[]>(targets);
  const settingsRef = useRef<AppSettings>(settings);
  const isCachedDataRef = useRef<boolean>(isCachedData);
  const activeTabRef = useRef<TabId>(activeTab);

  snapshotRef.current = snapshot;
  targetsRef.current = targets;
  settingsRef.current = settings;
  isCachedDataRef.current = isCachedData;
  activeTabRef.current = activeTab;

  // Apply dark/light theme cleanly
  useEffect(() => {
    const root = document.documentElement;
    if (settings.theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    saveSettings(settings);
  }, [settings]);

  // Verify real connectivity via /api/health or direct public market APIs
  const probeConnectivity = useCallback(async (): Promise<boolean> => {
    const ok = await probeMarketConnectivity();
    setVerifiedOnline(ok);
    return ok;
  }, []);

  const fetchLiveRates = useCallback(
    async (force = false, isManual = false) => {
      if (fetchingRef.current) return;
      fetchingRef.current = true;
      setIsRefreshing(true);
      setErrorMessage(null);

      const prevSnap = snapshotRef.current;

      try {
        const data = await fetchMarketRatesSmart(force);
        setVerifiedOnline(true);

        const {mergedSnapshot, historyAdded, historyCount: nextCount} =
          await persistSnapshotAndHistory(data);

        setSnapshot(mergedSnapshot);
        setHistoryCount(nextCount);
        if (historyAdded) {
          setHistoryRefreshKey((k) => k + 1);
        }
        setIsCachedData(
          mergedSnapshot.goldStatus === 'cached' && mergedSnapshot.currencyStatus === 'cached',
        );

        const {createdNotifications, updatedTargets} = await evaluateSmartNotifications({
          previousSnapshot: prevSnap,
          newSnapshot: mergedSnapshot,
          settings: settingsRef.current.notifications,
          targets: targetsRef.current,
          isManualRefresh: isManual,
        });

        if (updatedTargets !== targetsRef.current) {
          setTargets(updatedTargets);
        }

        if (createdNotifications.length > 0) {
          setNotifications((prev) => [...createdNotifications, ...prev].slice(0, 60));
          setActiveToast(createdNotifications[0]);
        }
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'تعذر الاتصال بمصدر البيانات.';
        setErrorMessage(msg);
        await probeConnectivity();

        const bestSaved = await loadBestSavedSnapshot();
        if (bestSaved) {
          setSnapshot(bestSaved);
          setIsCachedData(true);
        }

        const errNotif = await createRefreshErrorNotification(
          msg,
          settingsRef.current.notifications,
        );
        if (errNotif) {
          setNotifications((prev) => [errNotif, ...prev].slice(0, 60));
          setActiveToast(errNotif);
        }
      } finally {
        setIsLoading(false);
        setIsRefreshing(false);
        fetchingRef.current = false;
      }
    },
    [probeConnectivity],
  );

  // Initial Offline-First Boot with strict 1.5s non-blocking transition guarantee
  useEffect(() => {
    let mounted = true;

    const hideSplashNow = () => {
      try {
        (window as unknown as {__hideAppSplash?: () => void}).__hideAppSplash?.();
      } catch {
        // Ignore
      }
      SplashScreen.hide().catch(() => {
        // Ignore on web browsers
      });
    };

    const withTimeout = <T,>(promise: Promise<T>, ms: number, fallback: T): Promise<T> =>
      Promise.race([
        promise.catch(() => fallback),
        new Promise<T>((resolve) => setTimeout(() => resolve(fallback), ms)),
      ]);

    // ضمان عدم تعليق شاشة التحميل لأكثر من 1.5 ثانية حتى عند بطء أو تعطل الـ API
    const loadingGuard = setTimeout(() => {
      if (!mounted) return;
      setIsLoading(false);
      hideSplashNow();
    }, 1500);

    async function boot() {
      hideSplashNow();

      try {
        localStorage.removeItem('saudi_gold_ad_modal_last_ts');
      } catch {
        // Ignore storage errors
      }

      await withTimeout(migrateLegacyStorageToIndexedDb(), 1000, undefined);
      const [savedSnap, count, savedTargets, savedNotifs, nativeSettings] = await Promise.all([
        withTimeout(loadBestSavedSnapshot(), 1200, null),
        withTimeout(getHistoryCount(), 1000, 0),
        withTimeout(idbGetTargets(), 1000, []),
        withTimeout(idbGetNotifications(60), 1000, []),
        withTimeout(capLoadSettings(), 1000, null),
      ]);

      if (!mounted) return;
      if (nativeSettings && !localStorage.getItem('saudi_gold_currency_settings_v1')) {
        setSettings((prev) => ({
          ...prev,
          ...nativeSettings,
          notifications: {
            ...prev.notifications,
            ...(nativeSettings.notifications || {}),
          },
        }));
      }
      if (savedSnap) {
        setSnapshot(savedSnap);
        setIsCachedData(true);
        setIsLoading(false);
      }
      setHistoryCount(count);
      setTargets(savedTargets);
      setNotifications(savedNotifs);

      if (typeof navigator !== 'undefined' && !navigator.onLine) {
        setVerifiedOnline(false);
        setIsLoading(false);
        setIsCachedData(true);
        return;
      }

      // جلب الأسعار مباشرة في الخلفية دون تعليق الواجهة بانتظار فحص مسبق طويل
      fetchLiveRates(false, false);
    }

    boot().catch(() => {
      if (mounted) {
        setIsLoading(false);
        hideSplashNow();
      }
    });

    return () => {
      mounted = false;
      clearTimeout(loadingGuard);
    };
  }, [fetchLiveRates]);

  // Auto-detect internet reconnection (handles Web + Android Capacitor Network events)
  useEffect(() => {
    const cameBackOnline = !prevOnlineRef.current && browserOnline;
    prevOnlineRef.current = browserOnline;

    if (!browserOnline) {
      setVerifiedOnline(false);
      setIsCachedData(true);
      return;
    }

    if (cameBackOnline) {
      let cancelled = false;
      let retryTimer: ReturnType<typeof setTimeout> | null = null;

      probeConnectivity().then((ok) => {
        if (cancelled) return;
        if (ok) {
          fetchLiveRates(true, false);
        } else {
          setIsCachedData(true);
          // Android mobile data/Wi-Fi DNS can take 1-2s to settle after networkStatusChange
          retryTimer = setTimeout(async () => {
            if (cancelled) return;
            const retryOk = await probeConnectivity();
            if (!cancelled && retryOk) {
              fetchLiveRates(true, false);
            }
          }, 2500);
        }
      });

      return () => {
        cancelled = true;
        if (retryTimer) clearTimeout(retryTimer);
      };
    }
  }, [browserOnline, probeConnectivity, fetchLiveRates]);

  // Periodic offline probe or online auto-refresh
  useEffect(() => {
    if (!verifiedOnline) {
      const probeTimer = setInterval(async () => {
        if (browserOnline || (typeof navigator !== 'undefined' && navigator.onLine)) {
          const ok = await probeConnectivity();
          if (ok) {
            fetchLiveRates(true, false);
          }
        }
      }, 15_000);
      return () => clearInterval(probeTimer);
    }

    if (settings.autoRefreshMinutes <= 0) return;
    const intervalMs = settings.autoRefreshMinutes * 60_000;
    const timer = setInterval(() => {
      fetchLiveRates(true, false);
    }, intervalMs);
    return () => clearInterval(timer);
  }, [verifiedOnline, browserOnline, settings.autoRefreshMinutes, probeConnectivity, fetchLiveRates]);

  // Refresh on returning to foreground (Web visibilitychange + Capacitor Android appStateChange)
  useEffect(() => {
    let active = true;
    let appHandle: PluginListenerHandle | null = null;
    let backHandle: PluginListenerHandle | null = null;

    const handleResumeCheck = async () => {
      const ok = await probeConnectivity();
      if (!ok || !active) return;
      const lastMs = snapshotRef.current
        ? new Date(snapshotRef.current.fetchedAt).getTime()
        : 0;
      const thresholdMs = Math.max(settingsRef.current.autoRefreshMinutes, 1) * 60_000;
      if (!snapshotRef.current || isCachedDataRef.current || Date.now() - lastMs >= thresholdMs) {
        fetchLiveRates(true, false);
      }
    };

    const handleVisibility = () => {
      if (document.visibilityState === 'visible') {
        void handleResumeCheck();
      }
    };

    document.addEventListener('visibilitychange', handleVisibility);

    CapacitorApp.addListener('appStateChange', ({isActive}) => {
      if (isActive) {
        void handleResumeCheck();
      }
    })
      .then((handle) => {
        if (active) {
          appHandle = handle;
        } else {
          void handle.remove();
        }
      })
      .catch(() => {
        // Ignore on non-Capacitor platforms
      });

    CapacitorApp.addListener('backButton', () => {
      if (activeTabRef.current === 'info') {
        setActiveTab('settings');
        return;
      }
      if (activeTabRef.current !== 'dashboard') {
        setActiveTab('dashboard');
        window.scrollTo({top: 0, behavior: 'smooth'});
        return;
      }
      void CapacitorApp.minimizeApp();
    })
      .then((handle) => {
        if (active) {
          backHandle = handle;
        } else {
          void handle.remove();
        }
      })
      .catch(() => {
        // Ignore on non-Capacitor platforms
      });

    return () => {
      active = false;
      document.removeEventListener('visibilitychange', handleVisibility);
      if (appHandle) {
        void appHandle.remove();
      }
      if (backHandle) {
        void backHandle.remove();
      }
    };
  }, [probeConnectivity, fetchLiveRates]);

  // Auto-dismiss toast
  useEffect(() => {
    if (!activeToast) return;
    const t = setTimeout(() => setActiveToast(null), 6000);
    return () => clearTimeout(t);
  }, [activeToast]);

  const handleUpdateSettings = (partial: Partial<AppSettings>) => {
    setSettings((prev) => ({...prev, ...partial}));
  };

  const handleUpdateNotificationSettings = (partial: Partial<NotificationSettings>) => {
    setSettings((prev) => ({
      ...prev,
      notifications: {...prev.notifications, ...partial},
    }));
  };

  const handleAddTarget = async (
    targetInput: Omit<PriceTarget, 'id' | 'createdAt' | 'active'>,
  ) => {
    const newTarget: PriceTarget = {
      ...targetInput,
      id: `tgt-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      active: true,
      createdAt: new Date().toISOString(),
    };
    await idbSaveTarget(newTarget);
    setTargets((prev) => [newTarget, ...prev]);
  };

  const handleToggleTargetActive = async (target: PriceTarget) => {
    const updated: PriceTarget = {...target, active: true, triggeredAt: undefined};
    await idbSaveTarget(updated);
    setTargets((prev) => prev.map((t) => (t.id === updated.id ? updated : t)));
  };

  const handleDeleteTarget = async (id: string) => {
    await idbDeleteTarget(id);
    setTargets((prev) => prev.filter((t) => t.id !== id));
  };

  const handleMarkAllRead = async () => {
    await idbMarkAllNotificationsRead();
    setNotifications((prev) => prev.map((n) => ({...n, read: true})));
  };

  const handleClearNotifications = async () => {
    await idbClearNotifications();
    setNotifications([]);
  };

  const handleClearHistory = async () => {
    await clearAllHistory();
    setHistoryCount(0);
    setHistoryRefreshKey((k) => k + 1);
  };

  const handleCheckAppUpdate = useCallback(async () => {
    setIsCheckingAppUpdate(true);
    setAppUpdateStatusMsg(null);
    try {
      if (typeof navigator === 'undefined' || !('serviceWorker' in navigator)) {
        setAppUpdateStatusMsg('المتصفح الحالي لا يدعم خدمة العمل دون إنترنت.');
        return;
      }
      const reg =
        swRegistrationRef.current ?? (await navigator.serviceWorker.getRegistration()) ?? null;
      if (!reg) {
        setAppUpdateStatusMsg('يتم تهيئة ملف الخدمة (Service Worker) حالياً.');
        return;
      }
      swRegistrationRef.current = reg;
      await reg.update();
      if (reg.waiting || reg.installing) {
        setAppUpdateStatusMsg('تم العثور على إصدار جديد جاهز للتثبيت.');
      } else {
        setSwOfflineReady(Boolean(reg.active));
        setAppUpdateStatusMsg('التطبيق محدث على أحدث إصدار.');
      }
    } catch {
      setAppUpdateStatusMsg('تعذر التحقق من التحديثات حالياً. تحقق من الاتصال.');
    } finally {
      setIsCheckingAppUpdate(false);
    }
  }, []);

  const handleClearAllData = async () => {
    await clearAllAppData();
    setSettings(DEFAULT_SETTINGS);
    setHistoryCount(0);
    setTargets([]);
    setNotifications([]);
    setHistoryRefreshKey((k) => k + 1);
    if (verifiedOnline) {
      await fetchLiveRates(true, false);
    } else {
      setSnapshot(null);
    }
  };

  const handleNavigate = (tab: TabId, subTab?: SettingsSubTab) => {
    setActiveTab(tab);
    if (tab === 'settings' && subTab) {
      setSettingsSubTab(subTab);
    }
    window.scrollTo({top: 0, behavior: 'smooth'});
  };

  const handleOpenInfoPage = (page: InfoPageId) => {
    setInfoPage(page);
    setActiveTab('info');
    window.scrollTo({top: 0, behavior: 'smooth'});
  };

  const unreadAlertsCount = notifications.filter((n) => !n.read).length;

  return (
    <div className="flex min-h-screen flex-col bg-[#F7F8F6] text-[#0E1714] transition-colors dark:bg-[#090D0B] dark:text-[#F4F5F3]">
      <TopBar
        activeTab={activeTab === 'info' ? 'settings' : activeTab}
        onSelectTab={(t) => handleNavigate(t)}
        onRefresh={() => fetchLiveRates(true, true)}
        isRefreshing={isRefreshing}
        isOnline={verifiedOnline}
      />

      {/* PWA New Version Available Update Prompt (Preserves all IndexedDB & localStorage data) */}
      {needRefresh && (
        <div
          role="status"
          className="border-b border-[#C59B27]/35 bg-[#093326] px-4 py-2.5 text-white"
        >
          <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3">
            <p className="text-xs font-semibold text-emerald-50 sm:text-sm">
              يتوفر تحديث جديد للتطبيق مع الحفاظ الكامل على سجل الأسعار وبياناتك المحفوظة.
            </p>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => updateServiceWorker(true)}
                className="inline-flex min-h-[36px] items-center gap-1.5 rounded-xl bg-[#C59B27] px-3.5 text-xs font-bold text-[#0B0F0E] hover:bg-[#D4AF37]"
              >
                <RefreshCw className="h-3.5 w-3.5" />
                <span>تحديث الآن</span>
              </button>
              <button
                type="button"
                onClick={() => setNeedRefresh(false)}
                className="min-h-[36px] rounded-xl px-2.5 text-xs text-emerald-100 hover:bg-white/10"
              >
                لاحقاً
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Non-intrusive Smart Notification Toast */}
      {activeToast && (
        <div
          role="status"
          className="fixed left-4 right-4 top-16 z-50 mx-auto max-w-md rounded-2xl border border-[#C59B27]/40 bg-[#093326] p-3.5 text-white shadow-xl sm:left-6 sm:right-auto sm:top-20"
        >
          <div className="flex items-start justify-between gap-3">
            <button
              type="button"
              onClick={() => {
                setActiveToast(null);
                handleNavigate('settings', 'alerts');
              }}
              className="flex items-start gap-2.5 text-right"
            >
              <Bell className="mt-0.5 h-4 w-4 shrink-0 text-[#E5C158]" />
              <div>
                <p className="text-xs font-bold text-[#F5DF96]">{activeToast.title}</p>
                <p className="mt-0.5 text-xs leading-relaxed text-emerald-50">
                  {activeToast.message}
                </p>
              </div>
            </button>
            <button
              type="button"
              onClick={() => setActiveToast(null)}
              aria-label="إغلاق التنبيه"
              className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-emerald-100 hover:bg-white/10"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>
      )}

      <main className="mx-auto w-full max-w-7xl flex-1 px-4 pt-5 sm:px-6 md:pt-7">
        {activeTab === 'dashboard' && (
          <DashboardView
            snapshot={snapshot}
            isLoading={isLoading}
            isRefreshing={isRefreshing}
            isOnline={verifiedOnline}
            isCachedData={isCachedData || !verifiedOnline}
            errorMessage={errorMessage}
            settings={settings}
            historyCount={historyCount}
            unreadAlertsCount={unreadAlertsCount}
            onRefresh={() => fetchLiveRates(true, true)}
            onNavigate={handleNavigate}
          />
        )}

        {activeTab === 'gold' && (
          <GoldView
            snapshot={snapshot}
            isLoading={isLoading}
            isRefreshing={isRefreshing}
            isOnline={verifiedOnline}
            isCachedData={isCachedData || !verifiedOnline}
            settings={settings}
            onRefresh={() => fetchLiveRates(true, true)}
          />
        )}

        {activeTab === 'currencies' && (
          <CurrenciesView
            snapshot={snapshot}
            isLoading={isLoading}
            isRefreshing={isRefreshing}
            isOnline={verifiedOnline}
            isCachedData={isCachedData || !verifiedOnline}
            onRefresh={() => fetchLiveRates(true, true)}
          />
        )}

        {activeTab === 'history' && (
          <HistoryView
            totalHistoryCount={historyCount}
            refreshTrigger={historyRefreshKey}
            onRefresh={() => fetchLiveRates(true, true)}
          />
        )}

        {activeTab === 'settings' && (
          <SettingsView
            settings={settings}
            snapshot={snapshot}
            historyCount={historyCount}
            subTab={settingsSubTab}
            onChangeSubTab={setSettingsSubTab}
            targets={targets}
            notifications={notifications}
            unreadCount={unreadAlertsCount}
            onUpdateSettings={handleUpdateSettings}
            onUpdateNotificationSettings={handleUpdateNotificationSettings}
            onAddTarget={handleAddTarget}
            onToggleTargetActive={handleToggleTargetActive}
            onDeleteTarget={handleDeleteTarget}
            onMarkAllRead={handleMarkAllRead}
            onClearNotifications={handleClearNotifications}
            onClearHistory={handleClearHistory}
            onClearAllData={handleClearAllData}
            onNavigateTab={(t) => handleNavigate(t)}
            onOpenInfoPage={handleOpenInfoPage}
            isOfflineReady={swOfflineReady || offlineReady}
            hasAppUpdate={needRefresh}
            isCheckingUpdate={isCheckingAppUpdate}
            updateStatusMessage={appUpdateStatusMsg}
            onCheckAppUpdate={handleCheckAppUpdate}
            onApplyAppUpdate={() => updateServiceWorker(true)}
          />
        )}

        {activeTab === 'info' && (
          <InfoPagesView
            activePage={infoPage}
            onSelectPage={setInfoPage}
            onBack={() => handleNavigate('dashboard')}
          />
        )}
      </main>

      {/* Clean Footer with Info Page Links */}
      <footer className="mx-auto w-full max-w-7xl px-4 pt-8 pb-24 text-center md:pb-8">
        <div className="flex flex-wrap items-center justify-center gap-x-4 gap-y-2 border-t border-neutral-200/80 pt-5 text-xs font-medium text-neutral-500 dark:border-neutral-800/80 dark:text-neutral-400">
          <button
            type="button"
            onClick={() => handleOpenInfoPage('about')}
            className="hover:text-[#093326] hover:underline dark:hover:text-[#E5C158]"
          >
            من نحن
          </button>
          <span aria-hidden="true">·</span>
          <button
            type="button"
            onClick={() => handleOpenInfoPage('privacy')}
            className="hover:text-[#093326] hover:underline dark:hover:text-[#E5C158]"
          >
            سياسة الخصوصية
          </button>
          <span aria-hidden="true">·</span>
          <button
            type="button"
            onClick={() => handleOpenInfoPage('contact')}
            className="hover:text-[#093326] hover:underline dark:hover:text-[#E5C158]"
          >
            اتصل بنا
          </button>
          <span aria-hidden="true">·</span>
          <span className="font-mono-num">v{APP_VERSION}</span>
        </div>
      </footer>

      <MobileInstallPrompt />

      <BottomNav
        activeTab={activeTab === 'info' ? 'settings' : activeTab}
        onSelectTab={(t) => handleNavigate(t)}
      />
    </div>
  );
}
