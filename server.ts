import 'dotenv/config';
import express from 'express';
import fs from 'fs';
import http from 'http';
import path from 'path';
import {fileURLToPath} from 'url';
import type {DataSourceStatus, MarketSnapshot} from './src/types/market.ts';
import {
  assembleMarketSnapshot,
  getDateDaysAgoUtc,
  isPositiveNumber,
} from './src/utils/marketBuilder.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;

interface CachedGoldState {
  xauUsd: number;
  updatedAt: string;
  source: string;
  status: DataSourceStatus;
}

interface CachedFxState {
  rates: Record<string, number>;
  updatedAt: string;
  source: string;
  status: DataSourceStatus;
}

let lastValidGold: CachedGoldState | null = null;
let lastValidFx: CachedFxState | null = null;
let cachedSnapshot: MarketSnapshot | null = null;
let cacheTimestampMs = 0;
let inFlightSnapshotPromise: Promise<MarketSnapshot> | null = null;
const CACHE_TTL_MS = 25_000;

function getFastForexApiKey(): string {
  return (
    process.env.FASTFOREX_API_KEY?.trim() ||
    process.env.EXCHANGE_RATE_API_KEY?.trim() ||
    ''
  );
}

function parseApiTimestamp(raw?: string): string {
  if (!raw) return new Date().toISOString();
  const normalized = raw.includes('T')
    ? raw
    : raw.replace(' ', 'T').replace(' UTC', 'Z');
  const parsed = new Date(normalized);
  return Number.isNaN(parsed.getTime()) ? new Date().toISOString() : parsed.toISOString();
}

async function fetchJsonWithTimeout<T>(
  url: string,
  timeoutMs = 7000,
  extraHeaders: Record<string, string> = {},
): Promise<T> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const response = await fetch(url, {
      signal: controller.signal,
      headers: {Accept: 'application/json', ...extraHeaders},
    });
    if (!response.ok) {
      const safeUrl = url.split('?')[0];
      throw new Error(`HTTP ${response.status} from ${safeUrl}`);
    }
    return (await response.json()) as T;
  } finally {
    clearTimeout(timer);
  }
}

interface GoldApiResponse {
  price?: number;
  updatedAt?: string;
}

interface GoldIoResponse {
  price?: number;
  timestamp?: number;
}

interface ExchangeRateApiResponse {
  time_last_update_utc?: string;
  rates?: Record<string, number>;
  conversion_rates?: Record<string, number>;
}

interface FastForexResponse {
  base?: string;
  results?: Record<string, number>;
  updated?: string;
}

interface FastForexMetalSpotResponse {
  mid?: string | number;
  bid?: string | number;
  ask?: string | number;
  metal?: string;
  currency?: string;
  unit?: string;
  updated?: string;
}

interface FawazCurrencyResponse {
  date?: string;
  sar?: Record<string, number>;
  xau?: Record<string, number>;
}

async function fetchHistoricalRates(): Promise<{
  refDate: string;
  prevSarRates: Record<string, number>;
  prevXauSar: number | null;
  source: string;
}> {
  for (const daysAgo of [1, 2, 3]) {
    const dateStr = getDateDaysAgoUtc(daysAgo);
    try {
      const [sarHist, xauHist] = await Promise.all([
        fetchJsonWithTimeout<FawazCurrencyResponse>(
          `https://cdn.jsdelivr.net/npm/@fawazahmed0/currency-api@${dateStr}/v1/currencies/sar.json`,
          6000,
        ),
        fetchJsonWithTimeout<FawazCurrencyResponse>(
          `https://cdn.jsdelivr.net/npm/@fawazahmed0/currency-api@${dateStr}/v1/currencies/xau.json`,
          6000,
        ),
      ]);
      if (sarHist?.sar && xauHist?.xau?.sar && isPositiveNumber(xauHist.xau.sar)) {
        return {
          refDate: sarHist.date || dateStr,
          prevSarRates: sarHist.sar,
          prevXauSar: xauHist.xau.sar,
          source: 'Currency-API (Historical Close)',
        };
      }
    } catch {
      // Try earlier date
    }
  }
  return {
    refDate: getDateDaysAgoUtc(1),
    prevSarRates: {},
    prevXauSar: null,
    source: 'Unavailable',
  };
}

