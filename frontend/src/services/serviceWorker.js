/**
 * Registers /sw.js for offline caching + push notifications.
 * Runs after window 'load' so SW registration doesn't compete with the
 * initial page render for bandwidth.
 */
export const registerServiceWorker = () => {
  if (!('serviceWorker' in navigator)) return;
  window.addEventListener('load', () => {
    navigator.serviceWorker
      .register('/sw.js')
      .then((reg) => console.log('SW registered:', reg.scope))
      .catch((err) => console.warn('SW registration failed:', err));
  });
};
