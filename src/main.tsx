import {SplashScreen} from '@capacitor/splash-screen';
import React from 'react';
import {createRoot} from 'react-dom/client';
import App from './App.tsx';
import './index.css';

declare global {
  interface Window {
    __hideAppSplash?: () => void;
  }
}

function dismissSplashSafely() {
  try {
    window.__hideAppSplash?.();
    const splash = document.getElementById('app-splash');
    if (splash) {
      splash.classList.add('splash-hidden');
      setTimeout(() => splash.remove(), 400);
    }
  } catch {
    // Ignore DOM cleanup errors
  }
  SplashScreen.hide().catch(() => {
    // Ignore on web browsers
  });
}

interface ErrorBoundaryState {
  hasError: boolean;
}

class AppErrorBoundary extends React.Component<
  {children: React.ReactNode},
  ErrorBoundaryState
> {
  state: ErrorBoundaryState = {hasError: false};

  static getDerivedStateFromError(): ErrorBoundaryState {
    return {hasError: true};
  }

  componentDidCatch() {
    dismissSplashSafely();
  }

  render() {
    if (this.state.hasError) {
      return (
        <div
          dir="rtl"
          className="flex min-h-screen flex-col items-center justify-center bg-[#F7F8F6] px-4 text-center text-[#0E1714] dark:bg-[#090D0B] dark:text-[#F4F5F3]"
        >
          <div className="w-full max-w-md rounded-3xl border border-neutral-200 bg-white p-6 shadow-sm dark:border-neutral-800 dark:bg-[#111816]">
            <h1 className="font-display text-lg font-bold text-[#093326] dark:text-[#E5C158]">
              أسعار الذهب والعملات السعودية
            </h1>
            <p className="mt-2 text-sm text-neutral-600 dark:text-neutral-300">
              حدث عارض مؤقت أثناء عرض الصفحة. بياناتك وأسعارك المحفوظة في الجهاز آمنة ولم تتأثر.
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="mt-5 min-h-[44px] w-full rounded-xl bg-[#093326] px-4 text-sm font-semibold text-white hover:bg-[#0D4735] dark:bg-[#C59B27] dark:text-[#0B0F0E]"
            >
              إعادة تحميل التطبيق
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

createRoot(document.getElementById('root')!).render(
  <AppErrorBoundary>
    <App />
  </AppErrorBoundary>,
);

// إخفاء شاشة البداية بسلاسة فور جاهزية الواجهة مع مهلة أمان قصيرة
requestAnimationFrame(() => {
  setTimeout(dismissSplashSafely, 250);
});
