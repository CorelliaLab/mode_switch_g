// Demo view (replace with your own). Shows the house patterns every sim on an interactive perspective uses:
// a color key above the canvases, a toggle per agent (the main agent shown by default), sliders, Reset / New seed,
// a readout line, and running only while visible.
(function () {
  const root = document.getElementById('sim-demo');
  if (!root || !window.DemoModel) return;
  const { el, slider, check, button, legend, fit, whenVisible } = NB;
  const world = el('canvas', { class: 'sim-world', 'aria-label': 'Agents chasing a target round a circle' });
  const plot = el('canvas', { class: 'sim-strip', 'aria-label': 'Tracking error of each agent over time' });
  const panel = el('div', { class: 'sim-panel' }), readout = el('div', { class: 'sim-readout' });
  let seed = 1, speed = 2;
  const prm = { Gamma: 4, push: 1.5 };
  const agents = [
    { name: 'learner', col: '--c1', learner: 'learn', show: true },
    { name: 'no learning', col: '--c2', learner: 'none', show: false },
  ];
  const colorKey = legend(agents.map(a => ['line', a.col, a.name]), 'Colors (both panels)');
  const syncKey = () => colorKey.querySelectorAll('span').forEach((sp, i) => { sp.style.display = agents[i].show ? '' : 'none'; });
  const shapeKey = legend([['dot', '--ink', 'agent'], ['ring', '--ink', 'target'], ['dash', '--muted-2', 'path']], 'Left panel');
  root.append(colorKey, shapeKey, el('div', { class: 'sim-views' }, world, plot), readout, panel);
  const build = () => agents.forEach(a => { a.sim = DemoModel.create(seed, { ...prm, learner: a.learner }); a.hist = []; });

  const g0 = el('div', { class: 'ctl-group', style: 'grid-column: 1 / -1' }), g1 = el('div', { class: 'ctl-group' });
  panel.append(g0, g1);
  g0.append(el('div', { class: 'ctl-head' }, 'Agents shown'));
  agents.forEach(a => check(g0, { label: a.name, value: a.show, onInput: v => { a.show = v; syncKey(); } }));
  g1.append(el('div', { class: 'ctl-head' }, 'Settings'));
  slider(g1, { label: 'gain Γ', min: 0, max: 20, step: 1, value: prm.Gamma, fmt: v => (+v).toFixed(0), onInput: v => { prm.Gamma = v; agents.forEach(a => a.sim.P.Gamma = v); } });
  slider(g1, { label: 'sim speed', min: 0.5, max: 8, step: 0.5, value: speed, fmt: v => `${(+v).toFixed(1)}×`, onInput: v => speed = v });
  const btns = el('div', { class: 'ctl-buttons' }); panel.append(btns);
  button(btns, 'Reset', build); button(btns, 'New seed', () => { seed++; build(); });
  build(); syncKey();
  const css = n => getComputedStyle(root).getPropertyValue(n).trim();

  function draw() {
    let ctx = world.getContext('2d'), Wd = world.width, H = world.height, S = Math.min(Wd, H) / 2.6, d = devicePixelRatio;
    const X = x => Wd / 2 + x * S, Y = y => H / 2 - y * S;
    ctx.clearRect(0, 0, Wd, H);
    ctx.strokeStyle = css('--muted-2'); ctx.setLineDash([4, 4]); ctx.beginPath(); ctx.arc(X(0), Y(0), 0.6 * S, 0, 7); ctx.stroke(); ctx.setLineDash([]);
    agents.filter(a => a.show).forEach(a => { ctx.fillStyle = css(a.col); ctx.beginPath(); ctx.arc(X(a.sim.p[0]), Y(a.sim.p[1]), 5 * d, 0, 7); ctx.fill(); });
    const pd = agents[0].sim.target(); ctx.strokeStyle = css('--ink'); ctx.lineWidth = 1.5 * d; ctx.beginPath(); ctx.arc(X(pd[0]), Y(pd[1]), 7 * d, 0, 7); ctx.stroke();
    ctx = plot.getContext('2d'); const PW = plot.width, PH = plot.height, span = 30, ymax = 0.3, t1 = agents[0].sim.t;
    ctx.clearRect(0, 0, PW, PH); ctx.fillStyle = css('--muted'); ctx.font = `${11 * d}px system-ui`;
    ctx.fillText('tracking error, last 30 s (lower is better)', 4 * d, 14 * d);
    agents.filter(a => a.show).forEach(a => {
      ctx.strokeStyle = css(a.col); ctx.lineWidth = 2 * d; ctx.beginPath();
      a.hist.forEach(([t, e], i) => { const x = (t - t1 + span) / span * PW, y = PH - Math.min(e / ymax, 1) * (PH - 24 * d); i ? ctx.lineTo(x, y) : ctx.moveTo(x, y); });
      ctx.stroke();
    });
  }
  let raf = 0, running = false;
  function frame() {
    if (!running) return;
    agents.forEach(a => { let e = 0; for (let i = 0; i < Math.round(2 * speed); i++) e = a.sim.step(); a.hist.push([a.sim.t, e]); while (a.hist[0][0] < a.sim.t - 30) a.hist.shift(); a.err = e; });
    draw();
    readout.textContent = `seed ${seed} · t = ${agents[0].sim.t.toFixed(0)} s · ` + agents.filter(a => a.show).map(a => `${a.name}: error ${a.err.toFixed(3)}`).join(' · ');
    raf = requestAnimationFrame(frame);
  }
  const resize = () => { fit(world); fit(plot); };
  addEventListener('resize', resize); resize();
  whenVisible(root, () => { if (!running) { running = true; resize(); raf = requestAnimationFrame(frame); } }, () => { running = false; cancelAnimationFrame(raf); });
})();
