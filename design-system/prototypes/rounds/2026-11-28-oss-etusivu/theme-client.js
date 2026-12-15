// ---------- Day and Night (the top bar's theme choice) ----------
// The choice is kept where the documentation's theme menu (Starlight) keeps
// it, localStorage['starlight-theme']: 'light', 'dark', or empty for Auto, so
// it carries between the front page and the documentation. Until the reader
// picks, the page follows the system as Starlight's Auto does (light only
// when the system asks for light). The site shell's head script sets
// data-theme the same way before the first paint; this keeps it current.
// Storage can be refused (a sandboxed frame, a private mode): the choice then
// lasts for the page.
(() => {
  const KEY = 'starlight-theme';
  const root = document.documentElement;
  const light = matchMedia('(prefers-color-scheme: light)');
  const stored = () => { try { const t = localStorage.getItem(KEY); return t === 'light' || t === 'dark' ? t : ''; } catch { return ''; } };
  let picked = stored();
  const buttons = [...document.querySelectorAll('[data-theme-choice]')];
  const apply = () => {
    const theme = picked || (light.matches ? 'light' : 'dark');
    root.dataset.theme = theme;
    for (const b of buttons) b.setAttribute('aria-pressed', String(b.dataset.themeChoice === theme));
  };
  for (const b of buttons)
    b.addEventListener('click', () => {
      picked = b.dataset.themeChoice;
      try { localStorage.setItem(KEY, picked); } catch { /* kept for this page only */ }
      apply();
    });
  light.addEventListener('change', () => { if (!picked) apply(); });
  // Picked in another tab, on this page or in the documentation.
  addEventListener('storage', (e) => { if (e.key === KEY || e.key === null) { picked = stored(); apply(); } });
  apply();
})();
