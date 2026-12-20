(function () {
  try {
    var saved = localStorage.getItem('disorder_theme_v1');
    var theme = saved === 'neon' || saved === 'velvet' ? saved : 'classic';
    document.documentElement.setAttribute('data-theme', theme);
  } catch {
    document.documentElement.setAttribute('data-theme', 'classic');
  }
})();
