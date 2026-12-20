import { createRoot } from 'react-dom/client';
import { registerSW } from 'virtual:pwa-register';
import App from './App.tsx';
import './index.css';

// Register the service worker safely so restricted iOS WebViews never fail to boot.
try {
  if (typeof window !== 'undefined' && 'serviceWorker' in navigator) {
    registerSW({
      immediate: true,
      onRegisterError() {
        // Ignore service worker registration errors in in-app browsers or private mode.
      },
    });
  }
} catch {
  // Continue rendering the app without offline caching if blocked by the browser.
}

createRoot(document.getElementById('root')!).render(<App />);