async function fetchLiveGoldState(): Promise<CachedGoldState> {
  const customGoldKey = process.env.GOLD_API_KEY?.trim();
  if (customGoldKey) {
    try {
      const goldIo = await fetchJsonWithTimeout<GoldIoResponse>(
        'https://www.goldapi.io/api/XAU/USD',
        6000,
        {'x-access-token': customGoldKey},
      );
      if (isPositiveNumber(goldIo?.price)) {
        const state: CachedGoldState = {
          xauUsd: goldIo.price,
          updatedAt: goldIo.timestamp
            ? new Date(goldIo.timestamp * 1000).toISOString()
            : new Date().toISOString(),
          source: 'GoldAPI.io (Spot XAU)',
          status: 'live',
        };
        lastValidGold = state;
        return state;
      }
    } catch {
      // Fallback
    }
  }

  const fastForexKey = getFastForexApiKey();
  if (fastForexKey) {
    try {
      const spot = await fetchJsonWithTimeout<FastForexMetalSpotResponse>(
        'https://api.fastforex.io/metals/spot?metal=XAU&currency=USD&unit=oz_t',
        6000,
        {'X-API-Key': fastForexKey},
      );
      const rawPrice = Number(spot?.mid ?? spot?.bid ?? spot?.ask);
      if (isPositiveNumber(rawPrice)) {
        const state: CachedGoldState = {
          xauUsd: rawPrice,
          updatedAt: parseApiTimestamp(spot.updated),
          source: 'FastForex (Spot XAU)',
          status: 'live',
        };
        lastValidGold = state;
        return state;
      }
    } catch {
      // Fallback to free spot gold source if Metals endpoint isn't enabled on the key plan
    }
  }

  try {
    const goldApi = await fetchJsonWithTimeout<GoldApiResponse>(
      'https://api.gold-api.com/price/XAU',
      6500,
    );
    if (isPositiveNumber(goldApi?.price)) {
      const state: CachedGoldState = {
        xauUsd: goldApi.price,
        updatedAt: goldApi.updatedAt || new Date().toISOString(),
        source: 'Gold-API (Spot XAU)',
        status: 'live',
      };
      lastValidGold = state;
      return state;
    }
  } catch {
    // Fallback
  }

  try {
    const fallbackXau = await fetchJsonWithTimeout<FawazCurrencyResponse>(
      'https://cdn.jsdelivr.net/npm/@fawazahmed0/currency-api@latest/v1/currencies/xau.json',
      6500,
    );
    if (isPositiveNumber(fallbackXau?.xau?.usd)) {
      const state: CachedGoldState = {
        xauUsd: fallbackXau.xau.usd,
        updatedAt: fallbackXau.date
          ? new Date(`${fallbackXau.date}T00:00:00Z`).toISOString()
          : new Date().toISOString(),
        source: 'Currency-API (XAU Fallback)',
        status: 'fallback',
      };
      lastValidGold = state;
      return state;
    }
  } catch {
    // Fallback
  }

  if (lastValidGold) {
    return {...lastValidGold, status: 'cached'};
  }

  throw new Error('تعذر جلب سعر الذهب العالمي من المصادر المباشرة.');
}

