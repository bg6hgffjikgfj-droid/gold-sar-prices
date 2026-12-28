import {useEffect, useState} from 'react';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{outcome: 'accepted' | 'dismissed'; platform: string}>;
}

interface PWAInstallSnapshot {
  deferredPrompt: BeforeInstallPromptEvent | null;
  isInstalled: boolean;
  isIOS: boolean;
  isAndroid: boolean;
  isMobile: boolean;
  isEmbedded: boolean;
  isNativeCapacitor: boolean;
}

let initialized = false;
const listeners = new Set<() => void>();

let state: PWAInstallSnapshot = {
  deferredPrompt: null,
  isInstalled: false,
  isIOS: false,
  isAndroid: false,
  isMobile: false,
  isEmbedded: false,
  isNativeCapacitor: false,
};

function notifyListeners() {
  for (const listener of listeners) {
    listener();
  }
}

function checkStandalone(): boolean {
  if (typeof window === 'undefined') return false;
  return (
    window.matchMedia('(display-mode: standalone)').matches ||
    (window.navigator as unknown as {standalone?: boolean}).standalone === true
  );
}

function initGlobalListeners() {
  if (initialized || typeof window === 'undefined') return;
  initialized = true;

  const userAgent = window.navigator.userAgent.toLowerCase();
  const isIOS = /iphone|ipad|ipod/.test(userAgent);
  const isAndroid = /android/.test(userAgent);
  const isMobileUA =
    isIOS ||
    isAndroid ||
    /webos|blackberry|iemobile|opera mini|mobile/.test(userAgent);
  const isSmallScreen = window.matchMedia('(max-width: 767px)').matches;
  const isNativeCapacitor = Boolean(
    (window as unknown as {Capacitor?: {isNativePlatform?: () => boolean}}).Capacitor?.isNativePlatform?.(),
  );

  let isEmbedded = false;
  try {
    isEmbedded = window.self !== window.top;
  } catch {
    isEmbedded = true;
  }

  state = {
    ...state,
    isInstalled: checkStandalone(),
    isIOS,
    isAndroid,
    isMobile: isMobileUA || isSmallScreen,
    isEmbedded,
    isNativeCapacitor,
  };

  const mediaQuery = window.matchMedia('(display-mode: standalone)');
  mediaQuery.addEventListener?.('change', () => {
    state = {...state, isInstalled: checkStandalone()};
    notifyListeners();
  });

  const mobileQuery = window.matchMedia('(max-width: 767px)');
  mobileQuery.addEventListener?.('change', (ev) => {
    state = {...state, isMobile: isMobileUA || ev.matches};
    notifyListeners();
  });

  window.addEventListener('beforeinstallprompt', (e: Event) => {
    e.preventDefault();
    state = {...state, deferredPrompt: e as BeforeInstallPromptEvent};
    notifyListeners();
  });

  window.addEventListener('appinstalled', () => {
    state = {...state, isInstalled: true, deferredPrompt: null};
    notifyListeners();
  });
}

export function usePWAInstall() {
  initGlobalListeners();

  const [snapshot, setSnapshot] = useState<PWAInstallSnapshot>(state);

  useEffect(() => {
    setSnapshot(state);
    const listener = () => setSnapshot({...state});
    listeners.add(listener);
    return () => {
      listeners.delete(listener);
    };
  }, []);

  const install = async () => {
    const promptEvent = state.deferredPrompt;
    if (!promptEvent) return false;
    await promptEvent.prompt();
    const {outcome} = await promptEvent.userChoice;
    if (outcome === 'accepted') {
      state = {...state, isInstalled: true, deferredPrompt: null};
      notifyListeners();
      return true;
    }
    return false;
  };

  return {
    isInstallable: !!snapshot.deferredPrompt,
    isInstalled: snapshot.isInstalled,
    isIOS: snapshot.isIOS,
    isAndroid: snapshot.isAndroid,
    isMobile: snapshot.isMobile,
    isEmbedded: snapshot.isEmbedded,
    isNativeCapacitor: snapshot.isNativeCapacitor,
    install,
  };
}
