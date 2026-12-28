import type {
  MarketSnapshot,
  NotificationSettings,
  PriceTarget,
  SmartNotificationItem,
} from '../types/market';
import {formatFxRate, formatSar} from '../utils/formatters';
import {idbAddNotifications, idbSaveTarget} from './indexedDb';

const COOLDOWN_KEY = 'saudi_gold_notif_cooldowns_v1';
const COOLDOWN_MS = 15 * 60_000; // 15 minutes per alert category to avoid annoying duplicates

function getCooldownMap(): Record<string, number> {
  try {
    const raw = localStorage.getItem(COOLDOWN_KEY);
    return raw ? (JSON.parse(raw) as Record<string, number>) : {};
  } catch {
    return {};
  }
}

function setCooldownTimestamp(key: string, ts: number): void {
  try {
    const map = getCooldownMap();
    map[key] = ts;
    localStorage.setItem(COOLDOWN_KEY, JSON.stringify(map));
  } catch {
    // Ignore
  }
}

function isCoolingDown(key: string): boolean {
  const map = getCooldownMap();
  const last = map[key] ?? 0;
  return Date.now() - last < COOLDOWN_MS;
}

export function isBrowserNotificationSupported(): boolean {
  return typeof window !== 'undefined' && typeof Notification !== 'undefined';
}

export function getBrowserNotificationPermission(): NotificationPermission | 'unsupported' {
  if (!isBrowserNotificationSupported()) return 'unsupported';
  return Notification.permission;
}

export async function requestBrowserNotificationPermission(): Promise<
  NotificationPermission | 'unsupported'
> {
  if (!isBrowserNotificationSupported()) return 'unsupported';
  try {
    return await Notification.requestPermission();
  } catch {
    return Notification.permission;
  }
}

export async function dispatchLocalNotification(title: string, body: string): Promise<void> {
  if (!isBrowserNotificationSupported() || Notification.permission !== 'granted') {
    return;
  }
  try {
    if ('serviceWorker' in navigator) {
      const reg = await navigator.serviceWorker.getRegistration();
      if (reg && typeof reg.showNotification === 'function') {
        await reg.showNotification(title, {
          body,
          icon: '/pwa-192x192.png',
          badge: '/pwa-192x192.png',
          lang: 'ar',
          dir: 'rtl',
        });
        return;
      }
    }
    new Notification(title, {
      body,
      icon: '/pwa-192x192.png',
      lang: 'ar',
      dir: 'rtl',
    });
  } catch {
    // Ignore browser notification errors silently
  }
}

function makeNotifId(prefix: string): string {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
}

