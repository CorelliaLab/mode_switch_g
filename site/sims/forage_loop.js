// Sim 2 view: live Stage 2 (World A) action-masked foraging comparing all 5 arms side-by-side
// in the exact same seeded world with recurring seasons and 15 s transient blights.
(function () {
  const root = document.getElementById('sim-forage-loop');
  if (!root || !window.ForageLoopModel) return;
  const { el, slider, check, button, legend, fit, whenVisible } = NB;

  const world = el('canvas', { class: 'sim-world', 'aria-label': 'Foraging arena with four food sites and agents' });
  const strip = el('canvas', { class: 'sim-strip', 'aria-label': 'Energy, food intake, and confusion score over time' });
  const panel = el('div', { class: 'sim-panel' });
  const readout = el('div', { class: 'sim-readout' });

  const ARMS = [
    { key: 'full_loop',    name: 'Full-loop (Steps 1–5)', color: '--c3', def: true  },
    { key: 'reset_only',   name: 'Reset-only (drop & relearn)', color: '--c2', def: true  },
    { key: 'passive_bank', name: 'Passive-bank (no probe)', color: '--c4', def: false },
    { key: 'single_fast',  name: 'Single-fast (classic)', color: '--c1', def: false },
    { key: 'oracle',       name: 'Oracle (told season)',  color: '--c5', def: false },
  ];

  root.append(
    legend([
      ['disc', '--c3', 'true food chance (bigger = richer)'],
      ['ring', '--c1', '15 s blight (ignore)'],
      ['ring', '--c2', 'Full-loop belief Q'],
      ['dot', '--c3', 'Full-loop'],
      ['dot', '--c2', 'Reset-only'],
    ], 'Key'),
    el('div', { class: 'sim-views' }, world, strip),
    readout,
    panel
  );

  let seed = 1, speed = 8, blightsOn = true, cusumH = 4.5, seasonLen = 120;
  const shown = Object.fromEntries(ARMS.map(a => [a.key, a.def]));
  let sims = {}, eats = {}, hist = [];
  const SPAN = 240;

  function rebuild() {
    sims = {}; eats = {}; hist = [];
    for (const a of ARMS) {
      sims[a.key] = ForageLoopModel.create(seed, {
        arm: a.key,
        alpha: a.key === 'single_fast' || a.key === 'oracle' ? 0.60 : 0.25,
        cusumH,
        transients: blightsOn,
        seasonLen,
        nSeasons: 100000,
      });
      eats[a.key] = [];
    }
  }

  const g1 = el('div', { class: 'ctl-group' }), g2 = el('div', { class: 'ctl-group' });
  panel.append(g1, g2);
  g1.append(el('div', { class: 'ctl-head' }, 'Agents shown'));
  ARMS.forEach(a => check(g1, { label: a.name, value: a.def, onInput: v => { shown[a.key] = v; } }));
  g2.append(el('div', { class: 'ctl-head' }, 'World & detector'));
  check(g2, { label: 'transient 15 s blights', value: blightsOn, onInput: v => { blightsOn = v; Object.values(sims).forEach(s => { s.P.transients = v; }); } });
  slider(g2, { label: 'confusion h', min: 2.0, max: 10.0, step: 0.5, value: cusumH, fmt: v => (+v).toFixed(1), onInput: v => { cusumH = v; Object.values(sims).forEach(s => { s.P.cusumH = v; }); } });
  slider(g2, { label: 'season (s)', min: 40, max: 240, step: 10, value: seasonLen, fmt: v => `${(+v).toFixed(0)}`, onInput: v => { seasonLen = v; rebuild(); } });
  slider(g2, { label: 'sim speed', min: 1, max: 40, step: 1, value: speed, fmt: v => `${(+v).toFixed(0)}×`, onInput: v => speed = v });

  const btns = el('div', { class: 'ctl-buttons' }); panel.append(btns);
  button(btns, 'Next season now', () => Object.values(sims).forEach(s => s.nextSeasonNow()));
  button(btns, 'Reset', () => rebuild());
  button(btns, 'New seed', () => { seed++; rebuild(); });

  const css = n => getComputedStyle(root).getPropertyValue(n).trim();

  function draw() {
    const dpr = devicePixelRatio;
    const c1 = world, ctx = c1.getContext('2d'), W = c1.width, H = c1.height;
    const S = Math.min(W, H) / 2.6, X = x => W / 2 + x * S, Y = y => H / 2 - y * S;
    ctx.clearRect(0, 0, W, H);
    const ref = sims.full_loop;
    const Q = ref.Q;
    ctx.font = `${11 * dpr}px system-ui, sans-serif`;

    ForageLoopModel.SITES.forEach(([x, y], i) => {
      const p = ref.pFood(i), cx = X(x), cy = Y(y), R = 28 * dpr;
      ctx.strokeStyle = css('--rule'); ctx.lineWidth = 1 * dpr;
      ctx.beginPath(); ctx.arc(cx, cy, R, 0, 7); ctx.stroke();
      // true food probability disc
      ctx.fillStyle = css('--c3'); ctx.globalAlpha = 0.22 + 0.58 * p;
      ctx.beginPath(); ctx.arc(cx, cy, R * Math.sqrt(p), 0, 7); ctx.fill();
      ctx.globalAlpha = 1;
      // blight ring
      if (ref.blight[i] > 0) {
        ctx.strokeStyle = css('--c1'); ctx.lineWidth = 2.5 * dpr;
        ctx.setLineDash([4 * dpr, 3 * dpr]);
        ctx.beginPath(); ctx.arc(cx, cy, R + 4 * dpr, 0, 7); ctx.stroke();
        ctx.setLineDash([]);
      }
      // Full-loop belief ring
      ctx.strokeStyle = css('--c2'); ctx.lineWidth = 2 * dpr;
      ctx.beginPath(); ctx.arc(cx, cy, R * Math.sqrt(Math.max(0, Math.min(1, Q[i]))), 0, 7); ctx.stroke();
      ctx.fillStyle = css('--muted');
      ctx.fillText(`p=${p.toFixed(1)}  Q=${Q[i].toFixed(2)}${ref.blight[i] > 0 ? ' BLIGHT' : ''}`, cx - 44 * dpr, cy + R + 15 * dpr);
    });

    // Draw enabled agents slightly offset if stacked
    const active = ARMS.filter(a => shown[a.key]);
    active.forEach((a, idx) => {
      const s = sims[a.key], p = s.pos;
      const ox = (idx - (active.length - 1) / 2) * 5 * dpr;
      const ax = X(p[0]) + ox, ay = Y(p[1]);
      ctx.fillStyle = css(a.color);
      ctx.beginPath(); ctx.arc(ax, ay, 6.5 * dpr, 0, 7); ctx.fill();
      if (s.mode === 'probe') {
        ctx.strokeStyle = css(a.color); ctx.lineWidth = 2 * dpr;
        ctx.beginPath(); ctx.arc(ax, ay, 11 * dpr, 0, 7); ctx.stroke();
      }
    });

    // Top status bar: season, Full-loop mode, archive count
    ctx.fillStyle = css('--ink'); ctx.font = `${12 * dpr}px system-ui, sans-serif`;
    const mStr = ref.mode === 'probe' ? 'PROBE (active sweep)' : 'EXPLOIT';
    ctx.fillText(`Season ${'ABC'[ref.season]} · Full-loop: ${mStr} · archived ${ref.archiveSize}`, 10 * dpr, 18 * dpr);

    // Right panel: 3 stacked bands (Energy h, Rolling intake/min, Confusion S/h)
    const c2 = strip, ctx2 = c2.getContext('2d'), W2 = c2.width, H2 = c2.height;
    ctx2.clearRect(0, 0, W2, H2);
    if (!hist.length) return;
    const t1 = hist[hist.length - 1].t, t0 = t1 - SPAN;
    const band = H2 / 3;
    const specs = [
      { title: 'energy h (0 to 1)', max: 1, get: (h, k) => h.h[k] },
      { title: 'food / min (last 30 s, 0 to 30)', max: 30, get: (h, k) => h.rate[k] },
      { title: `confusion S (dashed = h=${cusumH.toFixed(1)})`, max: Math.max(cusumH * 1.25, 6), get: (h, k) => h.S[k], dash: cusumH },
    ];
    ctx2.font = `${11 * dpr}px system-ui, sans-serif`;
    specs.forEach((sp, bi) => {
      const top = bi * band, y0 = top + band - 6 * dpr, hSpan = band - 22 * dpr;
      ctx2.strokeStyle = css('--rule'); ctx2.lineWidth = 1;
      ctx2.beginPath(); ctx2.moveTo(0, y0); ctx2.lineTo(W2, y0); ctx2.stroke();
      ctx2.fillStyle = css('--ink'); ctx2.fillText(sp.title, 8 * dpr, top + 14 * dpr);
      if (sp.dash) {
        const yd = y0 - (sp.dash / sp.max) * hSpan;
        ctx2.setLineDash([4 * dpr, 4 * dpr]); ctx2.strokeStyle = css('--muted');
        ctx2.beginPath(); ctx2.moveTo(0, yd); ctx2.lineTo(W2, yd); ctx2.stroke();
        ctx2.setLineDash([]);
      }
      for (const a of active) {
        ctx2.strokeStyle = css(a.color); ctx2.lineWidth = 1.6 * dpr;
        ctx2.beginPath();
        hist.forEach((pt, i) => {
          const x = ((pt.t - t0) / SPAN) * W2;
          const y = y0 - Math.min(1.05, sp.get(pt, a.key) / sp.max) * hSpan;
          i ? ctx2.lineTo(x, y) : ctx2.moveTo(x, y);
        });
        ctx2.stroke();
      }
    });
  }

  let raf = 0, running = false;
  function frame() {
    if (!running) return;
    const n = Math.max(1, Math.round(speed / ForageLoopModel.dt / 60));
    for (let i = 0; i < n; i++) {
      for (const a of ARMS) {
        if (sims[a.key].step()) eats[a.key].push(sims[a.key].t);
      }
    }
    const tNow = sims.full_loop.t;
    const hObj = {}, rObj = {}, sObj = {};
    for (const a of ARMS) {
      while (eats[a.key].length && eats[a.key][0] < tNow - 30) eats[a.key].shift();
      hObj[a.key] = sims[a.key].h;
      rObj[a.key] = eats[a.key].length * 2;
      sObj[a.key] = sims[a.key].S;
    }
    hist.push({ t: tNow, h: hObj, rate: rObj, S: sObj });
    while (hist.length && hist[0].t < tNow - SPAN) hist.shift();
    draw();
    const active = ARMS.filter(a => shown[a.key]);
    readout.textContent = `seed ${seed} · t=${tNow.toFixed(0)} s · ` + active.map(a => {
      const s = sims[a.key];
      const rate = (s.intake / Math.max(1, tNow / 60)).toFixed(1);
      return `${a.key.replace('_', '-')}: ${rate}/min`;
    }).join(' | ');
    raf = requestAnimationFrame(frame);
  }

  function resize() { fit(world); fit(strip); }
  rebuild();
  addEventListener('resize', resize); resize();
  whenVisible(root,
    () => { if (!running) { running = true; resize(); raf = requestAnimationFrame(frame); } },
    () => { running = false; cancelAnimationFrame(raf); });
})();
