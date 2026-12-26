import {createRoot} from 'react-dom/client';
import App from './App.tsx';
import './index.css';

// Ignore errors injected by third-party browser extensions (e.g., MetaMask inpage.js inside sandboxed iframes)
const isBrowserExtensionError = (source?: unknown, message?: unknown): boolean => {
  const src = String(source ?? '');
  const msg = String(message ?? '');
  return (
    src.startsWith('chrome-extension://') ||
    src.startsWith('moz-extension://') ||
    msg.includes('chrome-extension://') ||
    msg.includes('Failed to connect to MetaMask')
  );
};

window.addEventListener(
  'unhandledrejection',
  (event) => {
    const reason = event.reason as { stack?: string; message?: string } | string | undefined;
    const stack = typeof reason === 'object' && reason ? reason.stack : '';
    const msg = typeof reason === 'object' && reason ? reason.message : String(reason ?? '');
    if (isBrowserExtensionError(stack, `${msg} ${stack ?? ''}`)) {
      event.preventDefault();
      event.stopImmediatePropagation();
    }
  },
  true
);

window.addEventListener(
  'error',
  (event) => {
    if (isBrowserExtensionError(event.filename, `${event.message ?? ''} ${event.error?.stack ?? ''}`)) {
      event.preventDefault();
      event.stopImmediatePropagation();
    }
  },
  true
);

createRoot(document.getElementById('root')!).render(<App />);
