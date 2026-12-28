import type {
  CurrencyItem,
  DataSourceStatus,
  GoldItem,
  MarketSnapshot,
  TrendDirection,
} from '../types/market.ts';

export const TROY_OUNCE_IN_GRAMS = 31.1034768;

export interface CurrencyMeta {
  code: string;
  nameAr: string;
  nameEn: string;
  countryAr: string;
}

export const TARGET_CURRENCIES: CurrencyMeta[] = [
  {code: 'USD', nameAr: 'الدولار الأمريكي', nameEn: 'US Dollar', countryAr: 'الولايات المتحدة'},
  {code: 'EUR', nameAr: 'اليورو', nameEn: 'Euro', countryAr: 'منطقة اليورو'},
  {code: 'GBP', nameAr: 'الجنيه الإسترليني', nameEn: 'British Pound', countryAr: 'المملكة المتحدة'},
  {code: 'EGP', nameAr: 'الجنيه المصري', nameEn: 'Egyptian Pound', countryAr: 'مصر'},
  {code: 'SDG', nameAr: 'الجنيه السوداني', nameEn: 'Sudanese Pound', countryAr: 'السودان'},
  {code: 'AED', nameAr: 'الدرهم الإماراتي', nameEn: 'UAE Dirham', countryAr: 'الإمارات'},
  {code: 'KWD', nameAr: 'الدينار الكويتي', nameEn: 'Kuwaiti Dinar', countryAr: 'الكويت'},
  {code: 'BHD', nameAr: 'الدينار البحريني', nameEn: 'Bahraini Dinar', countryAr: 'البحرين'},
  {code: 'QAR', nameAr: 'الريال القطري', nameEn: 'Qatari Riyal', countryAr: 'قطر'},
  {code: 'OMR', nameAr: 'الريال العماني', nameEn: 'Omani Rial', countryAr: 'عُمان'},
  {code: 'JOD', nameAr: 'الدينار الأردني', nameEn: 'Jordanian Dinar', countryAr: 'الأردن'},
  {code: 'TRY', nameAr: 'الليرة التركية', nameEn: 'Turkish Lira', countryAr: 'تركيا'},
  {code: 'JPY', nameAr: 'الين الياباني', nameEn: 'Japanese Yen', countryAr: 'اليابان'},
  {code: 'CHF', nameAr: 'الفرنك السويسري', nameEn: 'Swiss Franc', countryAr: 'سويسرا'},
];

export interface GoldSpec {
  id: GoldItem['id'];
  labelAr: string;
  shortLabelAr: string;
  unitAr: string;
  purity: number;
  factor: number;
}

export const GOLD_SPECS: GoldSpec[] = [
  {id: '24k', labelAr: 'ذهب عيار 24', shortLabelAr: 'عيار 24', unitAr: 'جرام', purity: 99.9, factor: 1},
  {id: '22k', labelAr: 'ذهب عيار 22', shortLabelAr: 'عيار 22', unitAr: 'جرام', purity: 91.6, factor: 22 / 24},
  {id: '21k', labelAr: 'ذهب عيار 21', shortLabelAr: 'عيار 21', unitAr: 'جرام', purity: 87.5, factor: 21 / 24},
  {id: '18k', labelAr: 'ذهب عيار 18', shortLabelAr: 'عيار 18', unitAr: 'جرام', purity: 75.0, factor: 18 / 24},
  {id: '14k', labelAr: 'ذهب عيار 14', shortLabelAr: 'عيار 14', unitAr: 'جرام', purity: 58.3, factor: 14 / 24},
  {id: '12k', labelAr: 'ذهب عيار 12', shortLabelAr: 'عيار 12', unitAr: 'جرام', purity: 50.0, factor: 12 / 24},
  {
    id: 'ounce',
    labelAr: 'أونصة الذهب',
    shortLabelAr: 'الأونصة',
    unitAr: 'أونصة (31.1 جم)',
    purity: 99.9,
    factor: TROY_OUNCE_IN_GRAMS,
  },
  {
    id: 'kilo',
    labelAr: 'كيلو الذهب',
    shortLabelAr: 'الكيلو',
    unitAr: 'كيلوجرام',
    purity: 99.9,
    factor: 1000,
  },
];

export function isPositiveNumber(val: unknown): val is number {
  return typeof val === 'number' && Number.isFinite(val) && val > 0;
}

