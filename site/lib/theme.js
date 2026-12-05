// Light/dark toggle: a pixel-art button fixed under the ☰ menu button. Defaults to the system setting; a click sets
// data-theme on <html> (style.css redefines the colour tokens for it) and remembers the choice in this browser.
// Load it in <head> so the stored choice applies before the page paints.
(function () {
  const KEY = 'op-theme', root = document.documentElement;
  const sys = () => matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
  let stored = null;
  try { stored = localStorage.getItem(KEY); } catch (e) {}
  if (stored === 'light' || stored === 'dark') root.dataset.theme = stored;
  const current = () => root.dataset.theme || sys();

  // pixel icons on a 12 x 12 grid, drawn as crisp squares
  function pixels(on) {
    let r = '';
    for (let y = 0; y < 12; y++) for (let x = 0; x < 12; x++) if (on(x + 0.5, y + 0.5)) r += `<rect x="${x}" y="${y}" width="1" height="1"/>`;
    return `<svg viewBox="0 0 12 12" width="22" height="22" shape-rendering="crispEdges" fill="currentColor" aria-hidden="true">${r}</svg>`;
  }
  const d = (x, y, cx, cy) => Math.hypot(x - cx, y - cy);
  const SUN = pixels((x, y) => {
    if (d(x, y, 6, 6) <= 2.9) return true;                                   // the disc
    const ax = Math.abs(x - 6), ay = Math.abs(y - 6);
    if ((ax < 1 && ay > 4 && ay < 6) || (ay < 1 && ax > 4 && ax < 6)) return true;   // straight rays
    return Math.abs(ax - ay) < 0.6 && ax > 3.4 && ax < 4.6;                   // diagonal rays
  });
  const MOON = pixels((x, y) => d(x, y, 6, 6) <= 4.9 && d(x, y, 8.6, 4.2) > 3.9);

  function mount() {
    const b = document.createElement('button');
    b.id = 'theme-button'; b.type = 'button';
    const paint = () => {
      const dark = current() === 'dark';
      b.innerHTML = dark ? SUN : MOON;                                         // shows the mode a click switches to
      b.setAttribute('aria-label', dark ? 'Switch to light mode' : 'Switch to dark mode');
      b.title = b.getAttribute('aria-label');
    };
    b.addEventListener('click', () => {
      const next = current() === 'dark' ? 'light' : 'dark';
      root.dataset.theme = next;
      try { localStorage.setItem(KEY, next); } catch (e) {}
      paint();
    });
    matchMedia('(prefers-color-scheme: dark)').addEventListener('change', paint);
    paint(); document.body.append(b);
  }
  if (document.body) mount(); else addEventListener('DOMContentLoaded', mount);
})();
