import type {
  CurrencyItem,
  DataSourceStatus,
  GoldItem,
  HistoryEntry,
  MarketSnapshot,
  PriceTarget,
  SmartNotificationItem,
} from '../types/market';

const DB_NAME = 'saudi_gold_currency_db';
const DB_VERSION = 1;

const STORE_KV = 'kv_store';
const STORE_HISTORY = 'price_history';
const STORE_TARGETS = 'price_targets';
const STORE_NOTIFICATIONS = 'notifications';

export interface GoldSavedRecord {
  key: 'gold_latest';
  gold: GoldItem[];
  updatedAt: string;
  fetchedAt: string;
  source: string;
  status: DataSourceStatus;
}

export interface CurrencySavedRecord {
  key: 'currency_latest';
  currencies: CurrencyItem[];
  usdToSar: number;
  updatedAt: string;
  fetchedAt: string;
  source: string;
  status: DataSourceStatus;
}

interface SnapshotKvRecord {
  key: 'snapshot_latest';
  snapshot: MarketSnapshot;
}

let dbPromise: Promise<IDBDatabase | null> | null = null;

function openDb(): Promise<IDBDatabase | null> {
  if (typeof indexedDB === 'undefined') {
    return Promise.resolve(null);
  }
  if (dbPromise) return dbPromise;

  dbPromise = new Promise((resolve) => {
    try {
      const req = indexedDB.open(DB_NAME, DB_VERSION);

      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(STORE_KV)) {
          db.createObjectStore(STORE_KV, {keyPath: 'key'});
        }
        if (!db.objectStoreNames.contains(STORE_HISTORY)) {
          const histStore = db.createObjectStore(STORE_HISTORY, {keyPath: 'id'});
          histStore.createIndex('by_timestamp', 'timestampMs', {unique: false});
        }
        if (!db.objectStoreNames.contains(STORE_TARGETS)) {
          db.createObjectStore(STORE_TARGETS, {keyPath: 'id'});
        }
        if (!db.objectStoreNames.contains(STORE_NOTIFICATIONS)) {
          const notifStore = db.createObjectStore(STORE_NOTIFICATIONS, {keyPath: 'id'});
          notifStore.createIndex('by_timestamp', 'timestamp', {unique: false});
        }
      };

      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
      req.onblocked = () => resolve(null);
    } catch {
      resolve(null);
    }
  });

  return dbPromise;
}

