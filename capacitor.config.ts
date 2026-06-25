import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.rezha.mynotessimpleandfast',
  appName: 'My Notes - Simple And Fast',
  webDir: 'www',

  plugins: {
    SplashScreen: {
      launchShowDuration: 0,
      launchAutoHide: true,
      showSpinner: false,
      backgroundColor: '#ffffffff'
    }
  }
};

export default config;