// nb.js: tiny helpers shared by every simulation on the page.
// Controls (sliders, selects, checkboxes, buttons) and a scrolling strip chart.
// No dependencies. Each sim calls these to build its control panel.

const NB = (() => {
  function el(tag, attrs = {}, ...kids) {
    const e = document.createElement(tag);
    for (const [k, v] of Object.entries(attrs)) {
      if (k === 'class') e.className = v;
      else if (k.startsWith('on')) e.addEventListener(k.slice(2), v);
      else e.setAttribute(k, v);
    }
    for (const kid of kids) e.append(kid);
    return e;
  }

  // slider(panel, {label, min, max, step, value, fmt, onInput}) -> {get, set}
  function slider(panel, o) {
    const fmt = o.fmt || (v => (+v).toFixed(2));
    const out = el('output', {}, fmt(o.value));
    const inp = el('input', { type: 'range', min: o.min, max: o.max, step: o.step, value: o.value });
    inp.addEventListener('input', () => { out.textContent = fmt(inp.value); o.onInput && o.onInput(+inp.value); });
    const row = el('label', { class: 'ctl' }, el('span', { class: 'ctl-name' }, o.label), inp, out);
    if (o.title) row.title = o.title;
    panel.append(row);
    return { get: () => +inp.value, set: v => { inp.value = v; out.textContent = fmt(v); } };
  }

  function select(panel, o) {
    const s = el('select');
    for (const [val, text] of o.options) s.append(el('option', { value: val }, text));
    s.value = o.value;
    s.addEventListener('change', () => o.onInput && o.onInput(s.value));
    panel.append(el('label', { class: 'ctl' }, el('span', { class: 'ctl-name' }, o.label), s));
    return { get: () => s.value };
  }

  function check(panel, o) {
    const c = el('input', { type: 'checkbox' });
    c.checked = !!o.value;
    c.addEventListener('change', () => o.onInput && o.onInput(c.checked));
    panel.append(el('label', { class: 'ctl ctl-check' }, c, el('span', {}, o.label)));
    return { get: () => c.checked };
  }

  function button(panel, label, fn) {
    const b = el('button', { type: 'button' }, label);
    b.addEventListener('click', fn);
    panel.append(b);
    return b;
  }

  // Scrolling strip chart: several series sharing a time axis, each with its own y-range.
  class StripChart {
    constructor(canvas, series, span = 20) {
      this.c = canvas; this.ctx = canvas.getContext('2d');
      this.series = series; // [{name, color, max}]
      this.span = span; this.t = []; this.ys = series.map(() => []);
    }
    push(t, values) {
      this.t.push(t); values.forEach((v, i) => this.ys[i].push(v));
      while (this.t.length && this.t[0] < t - this.span) { this.t.shift(); this.ys.forEach(y => y.shift()); }
    }
    clear() { this.t = []; this.ys = this.series.map(() => []); }
    draw() {
      const { c, ctx } = this, W = c.width, H = c.height, cs = getComputedStyle(c);
      ctx.clearRect(0, 0, W, H);
      const n = this.series.length, band = H / n;
      const t1 = this.t.length ? this.t[this.t.length - 1] : 0, t0 = t1 - this.span;
      ctx.font = `${11 * devicePixelRatio}px system-ui, sans-serif`;
      this.series.forEach((s, i) => {
        const top = i * band, y0 = top + band - 4 * devicePixelRatio;
        ctx.strokeStyle = cs.getPropertyValue('--rule'); ctx.lineWidth = 1;
        ctx.beginPath(); ctx.moveTo(0, y0 + 0.5); ctx.lineTo(W, y0 + 0.5); ctx.stroke();
        const d = devicePixelRatio;   // colour swatch, so each line's colour is named right beside it
        ctx.strokeStyle = s.color; ctx.lineWidth = 3 * d; ctx.beginPath(); ctx.moveTo(6 * d, top + 10 * d); ctx.lineTo(20 * d, top + 10 * d); ctx.stroke();
        ctx.fillStyle = cs.getPropertyValue('--ink');
        ctx.fillText(`${s.name}  (0 to ${s.max})`, 26 * d, top + 14 * d);
        ctx.strokeStyle = s.color; ctx.lineWidth = 1.5 * devicePixelRatio; ctx.beginPath();
        const ys = this.ys[i], h = band - 20 * devicePixelRatio;
        for (let k = 0; k < ys.length; k++) {
          const x = (this.t[k] - t0) / this.span * W;
          const y = y0 - Math.min(ys[k] / s.max, 1.05) * h;
          k ? ctx.lineTo(x, y) : ctx.moveTo(x, y);
        }
        ctx.stroke();
      });
    }
  }

  // Colour key for a sim: [[kind, cssVar, text], ...]. Kinds: dot, ring, line, trail, dash, arrow, disc, bar.
  function legend(items, title = 'Key') {
    const sw = (k, c) => {
      const v = `var(${c})`, a = {
        dot: `<circle cx="9" cy="6" r="4.5" fill="${v}"/>`,
        ring: `<circle cx="9" cy="6" r="4.5" fill="none" stroke="${v}" stroke-width="1.6"/>`,
        line: `<line x1="1" y1="6" x2="17" y2="6" stroke="${v}" stroke-width="3" stroke-linecap="round"/>`,
        trail: `<line x1="1" y1="6" x2="17" y2="6" stroke="${v}" stroke-width="2" opacity=".45"/>`,
        dash: `<line x1="1" y1="6" x2="17" y2="6" stroke="${v}" stroke-width="1.5" stroke-dasharray="3 3"/>`,
        arrow: `<line x1="2" y1="9" x2="14" y2="3" stroke="${v}" stroke-width="1.5"/><circle cx="14" cy="3" r="2" fill="${v}"/>`,
        disc: `<circle cx="9" cy="6" r="5.5" fill="${v}" opacity=".55"/>`,
        bar: `<rect x="1" y="2" width="16" height="8" fill="${v}"/>`,
      }[k];
      return `<svg width="18" height="12" viewBox="0 0 18 12" aria-hidden="true">${a}</svg>`;
    };
    const box = el('div', { class: 'sim-key' });
    box.innerHTML = `<b>${title}</b>` + items.map(([k, c, t]) => `<span>${sw(k, c)}${t}</span>`).join('');
    return box;
  }

  // Match a canvas's backing store to its CSS size (sharp on HiDPI).
  function fit(canvas) {
    const r = canvas.getBoundingClientRect();
    canvas.width = Math.round(r.width * devicePixelRatio);
    canvas.height = Math.round(r.height * devicePixelRatio);
  }

  // Seeded RNG (mulberry32) + Gaussian, so runs are repeatable.
  function rng(seed) {
    let a = seed >>> 0;
    const u = () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a);
      t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
    const gauss = () => Math.sqrt(-2 * Math.log(u() + 1e-12)) * Math.cos(2 * Math.PI * u());
    return { u, gauss };
  }

  // Run a sim only while it is on screen.
  function whenVisible(node, start, stop) {
    new IntersectionObserver(es => es.forEach(e => e.isIntersecting ? start() : stop()), { threshold: 0.05 }).observe(node);
  }

  return { el, slider, select, check, button, StripChart, legend, fit, rng, whenVisible };
})();