async function fetchLiveFxState(): Promise<CachedFxState> {
  const fastForexKey = getFastForexApiKey();
  if (fastForexKey) {
    try {
      const fastForex = await fetchJsonWithTimeout<FastForexResponse>(
        'https://api.fastforex.io/fetch-all?from=SAR',
        6500,
        {'X-API-Key': fastForexKey},
      );
      const rates = fastForex?.results;
      if (rates && isPositiveNumber(rates.USD)) {
        const state: CachedFxState = {
          rates,
          updatedAt: parseApiTimestamp(fastForex.updated),
          source: 'FastForex (Live)',
          status: 'live',
        };
        lastValidFx = state;
        return state;
      }
    } catch {
      // Fallback
    }
  }

  try {
    const erApi = await fetchJsonWithTimeout<ExchangeRateApiResponse>(
      'https://open.er-api.com/v6/latest/SAR',
      6500,
    );
    if (erApi?.rates && isPositiveNumber(erApi.rates.USD)) {
      const state: CachedFxState = {
        rates: erApi.rates,
        updatedAt: erApi.time_last_update_utc
          ? new Date(erApi.time_last_update_utc).toISOString()
          : new Date().toISOString(),
        source: 'ExchangeRate-API',
        status: 'live',
      };
      lastValidFx = state;
      return state;
    }
  } catch {
    // Fallback
  }

  try {
    const fallbackSar = await fetchJsonWithTimeout<FawazCurrencyResponse>(
      'https://cdn.jsdelivr.net/npm/@fawazahmed0/currency-api@latest/v1/currencies/sar.json',
      6500,
    );
    if (fallbackSar?.sar && isPositiveNumber(fallbackSar.sar.usd)) {
      const normalized: Record<string, number> = {};
      for (const [k, v] of Object.entries(fallbackSar.sar)) {
        if (isPositiveNumber(v)) {
          normalized[k.toUpperCase()] = v;
        }
      }
      const state: CachedFxState = {
        rates: normalized,
        updatedAt: fallbackSar.date
          ? new Date(`${fallbackSar.date}T00:00:00Z`).toISOString()
          : new Date().toISOString(),
        source: 'Currency-API (Fallback)',
        status: 'fallback',
      };
      lastValidFx = state;
      return state;
    }
  } catch {
    // Fallback
  }

  if (lastValidFx) {
    return {...lastValidFx, status: 'cached'};
  }

  throw new Error('تعذر جلب أسعار صرف العملات من المصادر المباشرة.');
}

async function buildLiveMarketSnapshot(): Promise<MarketSnapshot> {
  const [goldState, fxState, hist] = await Promise.all([
    fetchLiveGoldState(),
    fetchLiveFxState(),
    fetchHistoricalRates(),
  ]);

  return assembleMarketSnapshot({
    xauUsd: goldState.xauUsd,
    goldUpdatedAt: goldState.updatedAt,
    goldSource: goldState.source,
    goldStatus: goldState.status,
    fxRates: fxState.rates,
    fxUpdatedAt: fxState.updatedAt,
    fxSource: fxState.source,
    fxStatus: fxState.status,
    prevOunceSar: hist.prevXauSar,
    prevSarRates: hist.prevSarRates,
    prevRefDate: hist.refDate,
    histSource: hist.source,
  });
}

const RATE_LIMIT_WINDOW_MS = 60_000;
const RATE_LIMIT_MAX_REQUESTS = 60;
const ipHits = new Map<string, {count: number; resetAt: number}>();

function isRateLimited(ip: string): boolean {
  const now = Date.now();
  if (ipHits.size > 1000) {
    for (const [key, entry] of ipHits.entries()) {
      if (now >= entry.resetAt) ipHits.delete(key);
    }
  }
  const existing = ipHits.get(ip);
  if (!existing || now >= existing.resetAt) {
    ipHits.set(ip, {count: 1, resetAt: now + RATE_LIMIT_WINDOW_MS});
    return false;
  }
  existing.count += 1;
  return existing.count > RATE_LIMIT_MAX_REQUESTS;
}

async function getOrRefreshSnapshot(force = false): Promise<{
  snapshot: MarketSnapshot;
  isStaleFallback: boolean;
}> {
  const now = Date.now();

  if (!force && cachedSnapshot && now - cacheTimestampMs < CACHE_TTL_MS) {
    return {snapshot: cachedSnapshot, isStaleFallback: false};
  }

  try {
    if (!inFlightSnapshotPromise) {
      inFlightSnapshotPromise = buildLiveMarketSnapshot().finally(() => {
        inFlightSnapshotPromise = null;
      });
    }
    const snapshot = await inFlightSnapshotPromise;
    cachedSnapshot = snapshot;
    cacheTimestampMs = Date.now();
    return {snapshot, isStaleFallback: false};
  } catch (error) {
    if (cachedSnapshot) {
      return {
        snapshot: {
          ...cachedSnapshot,
          goldStatus: 'cached' as DataSourceStatus,
          currencyStatus: 'cached' as DataSourceStatus,
        },
        isStaleFallback: true,
      };
    }
    throw error;
  }
}

