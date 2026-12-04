// Runs before the app's CSS paints, so a saved dark theme never flashes light first.
// A file rather than an inline script because the CSP in netlify.toml allows only 'self'.
// The key and values must match src/hooks/useTheme.js.
try {
  if (localStorage.getItem('stockscope-theme') === 'dark') {
    document.documentElement.dataset.theme = 'dark'
  }
} catch {
  // Storage blocked: stay on the default light theme.
}
