import {CUSTOM_BACKEND_API_URL} from '../config/api.ts';
import type {MarketSnapshot} from '../types/market.ts';
import {
  assembleMarketSnapshot,
  getDateDaysAgoUtc,
  isPositiveNumber,
} from '../utils/marketBuilder.ts';
import {isValidSnapshot} from './indexedDb.ts';

async function fetchJson<T>(url: string, timeoutMs = 7000): Promise<T> {
  const controller = new AbortController();
  const t = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, {signal: controller.signal, cache: 'no-store'});
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return (await res.json()) as T;
  } finally {
    clearTimeout(t);
  }
}

async function probeUrlOk(url: string, timeoutMs = 3500): Promise<boolean> {
  const controller = new AbortController();
  const t = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, {cache: 'no-store', signal: controller.signal});
    return res.ok;
  } catch {
    return false;
  } finally {
    clearTimeout(t);
  }
}

async function fetchDirectHistoricalRates(): Promise<{
  prevOunceSar: number | null;
  prevSarRates: Record<string, number>;
  prevRefDate: string;
  histSource: string;
}> {
  for (const daysAgo of [1, 2, 3]) {
    const dateStr = getDateDaysAgoUtc(daysAgo);
    try {
      const [histSar, histXau] = await Promise.all([
        fetchJson<{date?: string; sar?: Record<string, number>}>(
          `https://cdn.jsdelivr.net/npm/@fawazahmed0/currency-api@${dateStr}/v1/currencies/sar.json`,
          6000,
        ),
        fetchJson<{date?: string; xau?: Record<string, number>}>(
          `https://cdn.jsdelivr.net/npm/@fawazahmed0/currency-api@${dateStr}/v1/currencies/xau.json`,
          6000,
        ),
      ]);
      if (histSar?.sar && histXau?.xau?.sar && isPositiveNumber(histXau.xau.sar)) {
        return {
          prevOunceSar: histXau.xau.sar,
          prevSarRates: histSar.sar,
          prevRefDate: histSar.date || dateStr,
          histSource: 'Currency-API (Historical Close)',
        };
      }
    } catch {
      // Try earlier date
    }
  }
  return {
    prevOunceSar: null,
    prevSarRates: {},
    prevRefDate: getDateDaysAgoUtc(1),
    histSource: 'Unavailable',
  };
}

async function fetchDirectFromPublicApis(): Promise<MarketSnapshot> {
  const [goldRes, fxRes, hist] = await Promise.all([
    fetchJson<{price?: number; updatedAt?: string}>('https://api.gold-api.com/price/XAU').then(
      (value) => ({status: 'fulfilled' as const, value}),
      () => ({status: 'rejected' as const}),
    ),
    fetchJson<{time_last_update_utc?: string; rates?: Record<string, number>}>(
      'https://open.er-api.com/v6/latest/SAR',
    ).then(
      (value) => ({status: 'fulfilled' as const, value}),
      () => ({status: 'rejected' as const}),
    ),
    fetchDirectHistoricalRates(),
  ]);

  let fxRates: Record<string, number> = {};
  let fxUpdatedAt = new Date().toISOString();
  let fxSource = 'ExchangeRate-API';
  let fxStatus: 'live' | 'fallback' = 'live';

  if (fxRes.status === 'fulfilled' && isPositiveNumber(fxRes.value?.rates?.USD)) {
    fxRates = fxRes.value.rates!;
    if (fxRes.value.time_last_update_utc) {
      const parsed = new Date(fxRes.value.time_last_update_utc);
      if (!Number.isNaN(parsed.getTime())) {
        fxUpdatedAt = parsed.toISOString();
      }
    }
  } else {
    const fallback = await fetchJson<{date?: string; sar?: Record<string, number>}>(
      'https://cdn.jsdelivr.net/npm/@fawazahmed0/currency-api@latest/v1/currencies/sar.json',
    );
    if (!fallback?.sar || !isPositiveNumber(fallback.sar.usd)) {
      throw new Error('تعذر جلب أسعار العملات.');
    }
    for (const [k, v] of Object.entries(fallback.sar)) {
      if (isPositiveNumber(v)) fxRates[k.toUpperCase()] = v;
    }
    if (fallback.date) {
      fxUpdatedAt = new Date(`${fallback.date}T00:00:00Z`).toISOString();
    }
    fxSource = 'Currency-API';
    fxStatus = 'fallback';
  }

  let xauUsd = 0;
  let goldUpdatedAt = new Date().toISOString();
  let goldSource = 'Gold-API (Spot XAU)';
  let goldStatus: 'live' | 'fallback' = 'live';

  if (goldRes.status === 'fulfilled' && isPositiveNumber(goldRes.value?.price)) {
    xauUsd = goldRes.value.price;
    if (goldRes.value.updatedAt) goldUpdatedAt = goldRes.value.updatedAt;
  } else {
    const fallbackXau = await fetchJson<{date?: string; xau?: Record<string, number>}>(
      'https://cdn.jsdelivr.net/npm/@fawazahmed0/currency-api@latest/v1/currencies/xau.json',
    );
    if (!isPositiveNumber(fallbackXau?.xau?.usd)) throw new Error('تعذر جلب سعر الذهب.');
    xauUsd = fallbackXau.xau.usd;
    if (fallbackXau.date) {
      goldUpdatedAt = new Date(`${fallbackXau.date}T00:00:00Z`).toISOString();
    }
    goldSource = 'Currency-API (XAU)';
    goldStatus = 'fallback';
  }

  return assembleMarketSnapshot({
    xauUsd,
    goldUpdatedAt,
    goldSource,
    goldStatus,
    fxRates,
    fxUpdatedAt,
    fxSource,
    fxStatus,
    prevOunceSar: hist.prevOunceSar,
    prevSarRates: hist.prevSarRates,
    prevRefDate: hist.prevRefDate,
    histSource: hist.histSource,
  });
}