async function startServer() {
  const app = express();
  app.disable('x-powered-by');
  app.set('trust proxy', 1);
  const httpServer = http.createServer(app);

  // Baseline security headers suitable for AI Studio iframe preview and production deployment
  app.use((_req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    next();
  });

  // Enable cross-origin GET requests to /api/* for Capacitor mobile apps and external frontends
  app.use('/api', (req, res, next) => {
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Access-Control-Allow-Methods', 'GET, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Accept');
    res.setHeader('Access-Control-Max-Age', '86400');
    if (req.method === 'OPTIONS') {
      res.status(204).end();
      return;
    }
    next();
  });

  app.get('/api', (_req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    res.json({
      service: 'Saudi Gold & Currency API',
      status: 'ok',
      fastForexConfigured: Boolean(getFastForexApiKey()),
      endpoints: ['/api/health', '/api/rates', '/api/gold', '/api/currencies'],
      timestamp: new Date().toISOString(),
    });
  });

  app.get('/api/health', (_req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    res.json({
      status: 'ok',
      timestamp: new Date().toISOString(),
      cacheReady: Boolean(cachedSnapshot),
      fastForexConfigured: Boolean(getFastForexApiKey()),
    });
  });

  const handleMarketRateLimit: express.RequestHandler = (req, res, next) => {
    const clientIp = req.ip || req.socket.remoteAddress || 'unknown';
    if (isRateLimited(clientIp)) {
      res.status(429).json({
        error: 'تم تجاوز الحد المسموح من الطلبات مؤقتاً. يرجى الانتظار دقيقة ثم إعادة المحاولة.',
      });
      return;
    }
    next();
  };

  app.get('/api/rates', handleMarketRateLimit, async (req, res) => {
    const force = req.query.force === 'true' || req.query.force === '1';
    try {
      const {snapshot} = await getOrRefreshSnapshot(force);
      res.setHeader('Cache-Control', 'no-store');
      res.json(snapshot);
    } catch (error) {
      const message = error instanceof Error ? error.message : 'تعذر الاتصال بمزود الأسعار المباشر.';
      res.status(503).json({error: message});
    }
  });

  app.get('/api/gold', handleMarketRateLimit, async (req, res) => {
    const force = req.query.force === 'true' || req.query.force === '1';
    try {
      const {snapshot} = await getOrRefreshSnapshot(force);
      res.setHeader('Cache-Control', 'no-store');
      res.json({
        fetchedAt: snapshot.fetchedAt,
        goldUpdatedAt: snapshot.goldUpdatedAt,
        goldStatus: snapshot.goldStatus,
        source: snapshot.sources.gold,
        usdToSar: snapshot.usdToSar,
        gold: snapshot.gold,
      });
    } catch (error) {
      const message = error instanceof Error ? error.message : 'تعذر جلب أسعار الذهب من الخادم.';
      res.status(503).json({error: message});
    }
  });

  app.get('/api/currencies', handleMarketRateLimit, async (req, res) => {
    const force = req.query.force === 'true' || req.query.force === '1';
    try {
      const {snapshot} = await getOrRefreshSnapshot(force);
      res.setHeader('Cache-Control', 'no-store');
      res.json({
        fetchedAt: snapshot.fetchedAt,
        currencyUpdatedAt: snapshot.currencyUpdatedAt,
        currencyStatus: snapshot.currencyStatus,
        source: snapshot.sources.currency,
        currencies: snapshot.currencies,
      });
    } catch (error) {
      const message = error instanceof Error ? error.message : 'تعذر جلب أسعار العملات من الخادم.';
      res.status(503).json({error: message});
    }
  });

  const distPath = path.resolve(__dirname, 'dist');
  const isProd = process.env.NODE_ENV === 'production' && fs.existsSync(distPath);

  if (!isProd) {
    const {createServer: createViteServer} = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        ws: {server: httpServer},
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    app.use(
      express.static(distPath, {
        setHeaders(res, filePath) {
          if (filePath.endsWith('sw.js') || filePath.endsWith('index.html')) {
            res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
          } else if (filePath.endsWith('manifest.json') || filePath.endsWith('.webmanifest')) {
            res.setHeader('Content-Type', 'application/manifest+json; charset=utf-8');
            res.setHeader('Cache-Control', 'no-cache');
          }
        },
      }),
    );
    app.get('*', (_req, res) => {
      res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(`Saudi Gold & Currency server running on http://0.0.0.0:${PORT}`);
  });

  const shutdown = () => {
    httpServer.close(() => {
      process.exit(0);
    });
  };
  process.on('SIGTERM', shutdown);
  process.on('SIGINT', shutdown);
}

startServer();
