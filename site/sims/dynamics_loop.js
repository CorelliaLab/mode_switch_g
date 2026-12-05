// Sim 3 view: live Stage 3 (World B) coupled 2D dynamics with wind, rocks, gusts, and actuator flips.
// Compares all 7 arms side-by-side in the exact same seeded world.
(function () {
  const root = document.getElementById('sim-dynamics-loop');
  if (!root || !window.DynamicsLoopModel) return;
  const { el, slider, check, button, legend, fit, whenVisible } = NB;

  const world = el('canvas', { class: 'sim-world', 'aria-label': '2D arena with circular target, wind arrows, rocks, and agents' });
  const strip = el('canvas', { class: 'sim-strip', 'aria-label': 'Rolling tracking cost and confusion score over time' });
  const panel = el('div', { class: 'sim-panel' });
  const readout = el('div', { class: 'sim-readout' });

  const ARMS = [
    { key: 'full_loop',     name: 'Full-loop (Steps 1–5)',          color: '--c3', def: true  },
    { key: 'single_fast',   name: 'Single-fast (indirect RLS)',     color: '--c1', def: true  },
    { key: 'reset_only',    name: 'Reset-only (probe & drop)',      color: '--c2', def: true  },
    { key: 'passive_bank',  name: 'Passive-bank (no probe)',        color: '--c4', def: false },
    { key: 'chaotic_probe', name: 'Chaotic-probe (exploratory)',    color: '--c5', def: false },
    { key: 'stage6_fixed',  name: 'Stage6-fixed-sign (reference)',  color: '--muted', def: false },
    { key: 'oracle',        name: 'Oracle (told regime)',           color: '--ink', def: false },
  ];
  const BAND = { wind: '--b-fast', rocks: '--b-world', flipped: '--b-gate' };

  // Frozen tuned defaults from site/data/stage3_tuning.json (seeds 101-110)
  const TUNED = { rlsLam: 0.85, resetH: 45, passiveH: 70, fullH: 18 };

  let seed = 1, speed = 2.0, gustsOn = true, cusumH = TUNED.fullH, customH = false;
  const shown = Object.fromEntries(ARMS.map(a => [a.key, a.def]));

  const colorKey = legend(ARMS.map(a => ['line', a.color, a.name]), 'Agents (both panels)');
  const syncKey = () => colorKey.querySelectorAll('span').forEach((sp, i) => { sp.style.display = shown[ARMS[i].key] ? '' : 'none'; });
  syncKey();
  const shapeKey = legend([
    ['ring', '--ink', 'target'],
    ['disc', '--muted', 'rock'],
    ['arrow', '--muted-2', 'wind'],
    ['ring', '--c3', 'dashed halo = active probe'],
  ], 'Arena');
  const bandKey = legend([
    ['bar', BAND.wind, 'wind (B=+I)'],
    ['bar', BAND.rocks, 'rocks (B=+I)'],
    ['bar', BAND.flipped, 'FLIPPED (B=−I)'],
  ], 'Regime bands');

  root.append(colorKey, shapeKey, bandKey, el('div', { class: 'sim-views' }, world, strip), readout, panel);

  let sims = {}, trails = {}, costWins = {}, hist = [], bands = [];
  const SPAN = 90;

  function armH(key) {
    if (customH) return cusumH;
    if (key === 'reset_only') return TUNED.resetH;
    if (key === 'passive_bank') return TUNED.passiveH;
    return TUNED.fullH;
  }

  function rebuild() {
    sims = {}; trails = {}; costWins = {}; hist = []; bands = [];
    for (const a of ARMS) {
      sims[a.key] = DynamicsLoopModel.create(seed, {
        arm: a.key,
        rlsLam: TUNED.rlsLam,
        cusumH: armH(a.key),
        gusts: gustsOn,
        nPeriods: 400,
      });
      trails[a.key] = [];
      costWins[a.key] = { sum: 0, buf: [], touches: 0, n: 0 };
    }
  }

  const g0 = el('div', { class: 'ctl-group', style: 'grid-column: 1 / -1' });
  const g1 = el('div', { class: 'ctl-group' });
  const g2 = el('div', { class: 'ctl-group' });
  panel.append(g0, g1, g2);
  g0.append(el('div', { class: 'ctl-head' }, 'Agents shown (all run in the same seeded world)'));
  ARMS.forEach(a => check(g0, { label: a.name, value: a.def, onInput: v => { shown[a.key] = v; syncKey(); } }));

  g1.append(el('div', { class: 'ctl-head' }, 'World & detector'));
  check(g1, { label: 'random 0.6 s gusts', value: gustsOn, onInput: v => { gustsOn = v; Object.values(sims).forEach(s => { s.P.gusts = v; }); } });
  slider(g1, { label: 'confusion h', min: 10, max: 120, step: 2, value: cusumH, fmt: v => `${(+v).toFixed(0)}`, onInput: v => { cusumH = v; customH = true; Object.values(sims).forEach(s => { s.P.cusumH = v; }); } });

  g2.append(el('div', { class: 'ctl-head' }, 'Playback'));
  slider(g2, { label: 'sim speed', min: 0.5, max: 10, step: 0.5, value: speed, fmt: v => `${(+v).toFixed(1)}×`, onInput: v => speed = v });

  const btns = el('div', { class: 'ctl-buttons' }); panel.append(btns);
  button(btns, 'Next regime now', () => {
    const k0 = sims.full_loop.kind;
    const others = DynamicsLoopModel.KINDS.filter(k => k !== k0);
    const nk = others[Math.floor(Math.random() * others.length)];
    Object.values(sims).forEach(s => { s.P.schedule = 'manual'; s.setRegime(nk); });
  });
  button(btns, 'Flip actuators now', () => {
    const nk = sims.full_loop.kind === 'flipped' ? 'wind' : 'flipped';
    Object.values(sims).forEach(s => { s.P.schedule = 'manual'; s.setRegime(nk); });
  });
  button(btns, 'Reset', () => rebuild());
  button(btns, 'New seed', () => { seed++; rebuild(); });

  const css = n => getComputedStyle(root).getPropertyValue(n).trim();
  rebuild();

  function drawWorld() {
    const ctx = world.getContext('2d'), Wd = world.width, H = world.height, d = devicePixelRatio;
    const S = Math.min(Wd, H) / 3.4;
    const X = x => Wd / 2 + x * S, Y = y => H / 2 - y * S;
    const s0 = sims.full_loop;
    ctx.clearRect(0, 0, Wd, H);

    // Soft outer wall boundary (R = 2.0)
    ctx.strokeStyle = css('--rule'); ctx.lineWidth = 1 * d; ctx.setLineDash([3 * d, 4 * d]);
    ctx.beginPath(); ctx.arc(X(0), Y(0), 2.0 * S, 0, 7); ctx.stroke();
    ctx.setLineDash([]);

    // Spatial wind arrows when wind or flipped
    if (s0.kind !== 'rocks') {
      ctx.strokeStyle = css('--muted-2'); ctx.fillStyle = css('--muted-2'); ctx.lineWidth = 1.1 * d;
      for (let i = 0; i < 9; i++) for (let j = 0; j < 9; j++) {
        const x = -1 + i * 0.25, y = -1 + j * 0.25;
        const w = s0.trueWind(x, y);
        const x2 = x + 0.055 * w[0], y2 = y + 0.055 * w[1];
        ctx.beginPath(); ctx.moveTo(X(x), Y(y)); ctx.lineTo(X(x2), Y(y2)); ctx.stroke();
        ctx.beginPath(); ctx.arc(X(x2), Y(y2), 1.4 * d, 0, 7); ctx.fill();
      }
    }

    // Target circle (R = 0.6)
    ctx.strokeStyle = css('--muted-2'); ctx.setLineDash([4 * d, 4 * d]); ctx.lineWidth = 1 * d;
    ctx.beginPath(); ctx.arc(X(0), Y(0), 0.6 * S, 0, 7); ctx.stroke();
    ctx.setLineDash([]);

    // Rocks
    if (s0.kind === 'rocks') {
      ctx.fillStyle = css('--muted');
      for (const c of s0.rocks()) {
        ctx.beginPath(); ctx.arc(X(c[0]), Y(c[1]), s0.P.rockR * S, 0, 7); ctx.fill();
      }
    }

    // Agents + trails + probe halos
    ARMS.forEach(a => {
      if (!shown[a.key]) return;
      const sim = sims[a.key], tr = trails[a.key], col = css(a.color);
      ctx.strokeStyle = col; ctx.globalAlpha = 0.45; ctx.lineWidth = 1.5 * d;
      ctx.beginPath();
      tr.forEach((q, i) => i ? ctx.lineTo(X(q[0]), Y(q[1])) : ctx.moveTo(X(q[0]), Y(q[1])));
      ctx.stroke(); ctx.globalAlpha = 1;

      const px = X(sim.p[0]), py = Y(sim.p[1]);
      if (sim.mode === 'probe') {
        ctx.strokeStyle = col; ctx.lineWidth = 2 * d; ctx.setLineDash([3 * d, 3 * d]);
        ctx.beginPath(); ctx.arc(px, py, 11 * d, 0, 7); ctx.stroke();
        ctx.setLineDash([]);
      }
      ctx.fillStyle = col;
      ctx.beginPath(); ctx.arc(px, py, 5 * d, 0, 7); ctx.fill();
    });

    // Moving target ring
    const pd = s0.target(s0.t).pd;
    ctx.strokeStyle = css('--ink'); ctx.lineWidth = 1.8 * d;
    ctx.beginPath(); ctx.arc(X(pd[0]), Y(pd[1]), 7.5 * d, 0, 7); ctx.stroke();

    // Top-left regime status label
    const bTxt = s0.kind === 'flipped' ? 'FLIPPED (B = −I)' : `${s0.kind} (B = +I)`;
    ctx.fillStyle = s0.kind === 'flipped' ? css('--c1') : css('--ink');
    ctx.font = `600 ${12.5 * d}px system-ui, sans-serif`;
    ctx.fillText(`world: ${bTxt}${s0.gustActive ? '  ·  GUST!' : ''}`, 10 * d, 19 * d);
  }

  function drawStrip() {
    const ctx = strip.getContext('2d'), Wd = strip.width, H = strip.height, d = devicePixelRatio;
    ctx.clearRect(0, 0, Wd, H);
    const t1 = sims.full_loop.t, t0 = t1 - SPAN;
    const L = 36 * d, Rw = Wd - 6 * d;
    const Xt = tt => L + (tt - t0) / SPAN * (Rw - L);

    // Top panel: rolling cost (0 to 1.6)
    const top1 = 18 * d, bot1 = Math.floor(H * 0.58), ymax1 = 1.6;
    const Yv1 = v => bot1 - Math.min(v / ymax1, 1.04) * (bot1 - top1);

    // Shaded regime bands in top panel
    bands.forEach(b => {
      const a = Math.max(b.start, t0), e = b.end ?? t1;
      if (e < t0) return;
      ctx.fillStyle = css(BAND[b.kind]);
      ctx.fillRect(Xt(a), top1, Xt(e) - Xt(a), bot1 - top1);
      if (Xt(e) - Xt(a) > 28 * d) {
        ctx.fillStyle = css('--muted'); ctx.font = `${10 * d}px system-ui, sans-serif`;
        ctx.fillText(b.kind, Xt(a) + 3 * d, top1 + 11 * d);
      }
    });

    ctx.strokeStyle = css('--rule'); ctx.lineWidth = 1; ctx.fillStyle = css('--muted');
    ctx.font = `${10.5 * d}px system-ui, sans-serif`;
    for (const v of [0, 0.4, 0.8, 1.2, 1.6]) {
      ctx.beginPath(); ctx.moveTo(L, Yv1(v)); ctx.lineTo(Rw, Yv1(v)); ctx.stroke();
      ctx.fillText(v.toFixed(1), 4 * d, Yv1(v) + 3.5 * d);
    }
    ctx.fillText('rolling cost (2 s avg, lower is better)', L, 12 * d);

    ARMS.forEach(a => {
      if (!shown[a.key]) return;
      ctx.strokeStyle = css(a.color); ctx.lineWidth = 1.8 * d;
      ctx.beginPath();
      hist.forEach((h, i) => {
        const x = Xt(h.t), y = Yv1(h.c[a.key]);
        if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
      });
      ctx.stroke();
    });

    // Bottom panel: Full-loop confusion score S_t vs threshold h
    const top2 = Math.floor(H * 0.67), bot2 = H - 14 * d;
    const ymax2 = Math.max(cusumH * 1.45, 35);
    const Yv2 = v => bot2 - Math.min(v / ymax2, 1.04) * (bot2 - top2);

    ctx.strokeStyle = css('--rule'); ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(L, bot2); ctx.lineTo(Rw, bot2); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(L, top2); ctx.lineTo(Rw, top2); ctx.stroke();

    // Dashed threshold line h
    ctx.strokeStyle = css('--c1'); ctx.lineWidth = 1.2 * d; ctx.setLineDash([4 * d, 3 * d]);
    ctx.beginPath(); ctx.moveTo(L, Yv2(cusumH)); ctx.lineTo(Rw, Yv2(cusumH)); ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = css('--muted');
    ctx.fillText(`Full-loop confusion S_t vs h=${cusumH.toFixed(0)}`, L, top2 - 4 * d);
    ctx.fillText(cusumH.toFixed(0), 4 * d, Yv2(cusumH) + 3.5 * d);

    ctx.strokeStyle = css('--c3'); ctx.lineWidth = 1.7 * d;
    ctx.beginPath();
    hist.forEach((h, i) => {
      const x = Xt(h.t), y = Yv2(h.S);
      if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
    });
    ctx.stroke();
  }

  let raf = 0, running = false;
  function frame() {
    if (!running) return;
    const nSteps = Math.max(1, Math.round(5 * speed));
    const snap = { t: 0, c: {}, S: 0 };
    for (const a of ARMS) {
      const sim = sims[a.key], cw = costWins[a.key];
      for (let i = 0; i < nSteps; i++) {
        const c = sim.step();
        cw.buf.push(c); cw.sum += c;
        if (cw.buf.length > 250) cw.sum -= cw.buf.shift();
        if (sim.touching) cw.touches++;
        cw.n++;
      }
      snap.c[a.key] = cw.sum / Math.max(1, cw.buf.length);
      trails[a.key].push([sim.p[0], sim.p[1]]);
      if (trails[a.key].length > 90) trails[a.key].shift();
    }
    const fl = sims.full_loop;
    snap.t = fl.t; snap.S = fl.cusumS;
    hist.push(snap);
    while (hist.length && hist[0].t < fl.t - SPAN) hist.shift();

    const last = bands[bands.length - 1];
    if (!last || last.kind !== fl.kind) {
      if (last) last.end = fl.t;
      bands.push({ kind: fl.kind, start: fl.t });
    }
    while (bands.length > 1 && bands[1].start < fl.t - SPAN) bands.shift();

    drawWorld(); drawStrip();
    const bDiag = `B̂≈diag(${fl.B[0].toFixed(2)},${fl.B[3].toFixed(2)})`;
    readout.textContent =
      `seed ${seed} · t=${fl.t.toFixed(0)}s · ${fl.kind} · Full-loop: ${bDiag}, archive ${fl.archiveSize}/3, alarms ${fl.alarms}, recalls ${fl.recalls} · cost: ` +
      ARMS.filter(a => shown[a.key]).map(a => `${a.key.replace('_', '-')} ${snap.c[a.key].toFixed(2)}`).join(' · ');

    raf = requestAnimationFrame(frame);
  }

  function resize() { fit(world); fit(strip); }
  addEventListener('resize', resize); resize();
  whenVisible(root,
    () => { if (!running) { running = true; resize(); raf = requestAnimationFrame(frame); } },
    () => { running = false; cancelAnimationFrame(raf); }
  );
})();
