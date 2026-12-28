import {Preferences} from '@capacitor/preferences';
import type {AppSettings, MarketSnapshot} from '../types/market';
import {isValidCurrencyList, isValidGoldList, isValidSnapshot} from './indexedDb';

const CAP_SNAPSHOT_KEY = 'saudi_gold_cap_snapshot_v1';
const CAP_GOLD_KEY = 'saudi_gold_cap_gold_v1';
const CAP_CURRENCY_KEY = 'saudi_gold_cap_currency_v1';
const CAP_SETTINGS_KEY = 'saudi_gold_cap_settings_v1';

/**
 * تخزين محلي أصيل متوافق مع Capacitor:
 * - على أجهزة Android يحفظ البيانات داخل Native SharedPreferences، ما يضمن بقاء آخر أسعار
 *   الذهب والعملات حتى عند إغلاق التطبيق تماماً أو مسح ذاكرة WebView المؤقتة.
 * - وعلى متصفح الويب يعمل تلقائياً كطبقة تخزين احتياطية متزامنة مع IndexedDB.
 */
export async function capSaveValidatedSnapshot(snapshot: MarketSnapshot): Promise<void> {
  if (!isValidSnapshot(snapshot)) return;

  const tasks: Promise<void>[] = [
    Preferences.set({
      key: CAP_SNAPSHOT_KEY,
      value: JSON.stringify(snapshot),
    }),
  ];

  if (isValidGoldList(snapshot.gold)) {
    tasks.push(
      Preferences.set({
        key: CAP_GOLD_KEY,
        value: JSON.stringify({
          gold: snapshot.gold,
          updatedAt: snapshot.goldUpdatedAt || snapshot.fetchedAt,
          fetchedAt: snapshot.fetchedAt,
          source: snapshot.sources.gold,
          status: snapshot.goldStatus,
        }),
      }),
    );
  }

  if (isValidCurrencyList(snapshot.currencies)) {
    tasks.push(
      Preferences.set({
        key: CAP_CURRENCY_KEY,
        value: JSON.stringify({
          currencies: snapshot.currencies,
          usdToSar: snapshot.usdToSar,
          updatedAt: snapshot.currencyUpdatedAt || snapshot.fetchedAt,
          fetchedAt: snapshot.fetchedAt,
          source: snapshot.sources.currency,
          status: snapshot.currencyStatus,
        }),
      }),
    );
  }

  await Promise.allSettled(tasks);
}

export async function capLoadSnapshot(): Promise<MarketSnapshot | null> {
  try {
    const {value} = await Preferences.get({key: CAP_SNAPSHOT_KEY});
    if (!value) return null;
    const parsed = JSON.parse(value) as unknown;
    return isValidSnapshot(parsed) ? parsed : null;
  } catch {
    return null;
  }
}

export async function capSaveSettings(settings: AppSettings): Promise<void> {
  try {
    await Preferences.set({
      key: CAP_SETTINGS_KEY,
      value: JSON.stringify(settings),
    });
  } catch {
    // Ignore storage errors
  }
}

export async function capLoadSettings(): Promise<Partial<AppSettings> | null> {
  try {
    const {value} = await Preferences.get({key: CAP_SETTINGS_KEY});
    if (!value) return null;
    const parsed = JSON.parse(value) as Partial<AppSettings>;
    return parsed && typeof parsed === 'object' ? parsed : null;
  } catch {
    return null;
  }
}

export async function capClearAll(): Promise<void> {
  await Promise.allSettled([
    Preferences.remove({key: CAP_SNAPSHOT_KEY}),
    Preferences.remove({key: CAP_GOLD_KEY}),
    Preferences.remove({key: CAP_CURRENCY_KEY}),
    Preferences.remove({key: CAP_SETTINGS_KEY}),
  ]);
}
