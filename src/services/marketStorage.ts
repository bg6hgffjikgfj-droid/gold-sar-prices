import type {
  AppSettings,
  HistoryEntry,
  MarketSnapshot,
  NotificationSettings,
} from '../types/market';
import {
  capClearAll,
  capLoadSnapshot,
  capSaveSettings,
  capSaveValidatedSnapshot,
} from './capacitorStorage';
import {
  idbAppendHistoryEntry,
  idbClearAllData,
  idbClearHistory,
  idbCountHistory,
  idbGetLatestHistoryEntry,
  idbGetLatestSnapshot,
  idbQueryHistory,
  idbSaveValidatedSnapshot,
  isValidSnapshot,
} from './indexedDb';

const SNAPSHOT_KEY = 'saudi_gold_currency_snapshot_v1';
const HISTORY_KEY = 'saudi_gold_currency_history_v1';
const SETTINGS_KEY = 'saudi_gold_currency_settings_v1';
const MIGRATED_FLAG = 'saudi_gold_idb_migrated_v1';

export const DEFAULT_NOTIFICATION_SETTINGS: NotificationSettings = {
  enabled: true,
  useBrowserNotifications: false,
  goldUp: true,
  goldDown: true,
  usdUp: true,
  usdDown: true,
  watchedCurrencies: ['EUR', 'GBP', 'EGP', 'KWD'],
  refreshSuccess: false,
  refreshError: true,
  minChangePercent: 0.1,
};

export const DEFAULT_SETTINGS: AppSettings = {
  theme: 'light',
  autoRefreshMinutes: 5,
  defaultKarat: '21k',
  showHijriDate: true,
  notifications: DEFAULT_NOTIFICATION_SETTINGS,
};

export function buildHistoryEntryFromSnapshot(snapshot: MarketSnapshot): HistoryEntry {
  const findGold = (id: string) => snapshot.gold.find((g) => g.id === id)?.currentSar ?? 0;
  const findCur = (code: string) =>
    snapshot.currencies.find((c) => c.code === code)?.sarPerUnit ?? 0;

  const currenciesMap: Record<string, number> = {};
  for (const c of snapshot.currencies) {
    currenciesMap[c.code] = c.sarPerUnit;
  }

  const tsMs = new Date(snapshot.fetchedAt).getTime();

  return {
    id: `${tsMs}-${Math.random().toString(36).slice(2, 7)}`,
    timestamp: snapshot.fetchedAt,
    timestampMs: Number.isFinite(tsMs) ? tsMs : Date.now(),
    sourceLabel: `${snapshot.sources.gold} · ${snapshot.sources.currency}`,
    gold24Sar: findGold('24k'),
    gold22Sar: findGold('22k'),
    gold21Sar: findGold('21k'),
    gold18Sar: findGold('18k'),
    gold14Sar: findGold('14k'),
    gold12Sar: findGold('12k'),
    ounceSar: findGold('ounce'),
    kiloSar: findGold('kilo'),
    usdSar: findCur('USD'),
    eurSar: findCur('EUR'),
    egpSar: findCur('EGP'),
    kwdSar: findCur('KWD'),
    currencies: currenciesMap,
  };
}

