import type {CapacitorConfig} from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.saudigoldcurrency.app',
  appName: 'أسعار الذهب والعملات السعودية',
  webDir: 'dist',
  server: {
    androidScheme: 'https',
    allowNavigation: [
      'api.gold-api.com',
      'open.er-api.com',
      'cdn.jsdelivr.net',
    ],
  },
  android: {
    allowMixedContent: false,
    captureInput: true,
    webContentsDebuggingEnabled: false,
  },
  plugins: {
    SplashScreen: {
      launchShowDuration: 1500,
      launchAutoHide: true,
      backgroundColor: '#093326',
      androidSplashResourceName: 'splash',
      androidScaleType: 'CENTER_CROP',
      showSpinner: false,
    },
  },
};

export default config;