function txRequest<T>(req: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

function txComplete(tx: IDBTransaction): Promise<void> {
  return new Promise((resolve, reject) => {
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
    tx.onabort = () => reject(tx.error);
  });
}

export function isValidGoldList(gold: unknown): gold is GoldItem[] {
  return (
    Array.isArray(gold) &&
    gold.length >= 8 &&
    gold.every(
      (g) =>
        g &&
        typeof g.id === 'string' &&
        typeof g.currentSar === 'number' &&
        Number.isFinite(g.currentSar) &&
        g.currentSar > 0,
    )
  );
}

export function isValidCurrencyList(currencies: unknown): currencies is CurrencyItem[] {
  return (
    Array.isArray(currencies) &&
    currencies.length >= 14 &&
    currencies.every(
      (c) =>
        c &&
        typeof c.code === 'string' &&
        typeof c.sarPerUnit === 'number' &&
        Number.isFinite(c.sarPerUnit) &&
        c.sarPerUnit > 0,
    )
  );
}

export function isValidSnapshot(snapshot: unknown): snapshot is MarketSnapshot {
  if (!snapshot || typeof snapshot !== 'object') return false;
  const s = snapshot as MarketSnapshot;
  return (
    typeof s.fetchedAt === 'string' &&
    isValidGoldList(s.gold) &&
    isValidCurrencyList(s.currencies)
  );
}

export async function idbSaveValidatedSnapshot(snapshot: MarketSnapshot): Promise<{
  goldSaved: boolean;
  currencySaved: boolean;
  mergedSnapshot: MarketSnapshot;
}> {
  const db = await openDb();
  const prevGold = await idbGetGoldLatest();
  const prevCurrency = await idbGetCurrencyLatest();

  const incomingGoldValid = isValidGoldList(snapshot.gold) && snapshot.goldStatus !== 'cached';
  const incomingCurrencyValid =
    isValidCurrencyList(snapshot.currencies) && snapshot.currencyStatus !== 'cached';

  // Never overwrite valid saved data with empty/invalid data; also preserve fresher valid cache if incoming was cached
  const finalGold = isValidGoldList(snapshot.gold)
    ? incomingGoldValid || !prevGold
      ? {
          key: 'gold_latest' as const,
          gold: snapshot.gold,
          updatedAt: snapshot.goldUpdatedAt || snapshot.fetchedAt,
          fetchedAt: snapshot.fetchedAt,
          source: snapshot.sources.gold,
          status: snapshot.goldStatus,
        }
      : prevGold
    : prevGold;

  const finalCurrency = isValidCurrencyList(snapshot.currencies)
    ? incomingCurrencyValid || !prevCurrency
      ? {
          key: 'currency_latest' as const,
          currencies: snapshot.currencies,
          usdToSar: snapshot.usdToSar,
          updatedAt: snapshot.currencyUpdatedAt || snapshot.fetchedAt,
          fetchedAt: snapshot.fetchedAt,
          source: snapshot.sources.currency,
          status: snapshot.currencyStatus,
        }
      : prevCurrency
    : prevCurrency;

  const mergedSnapshot: MarketSnapshot = {
    ...snapshot,
    gold: finalGold ? finalGold.gold : snapshot.gold,
    goldUpdatedAt: finalGold ? finalGold.updatedAt : snapshot.goldUpdatedAt,
    goldStatus: finalGold ? finalGold.status : snapshot.goldStatus,
    currencies: finalCurrency ? finalCurrency.currencies : snapshot.currencies,
    usdToSar: finalCurrency ? finalCurrency.usdToSar : snapshot.usdToSar,
    currencyUpdatedAt: finalCurrency ? finalCurrency.updatedAt : snapshot.currencyUpdatedAt,
    currencyStatus: finalCurrency ? finalCurrency.status : snapshot.currencyStatus,
    sources: {
      ...snapshot.sources,
      gold: finalGold ? finalGold.source : snapshot.sources.gold,
      currency: finalCurrency ? finalCurrency.source : snapshot.sources.currency,
    },
  };

  if (db) {
    try {
      const tx = db.transaction([STORE_KV], 'readwrite');
      const store = tx.objectStore(STORE_KV);
      if (finalGold) store.put(finalGold);
      if (finalCurrency) store.put(finalCurrency);
      if (isValidSnapshot(mergedSnapshot)) {
        const snapRec: SnapshotKvRecord = {
          key: 'snapshot_latest',
          snapshot: mergedSnapshot,
        };
        store.put(snapRec);
      }
      await txComplete(tx);
    } catch {
      // Ignore write failures
    }
  }

  return {
    goldSaved: Boolean(incomingGoldValid),
    currencySaved: Boolean(incomingCurrencyValid),
    mergedSnapshot,
  };
}

export async function idbGetGoldLatest(): Promise<GoldSavedRecord | null> {
  const db = await openDb();
  if (!db) return null;
  try {
    const tx = db.transaction([STORE_KV], 'readonly');
    const rec = await txRequest<GoldSavedRecord | undefined>(
      tx.objectStore(STORE_KV).get('gold_latest'),
    );
    return rec && isValidGoldList(rec.gold) ? rec : null;
  } catch {
    return null;
  }
}

export async function idbGetCurrencyLatest(): Promise<CurrencySavedRecord | null> {
  const db = await openDb();
  if (!db) return null;
  try {
    const tx = db.transaction([STORE_KV], 'readonly');
    const rec = await txRequest<CurrencySavedRecord | undefined>(
      tx.objectStore(STORE_KV).get('currency_latest'),
    );
    return rec && isValidCurrencyList(rec.currencies) ? rec : null;
  } catch {
    return null;
  }
}

export async function idbGetLatestSnapshot(): Promise<MarketSnapshot | null> {
  const db = await openDb();
  if (!db) return null;
  try {
    const tx = db.transaction([STORE_KV], 'readonly');
    const rec = await txRequest<SnapshotKvRecord | undefined>(
      tx.objectStore(STORE_KV).get('snapshot_latest'),
    );
    if (rec?.snapshot && isValidSnapshot(rec.snapshot)) {
      return rec.snapshot;
    }
    return null;
  } catch {
    return null;
  }
}

export async function idbAppendHistoryEntry(entry: HistoryEntry): Promise<void> {
  const db = await openDb();
  if (!db) return;
  try {
    const tx = db.transaction([STORE_HISTORY], 'readwrite');
    tx.objectStore(STORE_HISTORY).put(entry);
    await txComplete(tx);
  } catch {
    // Ignore
  }
}

export async function idbGetLatestHistoryEntry(): Promise<HistoryEntry | null> {
  const db = await openDb();
  if (!db) return null;
  try {
    const tx = db.transaction([STORE_HISTORY], 'readonly');
    const index = tx.objectStore(STORE_HISTORY).index('by_timestamp');
    return await new Promise((resolve) => {
      const req = index.openCursor(null, 'prev');
      req.onsuccess = () => {
        const cursor = req.result;
        resolve(cursor ? (cursor.value as HistoryEntry) : null);
      };
      req.onerror = () => resolve(null);
    });
  } catch {
    return null;
  }
}

export async function idbQueryHistory(options?: {
  startMs?: number;
  endMs?: number;
  limit?: number;
}): Promise<HistoryEntry[]> {
  const db = await openDb();
  if (!db) return [];
  const startMs = options?.startMs ?? 0;
  const endMs = options?.endMs ?? Date.now() + 86_400_000;
  const limit = options?.limit ?? 500;

  try {
    const tx = db.transaction([STORE_HISTORY], 'readonly');
    const index = tx.objectStore(STORE_HISTORY).index('by_timestamp');
    const range = IDBKeyRange.bound(startMs, endMs);

    return await new Promise((resolve) => {
      const results: HistoryEntry[] = [];
      const req = index.openCursor(range, 'prev');
      req.onsuccess = () => {
        const cursor = req.result;
        if (!cursor || results.length >= limit) {
          resolve(results);
          return;
        }
        results.push(cursor.value as HistoryEntry);
        cursor.continue();
      };
      req.onerror = () => resolve(results);
    });
  } catch {
    return [];
  }
}

export async function idbCountHistory(): Promise<number> {
  const db = await openDb();
  if (!db) return 0;
  try {
    const tx = db.transaction([STORE_HISTORY], 'readonly');
    return await txRequest<number>(tx.objectStore(STORE_HISTORY).count());
  } catch {
    return 0;
  }
}

export async function idbClearHistory(): Promise<void> {
  const db = await openDb();
  if (!db) return;
  try {
    const tx = db.transaction([STORE_HISTORY], 'readwrite');
    tx.objectStore(STORE_HISTORY).clear();
    await txComplete(tx);
  } catch {
    // Ignore
  }
}

export async function idbGetTargets(): Promise<PriceTarget[]> {
  const db = await openDb();
  if (!db) return [];
  try {
    const tx = db.transaction([STORE_TARGETS], 'readonly');
    const items = await txRequest<PriceTarget[]>(tx.objectStore(STORE_TARGETS).getAll());
    return Array.isArray(items)
      ? items.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
      : [];
  } catch {
    return [];
  }
}

export async function idbSaveTarget(target: PriceTarget): Promise<void> {
  const db = await openDb();
  if (!db) return;
  try {
    const tx = db.transaction([STORE_TARGETS], 'readwrite');
    tx.objectStore(STORE_TARGETS).put(target);
    await txComplete(tx);
  } catch {
    // Ignore
  }
}

export async function idbDeleteTarget(id: string): Promise<void> {
  const db = await openDb();
  if (!db) return;
  try {
    const tx = db.transaction([STORE_TARGETS], 'readwrite');
    tx.objectStore(STORE_TARGETS).delete(id);
    await txComplete(tx);
  } catch {
    // Ignore
  }
}

export async function idbGetNotifications(limit = 60): Promise<SmartNotificationItem[]> {
  const db = await openDb();
  if (!db) return [];
  try {
    const tx = db.transaction([STORE_NOTIFICATIONS], 'readonly');
    const index = tx.objectStore(STORE_NOTIFICATIONS).index('by_timestamp');
    return await new Promise((resolve) => {
      const results: SmartNotificationItem[] = [];
      const req = index.openCursor(null, 'prev');
      req.onsuccess = () => {
        const cursor = req.result;
        if (!cursor || results.length >= limit) {
          resolve(results);
          return;
        }
        results.push(cursor.value as SmartNotificationItem);
        cursor.continue();
      };
      req.onerror = () => resolve(results);
    });
  } catch {
    return [];
  }
}

export async function idbAddNotifications(items: SmartNotificationItem[]): Promise<void> {
  if (items.length === 0) return;
  const db = await openDb();
  if (!db) return;
  try {
    const tx = db.transaction([STORE_NOTIFICATIONS], 'readwrite');
    const store = tx.objectStore(STORE_NOTIFICATIONS);
    for (const item of items) {
      store.put(item);
    }
    await txComplete(tx);
  } catch {
    // Ignore
  }
}

export async function idbMarkAllNotificationsRead(): Promise<void> {
  const db = await openDb();
  if (!db) return;
  try {
    const all = await idbGetNotifications(100);
    const tx = db.transaction([STORE_NOTIFICATIONS], 'readwrite');
    const store = tx.objectStore(STORE_NOTIFICATIONS);
    for (const item of all) {
      if (!item.read) {
        store.put({...item, read: true});
      }
    }
    await txComplete(tx);
  } catch {
    // Ignore
  }
}

export async function idbClearNotifications(): Promise<void> {
  const db = await openDb();
  if (!db) return;
  try {
    const tx = db.transaction([STORE_NOTIFICATIONS], 'readwrite');
    tx.objectStore(STORE_NOTIFICATIONS).clear();
    await txComplete(tx);
  } catch {
    // Ignore
  }
}

export async function idbClearAllData(): Promise<void> {
  const db = await openDb();
  if (!db) return;
  try {
    const tx = db.transaction(
      [STORE_KV, STORE_HISTORY, STORE_TARGETS, STORE_NOTIFICATIONS],
      'readwrite',
    );
    tx.objectStore(STORE_KV).clear();
    tx.objectStore(STORE_HISTORY).clear();
    tx.objectStore(STORE_TARGETS).clear();
    tx.objectStore(STORE_NOTIFICATIONS).clear();
    await txComplete(tx);
  } catch {
    // Ignore
  }
}
