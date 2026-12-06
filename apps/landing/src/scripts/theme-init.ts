// Runs inline in <head> before first paint so the saved theme never flashes.
// Keep this file dependency-free: it is injected as raw text, not bundled.
try {
  const saved = localStorage.getItem('excli-theme');
  if (saved === 'light' || saved === 'dark') {
    document.documentElement.dataset.theme = saved;
  }
} catch {
  // Storage can be blocked; the system preference still applies.
}
