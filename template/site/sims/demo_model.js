// Demo model (replace with your own). Pure computation, no drawing: the page (sims/demo.js) and the Node runner
// (tools/run_demo.js) both load this file, so every number on the page comes from the same code as the sliders.
// A point mass chases a target round a circle against a constant unknown push; the learner estimates the push.
//   learner 'none' | 'learn' (gradient law: dTheta = Gamma * s)
(function (root) {
  function rng(seed) { // seeded, so every run is repeatable
    let a = (seed >>> 0) || 1;
    return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a);
      t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  }
  const dt = 0.01, K = 4, lam = 3, R = 0.6, W = 0.8;
  const DEFAULTS = { learner: 'learn', Gamma: 4, push: 1.5 };
  function create(seed = 1, params = {}) {
    const P = Object.assign({}, DEFAULTS, params), r = rng(seed);
    const ang = r() * 2 * Math.PI, f = [P.push * Math.cos(ang), P.push * Math.sin(ang)];
    let t = 0, p = [R, 0], v = [0, R * W], th = [0, 0];
    function step() {
      const pd = [R * Math.cos(W * t), R * Math.sin(W * t)], vd = [-R * W * Math.sin(W * t), R * W * Math.cos(W * t)];
      const s = [v[0] - vd[0] + lam * (p[0] - pd[0]), v[1] - vd[1] + lam * (p[1] - pd[1])];
      const ad = [-W * W * pd[0], -W * W * pd[1]];
      const u = [ad[0] - lam * (v[0] - vd[0]) - K * s[0] - th[0], ad[1] - lam * (v[1] - vd[1]) - K * s[1] - th[1]];
      if (P.learner === 'learn') { th[0] += dt * P.Gamma * s[0]; th[1] += dt * P.Gamma * s[1]; }
      v = [v[0] + dt * (u[0] + f[0]), v[1] + dt * (u[1] + f[1])]; p = [p[0] + dt * v[0], p[1] + dt * v[1]]; t += dt;
      return Math.hypot(p[0] - pd[0], p[1] - pd[1]);
    }
    return { P, step, get t() { return t; }, get p() { return p; }, target: () => [R * Math.cos(W * t), R * Math.sin(W * t)] };
  }
  const api = { create, DEFAULTS, dt };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.DemoModel = api;
})(typeof window !== 'undefined' ? window : globalThis);
