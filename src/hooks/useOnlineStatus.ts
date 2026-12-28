import type {PluginListenerHandle} from '@capacitor/core';
import {Network} from '@capacitor/network';
import {useEffect, useState} from 'react';

export function useOnlineStatus(): boolean {
  const [isOnline, setIsOnline] = useState<boolean>(
    typeof navigator !== 'undefined' ? navigator.onLine : true,
  );

  useEffect(() => {
    let active = true;
    let networkHandle: PluginListenerHandle | null = null;

    const handleOnline = () => {
      if (active) setIsOnline(true);
    };
    const handleOffline = () => {
      if (active) setIsOnline(false);
    };

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    Network.getStatus()
      .then((status) => {
        if (active) setIsOnline(status.connected);
      })
      .catch(() => {
        // Fallback to navigator.onLine
      });

    Network.addListener('networkStatusChange', (status) => {
      if (active) setIsOnline(status.connected);
    })
      .then((handle) => {
        if (active) {
          networkHandle = handle;
        } else {
          void handle.remove();
        }
      })
      .catch(() => {
        // Ignore on unsupported environments
      });

    return () => {
      active = false;
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
      if (networkHandle) {
        void networkHandle.remove();
      }
    };
  }, []);

  return isOnline;
}