export function loadSavedSnapshotSync(): MarketSnapshot | null {
  try {
    const raw = localStorage.getItem(SNAPSHOT_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as unknown;
    return isValidSnapshot(parsed) ? parsed : null;
  } catch {
    return null;
  }
}

export async function loadBestSavedSnapshot(): Promise<MarketSnapshot | null> {
  const [idbSnap, capSnap] = await Promise.all([idbGetLatestSnapshot(), capLoadSnapshot()]);
  const syncSnap = loadSavedSnapshotSync();

  const candidates = [idbSnap, capSnap, syncSnap].filter(
    (s): s is MarketSnapshot => Boolean(s),
  );
  if (candidates.length === 0) return null;

  candidates.sort(
    (a, b) => new Date(b.fetchedAt).getTime() - new Date(a.fetchedAt).getTime(),
  );
  const newest = candidates[0];

  // Re-sync missing storage layers automatically
  if (!idbSnap || new Date(newest.fetchedAt).getTime() > new Date(idbSnap.fetchedAt).getTime()) {
    await idbSaveValidatedSnapshot(newest);
  }
  if (!capSnap || new Date(newest.fetchedAt).getTime() > new Date(capSnap.fetchedAt).getTime()) {
    await capSaveValidatedSnapshot(newest);
  }

  return newest;
}

export async function migrateLegacyStorageToIndexedDb(): Promise<void> {
  try {
    if (localStorage.getItem(MIGRATED_FLAG) === '1') return;

    const legacySnap = loadSavedSnapshotSync();
    if (legacySnap) {
      await idbSaveValidatedSnapshot(legacySnap);
    }

    const rawHist = localStorage.getItem(HISTORY_KEY);
    if (rawHist) {
      const parsed = JSON.parse(rawHist) as Array<Partial<HistoryEntry>>;
      if (Array.isArray(parsed)) {
        for (const item of parsed) {
          if (item && item.id && item.timestamp && typeof item.gold24Sar === 'number') {
            const tsMs = item.timestampMs || new Date(item.timestamp).getTime() || Date.now();
            const fullEntry: HistoryEntry = {
              id: item.id,
              timestamp: item.timestamp,
              timestampMs: tsMs,
              sourceLabel: item.sourceLabel || 'سجل سابق',
              gold24Sar: item.gold24Sar,
              gold22Sar: item.gold22Sar ?? item.gold24Sar * (22 / 24),
              gold21Sar: item.gold21Sar ?? item.gold24Sar * (21 / 24),
              gold18Sar: item.gold18Sar ?? item.gold24Sar * (18 / 24),
              gold14Sar: item.gold14Sar ?? item.gold24Sar * (14 / 24),
              gold12Sar: item.gold12Sar ?? item.gold24Sar * (12 / 24),
              ounceSar: item.ounceSar ?? item.gold24Sar * 31.1034768,
              kiloSar: item.kiloSar ?? item.gold24Sar * 1000,
              usdSar: item.usdSar ?? 3.75,
              eurSar: item.eurSar ?? 0,
              egpSar: item.egpSar ?? 0,
              kwdSar: item.kwdSar ?? 0,
              currencies: item.currencies ?? {
                USD: item.usdSar ?? 3.75,
                EUR: item.eurSar ?? 0,
                EGP: item.egpSar ?? 0,
                KWD: item.kwdSar ?? 0,
              },
            };
            await idbAppendHistoryEntry(fullEntry);
          }
        }
      }
    }

    localStorage.setItem(MIGRATED_FLAG, '1');
  } catch {
    // Ignore migration errors
  }
}

export async function persistSnapshotAndHistory(snapshot: MarketSnapshot): Promise<{
  mergedSnapshot: MarketSnapshot;
  historyAdded: boolean;
  historyCount: number;
}> {
  if (!isValidSnapshot(snapshot)) {
    throw new Error('البيانات المستلمة غير مكتملة أو غير صالحة.');
  }

  const {mergedSnapshot} = await idbSaveValidatedSnapshot(snapshot);
  await capSaveValidatedSnapshot(mergedSnapshot);

  try {
    localStorage.setItem(SNAPSHOT_KEY, JSON.stringify(mergedSnapshot));
  } catch {
    // Ignore localStorage quota
  }

  const latest = await idbGetLatestHistoryEntry();
  const nextEntry = buildHistoryEntryFromSnapshot(mergedSnapshot);

  let historyAdded = false;
  if (!latest) {
    await idbAppendHistoryEntry(nextEntry);
    historyAdded = true;
  } else {
    const timeDiffMs = Math.abs(nextEntry.timestampMs - latest.timestampMs);
    const samePrices =
      Math.abs(latest.gold24Sar - nextEntry.gold24Sar) < 0.01 &&
      Math.abs(latest.eurSar - nextEntry.eurSar) < 0.0001 &&
      Math.abs(latest.egpSar - nextEntry.egpSar) < 0.0001;

    // Record whenever prices meaningfully change or at least 2 minutes elapsed on manual/auto sync
    if (!samePrices || timeDiffMs >= 120_000) {
      await idbAppendHistoryEntry(nextEntry);
      historyAdded = true;
    }
  }

  const historyCount = await idbCountHistory();
  return {mergedSnapshot, historyAdded, historyCount};
}

export async function queryHistoryByRange(options?: {
  startMs?: number;
  endMs?: number;
  limit?: number;
}): Promise<HistoryEntry[]> {
  return idbQueryHistory(options);
}

export async function getHistoryCount(): Promise<number> {
  return idbCountHistory();
}

export async function clearAllHistory(): Promise<void> {
  await idbClearHistory();
  try {
    localStorage.removeItem(HISTORY_KEY);
  } catch {
    // Ignore
  }
}

export function loadSettings(): AppSettings {
  try {
    const raw = localStorage.getItem(SETTINGS_KEY);
    if (!raw) return DEFAULT_SETTINGS;
    const parsed = JSON.parse(raw) as Partial<AppSettings>;
    const notif = parsed.notifications || ({} as Partial<NotificationSettings>);
    return {
      theme: parsed.theme === 'dark' ? 'dark' : 'light',
      autoRefreshMinutes:
        parsed.autoRefreshMinutes === 0 ||
        parsed.autoRefreshMinutes === 1 ||
        parsed.autoRefreshMinutes === 5 ||
        parsed.autoRefreshMinutes === 15
          ? parsed.autoRefreshMinutes
          : 5,
      defaultKarat: parsed.defaultKarat || '21k',
      showHijriDate: typeof parsed.showHijriDate === 'boolean' ? parsed.showHijriDate : true,
      notifications: {
        enabled: typeof notif.enabled === 'boolean' ? notif.enabled : true,
        useBrowserNotifications:
          typeof notif.useBrowserNotifications === 'boolean'
            ? notif.useBrowserNotifications
            : false,
        goldUp: typeof notif.goldUp === 'boolean' ? notif.goldUp : true,
        goldDown: typeof notif.goldDown === 'boolean' ? notif.goldDown : true,
        usdUp: typeof notif.usdUp === 'boolean' ? notif.usdUp : true,
        usdDown: typeof notif.usdDown === 'boolean' ? notif.usdDown : true,
        watchedCurrencies: Array.isArray(notif.watchedCurrencies)
          ? notif.watchedCurrencies
          : DEFAULT_NOTIFICATION_SETTINGS.watchedCurrencies,
        refreshSuccess: typeof notif.refreshSuccess === 'boolean' ? notif.refreshSuccess : false,
        refreshError: typeof notif.refreshError === 'boolean' ? notif.refreshError : true,
        minChangePercent:
          typeof notif.minChangePercent === 'number' && notif.minChangePercent >= 0
            ? notif.minChangePercent
            : 0.1,
      },
    };
  } catch {
    return DEFAULT_SETTINGS;
  }
}

export function saveSettings(settings: AppSettings): void {
  try {
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
  } catch {
    // Ignore
  }
  void capSaveSettings(settings);
}

export async function clearAllAppData(): Promise<void> {
  await Promise.allSettled([idbClearAllData(), capClearAll()]);
  try {
    localStorage.removeItem(SNAPSHOT_KEY);
    localStorage.removeItem(HISTORY_KEY);
    localStorage.removeItem(SETTINGS_KEY);
    localStorage.removeItem(MIGRATED_FLAG);
    localStorage.removeItem('saudi_gold_notif_cooldowns_v1');
    localStorage.removeItem('saudi_gold_ad_modal_last_ts');
  } catch {
    // Ignore
  }
}