export function getDateDaysAgoUtc(daysAgo: number): string {
  const d = new Date(Date.now() - daysAgo * 86_400_000);
  const year = d.getUTCFullYear();
  const month = String(d.getUTCMonth() + 1).padStart(2, '0');
  const day = String(d.getUTCDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function computeDirection(diff: number, epsilon = 0.00001): TrendDirection {
  if (diff > epsilon) return 'up';
  if (diff < -epsilon) return 'down';
  return 'flat';
}

export function assembleMarketSnapshot(params: {
  xauUsd: number;
  goldUpdatedAt: string;
  goldSource: string;
  goldStatus: DataSourceStatus;
  fxRates: Record<string, number>;
  fxUpdatedAt: string;
  fxSource: string;
  fxStatus: DataSourceStatus;
  prevOunceSar: number | null;
  prevSarRates: Record<string, number>;
  prevRefDate: string;
  histSource: string;
}): MarketSnapshot {
  const {
    xauUsd,
    goldUpdatedAt,
    goldSource,
    goldStatus,
    fxRates,
    fxUpdatedAt,
    fxSource,
    fxStatus,
    prevOunceSar,
    prevSarRates,
    prevRefDate,
    histSource,
  } = params;

  const usdPerSar = fxRates.USD;
  if (!isPositiveNumber(usdPerSar)) {
    throw new Error('سعر صرف الدولار مقابل الريال غير صالح.');
  }
  const usdToSar = 1 / usdPerSar;

  const ounceSar = xauUsd * usdToSar;
  const effectivePrevOunceSar =
    prevOunceSar && isPositiveNumber(prevOunceSar) ? prevOunceSar : ounceSar;

  const gram24Sar = ounceSar / TROY_OUNCE_IN_GRAMS;
  const prevGram24Sar = effectivePrevOunceSar / TROY_OUNCE_IN_GRAMS;
  const gram24Usd = xauUsd / TROY_OUNCE_IN_GRAMS;

  const gold: GoldItem[] = GOLD_SPECS.map((spec) => {
    const currentSar = gram24Sar * spec.factor;
    const previousSar = prevGram24Sar * spec.factor;
    const changeSar = currentSar - previousSar;
    const changePercent = previousSar > 0 ? (changeSar / previousSar) * 100 : 0;
    return {
      id: spec.id,
      labelAr: spec.labelAr,
      shortLabelAr: spec.shortLabelAr,
      unitAr: spec.unitAr,
      purity: spec.purity,
      currentSar,
      previousSar,
      changeSar,
      changePercent,
      direction: computeDirection(changeSar, 0.005),
      currentUsd: gram24Usd * spec.factor,
    };
  });

  const currencies: CurrencyItem[] = TARGET_CURRENCIES.map((meta) => {
    const rawUnits = fxRates[meta.code];
    const unitsPerSar = isPositiveNumber(rawUnits) ? rawUnits : 0;
    const sarPerUnit = unitsPerSar > 0 ? 1 / unitsPerSar : 0;

    const prevUnitsPerSar = prevSarRates[meta.code.toLowerCase()];
    const prevSarPerUnit = isPositiveNumber(prevUnitsPerSar) ? 1 / prevUnitsPerSar : sarPerUnit;

    const changeSar = sarPerUnit - prevSarPerUnit;
    const changePercent = prevSarPerUnit > 0 ? (changeSar / prevSarPerUnit) * 100 : 0;

    return {
      code: meta.code,
      nameAr: meta.nameAr,
      nameEn: meta.nameEn,
      countryAr: meta.countryAr,
      sarPerUnit,
      prevSarPerUnit,
      unitsPerSar,
      changeSar,
      changePercent,
      direction: computeDirection(changeSar, 0.00001),
    };
  });

  const latestMarketTime =
    new Date(goldUpdatedAt).getTime() >= new Date(fxUpdatedAt).getTime()
      ? goldUpdatedAt
      : fxUpdatedAt;

  return {
    fetchedAt: new Date().toISOString(),
    marketUpdatedAt: latestMarketTime,
    goldUpdatedAt,
    currencyUpdatedAt: fxUpdatedAt,
    goldStatus,
    currencyStatus: fxStatus,
    previousReferenceDate: prevRefDate,
    sources: {
      gold: goldSource,
      currency: fxSource,
      historical: histSource,
    },
    usdToSar,
    gold,
    currencies,
  };
}