export async function evaluateSmartNotifications(params: {
  previousSnapshot: MarketSnapshot | null;
  newSnapshot: MarketSnapshot;
  settings: NotificationSettings;
  targets: PriceTarget[];
  isManualRefresh: boolean;
}): Promise<{
  createdNotifications: SmartNotificationItem[];
  updatedTargets: PriceTarget[];
}> {
  const {previousSnapshot, newSnapshot, settings, targets, isManualRefresh} = params;
  if (!settings.enabled) {
    return {createdNotifications: [], updatedTargets: targets};
  }

  const nowIso = new Date().toISOString();
  const created: SmartNotificationItem[] = [];
  const minPct = settings.minChangePercent;

  // 1. Evaluate Gold 24K movement (compare vs previous snapshot or daily change)
  const newGold24 = newSnapshot.gold.find((g) => g.id === '24k');
  const prevGold24 = previousSnapshot?.gold.find((g) => g.id === '24k');

  if (newGold24) {
    const basePrice = prevGold24 ? prevGold24.currentSar : newGold24.previousSar;
    const pctDiff = basePrice > 0 ? ((newGold24.currentSar - basePrice) / basePrice) * 100 : 0;

    if (pctDiff >= minPct && settings.goldUp && !isCoolingDown('gold_up')) {
      created.push({
        id: makeNotifId('gold-up'),
        category: 'gold_up',
        title: 'ارتفاع سعر الذهب',
        message: `ارتفع سعر جرام الذهب عيار 24 إلى ${formatSar(newGold24.currentSar)} ر.س (+${pctDiff.toFixed(2)}%).`,
        timestamp: nowIso,
        read: false,
        severity: 'up',
      });
      setCooldownTimestamp('gold_up', Date.now());
    } else if (pctDiff <= -minPct && settings.goldDown && !isCoolingDown('gold_down')) {
      created.push({
        id: makeNotifId('gold-down'),
        category: 'gold_down',
        title: 'انخفاض سعر الذهب',
        message: `انخفض سعر جرام الذهب عيار 24 إلى ${formatSar(newGold24.currentSar)} ر.س (${pctDiff.toFixed(2)}%).`,
        timestamp: nowIso,
        read: false,
        severity: 'down',
      });
      setCooldownTimestamp('gold_down', Date.now());
    }
  }

  // 2. Evaluate USD movement
  const newUsd = newSnapshot.currencies.find((c) => c.code === 'USD');
  const prevUsd = previousSnapshot?.currencies.find((c) => c.code === 'USD');
  if (newUsd) {
    const baseUsd = prevUsd ? prevUsd.sarPerUnit : newUsd.prevSarPerUnit;
    const usdPct = baseUsd > 0 ? ((newUsd.sarPerUnit - baseUsd) / baseUsd) * 100 : 0;

    if (usdPct >= minPct && settings.usdUp && !isCoolingDown('usd_up')) {
      created.push({
        id: makeNotifId('usd-up'),
        category: 'usd_up',
        title: 'ارتفاع سعر الدولار الأمريكي',
        message: `سجل الدولار ${formatFxRate(newUsd.sarPerUnit)} ر.س (+${usdPct.toFixed(2)}%).`,
        timestamp: nowIso,
        read: false,
        severity: 'up',
      });
      setCooldownTimestamp('usd_up', Date.now());
    } else if (usdPct <= -minPct && settings.usdDown && !isCoolingDown('usd_down')) {
      created.push({
        id: makeNotifId('usd-down'),
        category: 'usd_down',
        title: 'انخفاض سعر الدولار الأمريكي',
        message: `سجل الدولار ${formatFxRate(newUsd.sarPerUnit)} ر.س (${usdPct.toFixed(2)}%).`,
        timestamp: nowIso,
        read: false,
        severity: 'down',
      });
      setCooldownTimestamp('usd_down', Date.now());
    }
  }

  // 3. Evaluate User-Watched Currencies
  for (const code of settings.watchedCurrencies) {
    if (code === 'USD') continue;
    const cur = newSnapshot.currencies.find((c) => c.code === code);
    if (!cur) continue;
    const prevCur = previousSnapshot?.currencies.find((c) => c.code === code);
    const baseRate = prevCur ? prevCur.sarPerUnit : cur.prevSarPerUnit;
    const pct = baseRate > 0 ? ((cur.sarPerUnit - baseRate) / baseRate) * 100 : 0;

    if (Math.abs(pct) >= minPct && !isCoolingDown(`cur_${code}`)) {
      const isUp = pct > 0;
      created.push({
        id: makeNotifId(`cur-${code}`),
        category: 'currency_change',
        title: `${isUp ? 'ارتفاع' : 'انخفاض'} ${cur.nameAr} (${cur.code})`,
        message: `وصل سعر ${cur.nameAr} إلى ${formatFxRate(cur.sarPerUnit)} ر.س (${isUp ? '+' : ''}${pct.toFixed(2)}%).`,
        timestamp: nowIso,
        read: false,
        severity: isUp ? 'up' : 'down',
      });
      setCooldownTimestamp(`cur_${code}`, Date.now());
    }
  }

  // 4. Evaluate Price Targets (fires once and marks target inactive/triggered to prevent spam)
  const updatedTargets: PriceTarget[] = [];
  for (const target of targets) {
    if (!target.active) {
      updatedTargets.push(target);
      continue;
    }

    let currentPrice = 0;
    if (target.assetType === 'gold') {
      currentPrice = newSnapshot.gold.find((g) => g.id === target.assetId)?.currentSar ?? 0;
    } else {
      currentPrice =
        newSnapshot.currencies.find((c) => c.code === target.assetId)?.sarPerUnit ?? 0;
    }

    const hit =
      currentPrice > 0 &&
      ((target.condition === 'above' && currentPrice >= target.targetPriceSar) ||
        (target.condition === 'below' && currentPrice <= target.targetPriceSar));

    if (hit) {
      const formattedCurrent =
        target.assetType === 'gold' ? formatSar(currentPrice) : formatFxRate(currentPrice);
      const formattedTarget =
        target.assetType === 'gold'
          ? formatSar(target.targetPriceSar)
          : formatFxRate(target.targetPriceSar);

      created.push({
        id: makeNotifId('target'),
        category: 'target_reached',
        title: `وصول السعر المستهدف: ${target.assetLabelAr}`,
        message: `بلغ السعر الحالي ${formattedCurrent} ر.س (المستهدف: ${
          target.condition === 'above' ? 'أعلى من أو يساوي' : 'أقل من أو يساوي'
        } ${formattedTarget} ر.س).`,
        timestamp: nowIso,
        read: false,
        severity: target.condition === 'above' ? 'up' : 'down',
      });

      const triggeredTarget: PriceTarget = {
        ...target,
        active: false,
        triggeredAt: nowIso,
      };
      await idbSaveTarget(triggeredTarget);
      updatedTargets.push(triggeredTarget);
    } else {
      updatedTargets.push(target);
    }
  }

  // 5. Optional Refresh Success Notification (only on manual refresh or non-spam cooldown)
  if (settings.refreshSuccess && isManualRefresh && !isCoolingDown('refresh_success')) {
    created.push({
      id: makeNotifId('refresh-ok'),
      category: 'refresh_success',
      title: 'تم تحديث الأسعار بنجاح',
      message: `تم جلب أحدث أسعار الذهب والعملات من ${newSnapshot.sources.gold} و${newSnapshot.sources.currency}.`,
      timestamp: nowIso,
      read: false,
      severity: 'info',
    });
    setCooldownTimestamp('refresh_success', Date.now());
  }

  if (created.length > 0) {
    await idbAddNotifications(created);
    if (settings.useBrowserNotifications) {
      const top = created[0];
      await dispatchLocalNotification(top.title, top.message);
    }
  }

  return {createdNotifications: created, updatedTargets};
}

export async function createRefreshErrorNotification(
  errorText: string,
  settings: NotificationSettings,
): Promise<SmartNotificationItem | null> {
  if (!settings.enabled || !settings.refreshError || isCoolingDown('refresh_error')) {
    return null;
  }

  const item: SmartNotificationItem = {
    id: makeNotifId('refresh-err'),
    category: 'refresh_error',
    title: 'تعذر تحديث الأسعار',
    message: `${errorText} تم الإبقاء على آخر أسعار محفوظة بأمان.`,
    timestamp: new Date().toISOString(),
    read: false,
    severity: 'warning',
  };

  setCooldownTimestamp('refresh_error', Date.now());
  await idbAddNotifications([item]);
  if (settings.useBrowserNotifications) {
    await dispatchLocalNotification(item.title, item.message);
  }
  return item;
}
