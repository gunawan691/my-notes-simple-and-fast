import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.rezha.mynotessimpleandfast',
  appName: 'My Notes - Simple And Fast',
  webDir: 'www',
  // TAMBAHKAN BAGIAN INI
  plugins: {
    SplashScreen: {
      launchShowDuration: 0,         // Langsung matikan splash screen (0 milidetik)
      launchAutoHide: true,          // Otomatis sembunyikan
      backgroundColor: "#ffffffff",  // Warna putih (sesuaikan dengan tema app)
      androidScaleType: "CENTER_CROP",
      showSpinner: false,            // Hilangkan animasi loading muter
    },
  },
};

export default config;