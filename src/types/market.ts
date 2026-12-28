export type TrendDirection = 'up' | 'down' | 'flat';

export type DataSourceStatus = 'live' | 'fallback' | 'cached';

export interface GoldItem {
  id: '24k' | '22k' | '21k' | '18k' | '14k' | '12k' | 'ounce' | 'kilo';
  labelAr: string;
  shortLabelAr: string;
  unitAr: string;
  purity: number;
  currentSar: number;
  previousSar: number;
  changeSar: number;
  changePercent: number;
  direction: TrendDirection;
  currentUsd: number;
}

export interface CurrencyItem {
  code: string;
  nameAr: string;
  nameEn: string;
  countryAr: string;
  sarPerUnit: number;
  prevSarPerUnit: number;
  unitsPerSar: number;
  changeSar: number;
  changePercent: number;
  direction: TrendDirection;
}

export interface MarketSnapshot {
  fetchedAt: string;
  marketUpdatedAt: string;
  goldUpdatedAt: string;
  currencyUpdatedAt: string;
  goldStatus: DataSourceStatus;
  currencyStatus: DataSourceStatus;
  previousReferenceDate: string;
  sources: {
    gold: string;
    currency: string;
    historical: string;
  };
  usdToSar: number;
  gold: GoldItem[];
  currencies: CurrencyItem[];
}

export interface HistoryEntry {
  id: string;
  timestamp: string;
  timestampMs: number;
  sourceLabel: string;
  gold24Sar: number;
  gold22Sar: number;
  gold21Sar: number;
  gold18Sar: number;
  gold14Sar: number;
  gold12Sar: number;
  ounceSar: number;
  kiloSar: number;
  usdSar: number;
  eurSar: number;
  egpSar: number;
  kwdSar: number;
  currencies: Record<string, number>;
}

export type TabId = 'dashboard' | 'gold' | 'currencies' | 'history' | 'settings' | 'info';

export type SettingsSubTab = 'general' | 'alerts';

export type InfoPageId = 'about' | 'privacy' | 'contact';

export type ThemeMode = 'light' | 'dark';

export interface NotificationSettings {
  enabled: boolean;
  useBrowserNotifications: boolean;
  goldUp: boolean;
  goldDown: boolean;
  usdUp: boolean;
  usdDown: boolean;
  watchedCurrencies: string[];
  refreshSuccess: boolean;
  refreshError: boolean;
  minChangePercent: number;
}

export interface PriceTarget {
  id: string;
  assetType: 'gold' | 'currency';
  assetId: string;
  assetLabelAr: string;
  condition: 'above' | 'below';
  targetPriceSar: number;
  active: boolean;
  triggeredAt?: string;
  createdAt: string;
}

export interface SmartNotificationItem {
  id: string;
  category:
    | 'gold_up'
    | 'gold_down'
    | 'usd_up'
    | 'usd_down'
    | 'currency_change'
    | 'target_reached'
    | 'refresh_success'
    | 'refresh_error';
  title: string;
  message: string;
  timestamp: string;
  read: boolean;
  severity: 'up' | 'down' | 'info' | 'warning';
}

export interface AppSettings {
  theme: ThemeMode;
  autoRefreshMinutes: 0 | 1 | 5 | 15;
  defaultKarat: '24k' | '22k' | '21k' | '18k' | '14k' | '12k';
  showHijriDate: boolean;
  notifications: NotificationSettings;
}