export function isNativeCapacitorApp(): boolean {
  return (
    typeof window !== 'undefined' &&
    Boolean(
      (window as unknown as {Capacitor?: {isNativePlatform?: () => boolean}}).Capacitor?.isNativePlatform?.(),
    )
  );
}

export function getConfiguredBackendUrl(): string {
  const raw = CUSTOM_BACKEND_API_URL.trim().replace(/\/+$/, '');
  if (!raw) return '';
  try {
    const parsed = new URL(raw);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.origin + parsed.pathname.replace(/\/+$/, '');
    }
  } catch {
    // Ignore invalid URL
  }
  return '';
}

function resolveApiEndpoint(path: '/api/health' | '/api/rates'): string {
  const customBase = getConfiguredBackendUrl();
  return customBase ? `${customBase}${path}` : path;
}

/**
 * يتحقق من توفر الاتصال الفعلي بالإنترنت سواء عبر الخادم الخلفي `/api/health`
 * أو مباشرة عبر واجهات API العامة عند العمل بدون خادم خلفي (Capacitor APK أو استضافة ثابتة).
 */
export async function probeMarketConnectivity(): Promise<boolean> {
  if (typeof navigator !== 'undefined' && !navigator.onLine) {
    return false;
  }

  const customBase = getConfiguredBackendUrl();
  if (!isNativeCapacitorApp() || customBase.length > 0) {
    const controller = new AbortController();
    const t = setTimeout(() => controller.abort(), 4500);
    try {
      const res = await fetch(resolveApiEndpoint('/api/health'), {
        cache: 'no-store',
        signal: controller.signal,
      });
      const contentType = res.headers.get('content-type') || '';
      if (res.ok && contentType.includes('application/json')) {
        return true;
      }
    } catch {
      // Fallback to direct public API probe
    } finally {
      clearTimeout(t);
    }
  }

  if (await probeUrlOk('https://api.gold-api.com/price/XAU', 3500)) {
    return true;
  }
  return probeUrlOk('https://open.er-api.com/v6/latest/SAR', 3500);
}

/**
 * يجلب بيانات السوق تلقائياً:
 * - يستخدم `/api/rates` على نفس النطاق (AI Studio / Render / Koyeb) أو على `CUSTOM_BACKEND_API_URL` إذا تم ضبطه،
 *   حيث يحتفظ الخادم بمفتاح `EXCHANGE_RATE_API_KEY` بأمان دون كشفه في الواجهة.
 * - وإذا لم يتوفر خادم خلفي (مثل تشغيل APK مستقل دون رابط مخصص) أو تعذر الوصول إليه مؤقتاً،
 *   يرجع تلقائياً لواجهات API العامة الموثوقة المدمجة في المشروع.
 */
export async function fetchMarketRatesSmart(force = false): Promise<MarketSnapshot> {
  const customBase = getConfiguredBackendUrl();
  if (!isNativeCapacitorApp() || customBase.length > 0) {
    try {
      const endpoint = `${resolveApiEndpoint('/api/rates')}${force ? '?force=true' : ''}`;
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 9000);
      try {
        const response = await fetch(endpoint, {
          cache: 'no-store',
          signal: controller.signal,
        });
        if (response.ok) {
          const contentType = response.headers.get('content-type') || '';
          if (contentType.includes('application/json')) {
            const data = (await response.json()) as unknown;
            if (isValidSnapshot(data)) {
              return data;
            }
          }
        }
      } finally {
        clearTimeout(timeout);
      }
    } catch {
      // Fall through to direct public fetch
    }
  }

  const direct = await fetchDirectFromPublicApis();
  if (!isValidSnapshot(direct)) {
    throw new Error('تعذر التحقق من صلاحية بيانات الأسعار المستلمة.');
  }
  return direct;
}
