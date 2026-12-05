// Sim 1 view: live Stage 1 calibration comparing raw, EMA, standard CUSUM, and symmetric CUSUM
// on the same seeded 1D residual stream with mean + variance shifts and brief gusts.
(function () {
  const root = document.getElementById('sim-detector');
  if (!root || !window.DetectorModel) return;
  const { el, slider, check, button, legend, fit, whenVisible } = NB;

  const world = el('canvas', { class: 'sim-world', 'aria-label': 'Streaming residual signal with regime shifts, gusts, and detector alarms' });
  const strip = el('canvas', { class: 'sim-strip', 'aria-label': 'Confusion score S(t) over time for enabled detectors' });
  const panel = el('div', { class: 'sim-panel' });
  const readout = el('div', { class: 'sim-readout' });

  const DETS = [
    { key: 'sym_cusum', name: 'Symmetric CUSUM', color: '--c3', def: true,  thresh: 16.0 },
    { key: 'std_cusum', name: 'Standard CUSUM',  color: '--c2', def: true,  thresh: 24.0 },
    { key: 'ema',       name: 'EMA threshold',   color: '--c4', def: false, thresh: 2.0  },
    { key: 'raw',       name: 'Raw threshold',   color: '--c1', def: false, thresh: 4.5  },
  ];

  const keyEl = legend([
    ['line', '--ink', 'residual stream x(t)'],
    ['bar', '--c1', '5-step gust (ignore)'],
    ['line', '--c3', 'Symmetric CUSUM'],
    ['line', '--c2', 'Standard CUSUM'],
  ], 'Key');
  root.append(keyEl, el('div', { class: 'sim-views' }, world, strip), readout, panel);

  let seed = 1, speed = 25, gustsOn = true, symThresh = 16.0;
  const shown = Object.fromEntries(DETS.map(d => [d.key, d.def]));
  let sims = {}, hist = [];
  const SPAN = 260;

  function rebuild() {
    sims = {};
    for (const d of DETS) {
      const th = d.key === 'sym_cusum' ? symThresh : d.thresh;
      sims[d.key] = DetectorModel.create(seed, { detector: d.key, thresh: th, gusts: gustsOn, nSteps: 100000 });
    }
    hist = [];
  }

  const g1 = el('div', { class: 'ctl-group' }), g2 = el('div', { class: 'ctl-group' });
  panel.append(g1, g2);
  g1.append(el('div', { class: 'ctl-head' }, 'Detectors shown'));
  DETS.forEach(d => check(g1, { label: d.name, value: d.def, onInput: v => { shown[d.key] = v; } }));
  g2.append(el('div', { class: 'ctl-head' }, 'World & sensitivity'));
  check(g2, { label: 'transient 5-step gusts', value: gustsOn, onInput: v => { gustsOn = v; Object.values(sims).forEach(s => { s.P.gusts = v; }); } });
  slider(g2, { label: 'Sym-CUSUM h', min: 6, max: 32, step: 1, value: symThresh, fmt: v => (+v).toFixed(0), onInput: v => { symThresh = v; sims.sym_cusum.P.thresh = v; } });
  slider(g2, { label: 'steps / sec', min: 5, max: 120, step: 5, value: speed, fmt: v => `${(+v).toFixed(0)}`, onInput: v => speed = v });

  const btns = el('div', { class: 'ctl-buttons' }); panel.append(btns);
  button(btns, 'Shift regime now', () => Object.values(sims).forEach(s => s.forceShift()));
  button(btns, 'Reset', () => rebuild());
  button(btns, 'New seed', () => { seed++; rebuild(); });

  const css = n => getComputedStyle(root).getPropertyValue(n).trim();
  const REG_LABELS = ['A (μ=0, σ=0.3)', 'B (μ=1, σ=0.3)', 'C (μ=0.5, σ=1.0)'];

  function draw() {
    const dpr = devicePixelRatio;
    // Left canvas: signal stream, regime shading, gusts, and alarm ticks
    const c1 = world, ctx = c1.getContext('2d'), W = c1.width, H = c1.height;
    ctx.clearRect(0, 0, W, H);
    if (!hist.length) return;
    const tEnd = hist[hist.length - 1].t, tStart = tEnd - SPAN;
    const xOf = tt => ((tt - tStart) / SPAN) * W;
    const yOf = val => H * 0.56 - (val / 4.2) * (H * 0.42);

    // Subtle regime bands
    const regColors = ['--b-slow', '--b-fast', '--b-mem'];
    for (let i = 0; i < hist.length; i++) {
      const h = hist[i], x0 = xOf(h.t), x1 = xOf(h.t + 1);
      ctx.fillStyle = css(regColors[h.reg]);
      ctx.globalAlpha = 0.28;
      ctx.fillRect(x0, 24 * dpr, Math.max(1, x1 - x0 + 0.5), H - 56 * dpr);
      if (h.inGust) {
        ctx.fillStyle = css('--c1');
        ctx.globalAlpha = 0.22;
        ctx.fillRect(x0, 24 * dpr, Math.max(1.5, x1 - x0 + 0.5), H - 56 * dpr);
      }
    }
    ctx.globalAlpha = 1;

    // Zero line
    ctx.strokeStyle = css('--rule'); ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(0, yOf(0)); ctx.lineTo(W, yOf(0)); ctx.stroke();

    // Signal polyline
    ctx.strokeStyle = css('--ink'); ctx.lineWidth = 1.4 * dpr;
    ctx.beginPath();
    hist.forEach((h, i) => { const x = xOf(h.t), y = yOf(h.x); i ? ctx.lineTo(x, y) : ctx.moveTo(x, y); });
    ctx.stroke();

    // Alarm ticks along bottom strip
    let lane = 0;
    for (const det of DETS) {
      if (!shown[det.key]) continue;
      const yTick = H - (26 - lane * 6) * dpr;
      ctx.strokeStyle = css(det.color); ctx.lineWidth = 2.2 * dpr;
      for (const h of hist) {
        if (h.alarms[det.key]) {
          const x = xOf(h.t);
          ctx.beginPath(); ctx.moveTo(x, yTick - 5 * dpr); ctx.lineTo(x, yTick + 4 * dpr); ctx.stroke();
        }
      }
      lane++;
    }

    // Header label
    const last = hist[hist.length - 1];
    ctx.fillStyle = css('--ink'); ctx.font = `${11.5 * dpr}px system-ui, sans-serif`;
    ctx.fillText(`Regime ${REG_LABELS[last.reg]}${last.inGust ? ' · GUST' : ''}`, 8 * dpr, 16 * dpr);
    ctx.fillStyle = css('--muted'); ctx.font = `${10.5 * dpr}px system-ui, sans-serif`;
    ctx.fillText('alarm ticks (bottom)', 8 * dpr, H - 6 * dpr);

    // Right canvas: normalized confusion score S / threshold per enabled detector
    const c2 = strip, ctx2 = c2.getContext('2d'), W2 = c2.width, H2 = c2.height;
    ctx2.clearRect(0, 0, W2, H2);
    const active = DETS.filter(d => shown[d.key]);
    if (!active.length) return;
    const band = H2 / active.length;
    ctx2.font = `${11 * dpr}px system-ui, sans-serif`;
    active.forEach((det, idx) => {
      const top = idx * band, yBase = top + band - 8 * dpr, hSpan = band - 26 * dpr;
      const th = det.key === 'sym_cusum' ? symThresh : det.thresh;
      // baseline & threshold line (y = 1.0 of threshold)
      ctx2.strokeStyle = css('--rule'); ctx2.lineWidth = 1;
      ctx2.beginPath(); ctx2.moveTo(0, yBase); ctx2.lineTo(W2, yBase); ctx2.stroke();
      const yThr = yBase - 0.8 * hSpan;
      ctx2.setLineDash([4 * dpr, 4 * dpr]);
      ctx2.strokeStyle = css('--muted');
      ctx2.beginPath(); ctx2.moveTo(0, yThr); ctx2.lineTo(W2, yThr); ctx2.stroke();
      ctx2.setLineDash([]);
      // swatch + label
      ctx2.strokeStyle = css(det.color); ctx2.lineWidth = 3 * dpr;
      ctx2.beginPath(); ctx2.moveTo(6 * dpr, top + 11 * dpr); ctx2.lineTo(20 * dpr, top + 11 * dpr); ctx2.stroke();
      ctx2.fillStyle = css('--ink');
      ctx2.fillText(`${det.name} (thr=${th}, alarms=${sims[det.key].alarms.length})`, 26 * dpr, top + 15 * dpr);
      // score trace
      ctx2.strokeStyle = css(det.color); ctx2.lineWidth = 1.6 * dpr;
      ctx2.beginPath();
      hist.forEach((h, i) => {
        const x = xOf(h.t);
        const ratio = Math.min(1.2, h.scores[det.key] / Math.max(0.1, th));
        const y = yBase - ratio * 0.8 * hSpan;
        i ? ctx2.lineTo(x, y) : ctx2.moveTo(x, y);
      });
      ctx2.stroke();
    });
  }

  let raf = 0, running = false, acc = 0, lastTs = 0;
  function frame(ts) {
    if (!running) return;
    if (!lastTs) lastTs = ts;
    const dtSec = Math.min(0.1, (ts - lastTs) / 1000);
    lastTs = ts;
    acc += dtSec * speed;
    const n = Math.floor(acc);
    acc -= n;
    for (let i = 0; i < n; i++) {
      const scores = {}, alarms = {};
      let ref = null;
      for (const d of DETS) {
        const out = sims[d.key].step();
        scores[d.key] = out.score;
        alarms[d.key] = out.alarm;
        if (!ref) ref = out;
      }
      hist.push({ t: ref.t, x: ref.x, reg: ref.reg, inGust: ref.inGust, scores, alarms });
      if (hist.length > SPAN + 5) hist.shift();
    }
    draw();
    const s = sims.sym_cusum;
    readout.textContent = `seed ${seed} · step ${s.t} · Sym-CUSUM alarms ${s.alarms.length} · Std-CUSUM alarms ${sims.std_cusum.alarms.length}`;
    raf = requestAnimationFrame(frame);
  }

  function resize() { fit(world); fit(strip); }
  rebuild();
  addEventListener('resize', resize); resize();
  whenVisible(root,
    () => { if (!running) { running = true; lastTs = 0; resize(); raf = requestAnimationFrame(frame); } },
    () => { running = false; cancelAnimationFrame(raf); });
})();
