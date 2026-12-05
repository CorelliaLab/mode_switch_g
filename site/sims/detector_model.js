// Stage 1 calibration model: 1D streaming residual signal with abrupt mean & variance regime shifts
// plus brief 5-step transient bursts ("gusts") that must not trigger alarms.
// Shared UMD module used by both site/sims/detector.js and tools/stage1.js.
//
// Detectors (P.detector):
//   'raw'       instantaneous |r_t - mu0| / sigma0 > thresh
//   'ema'       exponentially smoothed |r_t - mu0| / sigma0 (tau = 15) > thresh
//   'std_cusum' one-sided CUSUM on |r_t - mu0| / sigma0 - k > thresh (k = 1.2)
//   'sym_cusum' causal window-lagged Data-Adaptive Symmetric CUSUM (Ahad et al. 2024):
//               s_t = log(f_{theta1}(x_{t-w}) / f_{theta0}(x_{t-w})) + KL(theta0 || theta1) - k
//               accumulated with cap to damp 5-step gusts, tested against thresh.

(function (root) {
  function rng(seed) {
    let a = (seed >>> 0) || 1;
    const u = () => {
      a |= 0; a = (a + 0x6D2B79F5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
    const gauss = () => Math.sqrt(-2 * Math.log(u() + 1e-12)) * Math.cos(2 * Math.PI * u());
    return { u, gauss };
  }

  // Three pre-registered regimes: (A) low mean/low noise, (B) shifted mean/low noise, (C) shifted mean/high noise
  const REGIMES = [
    { name: 'A', mu: 0.0, sd: 0.3 },
    { name: 'B', mu: 1.0, sd: 0.3 },
    { name: 'C', mu: 0.5, sd: 1.0 },
  ];

  const DEFAULTS = {
    detector: 'sym_cusum',
    thresh: 18.0,
    nSteps: 2000,
    regMin: 180,
    regMax: 320,
    gusts: true,
    gustRate: 1 / 80,
    gustLen: 5,
    gustAmp: 2.5,
    warmup: 15,
    win: 12,
    emaTau: 15,
    stdDrift: 1.2,
    symDrift: 1.1,
    symCap: 3.0,
  };

  function create(seed = 1, params = {}) {
    const P = Object.assign({}, DEFAULTS, params);
    let Rs, Rn, Rg;
    let sched, regIdx, t, gustLeft, gustSign, x, lastAlarm, score;
    let warmBuf, mu0, var0, emaVal, S, lagBuf;
    let alarms, shifts;

    function buildSchedule() {
      sched = [];
      shifts = [];
      let cur = Math.floor(Rs.u() * 3), pos = 0;
      while (pos < P.nSteps + 500) {
        const len = Math.floor(P.regMin + (P.regMax - P.regMin) * Rs.u());
        if (pos > 0) shifts.push({ t: pos, from: sched[sched.length - 1].reg, to: cur });
        sched.push({ reg: cur, start: pos, end: pos + len });
        pos += len;
        const others = [0, 1, 2].filter(k => k !== cur);
        cur = others[Math.floor(Rs.u() * 2)];
      }
    }

    function resetDetectorState() {
      warmBuf = [];
      emaVal = 0;
      S = 0;
      lagBuf = [];
    }

    function reset(newSeed = seed) {
      seed = newSeed;
      Rs = rng(seed * 11 + 1);
      Rn = rng(seed * 11 + 2);
      Rg = rng(seed * 11 + 3);
      buildSchedule();
      regIdx = 0;
      t = 0;
      gustLeft = 0;
      gustSign = 1;
      x = 0;
      lastAlarm = false;
      score = 0;
      mu0 = REGIMES[sched[0].reg].mu;
      var0 = REGIMES[sched[0].reg].sd ** 2;
      alarms = [];
      resetDetectorState();
    }

    function forceShift() {
      const curReg = sched[regIdx].reg;
      const others = [0, 1, 2].filter(k => k !== curReg);
      const nextReg = others[Math.floor(Rs.u() * 2)];
      sched[regIdx].end = t;
      sched.splice(regIdx + 1, 0, { reg: nextReg, start: t, end: t + 250 });
      shifts.push({ t, from: curReg, to: nextReg });
      regIdx++;
    }

    function logPdf(v, mu, vr) {
      return -0.5 * (Math.log(2 * Math.PI * vr) + ((v - mu) ** 2) / vr);
    }

    function klGauss(m0, v0, m1, v1) {
      return 0.5 * (Math.log(v1 / v0) + (v0 + (m0 - m1) ** 2) / v1 - 1);
    }

    function step() {
      while (regIdx < sched.length - 1 && t >= sched[regIdx].end) regIdx++;
      const reg = REGIMES[sched[regIdx].reg];

      // Brief transient bursts ("gusts")
      if (P.gusts) {
        if (gustLeft <= 0 && Rg.u() < P.gustRate) {
          gustLeft = P.gustLen;
          gustSign = Rg.u() < 0.5 ? -1 : 1;
        }
      } else {
        gustLeft = 0;
      }
      const inGust = gustLeft > 0;
      const burst = inGust ? gustSign * P.gustAmp : 0;
      if (gustLeft > 0) gustLeft--;

      x = reg.mu + reg.sd * Rn.gauss() + burst;
      lastAlarm = false;

      // Warm-up phase after start or after an alarm to estimate baseline (mu0, var0)
      if (warmBuf.length < P.warmup) {
        warmBuf.push(x);
        if (warmBuf.length === P.warmup) {
          const sorted = warmBuf.slice().sort((a, b) => a - b);
          const mid = sorted.length >> 1;
          const m = (sorted.length % 2) ? sorted[mid] : 0.5 * (sorted[mid - 1] + sorted[mid]);
          const devs = sorted.map(v => Math.abs(v - m)).sort((a, b) => a - b);
          const mad = (devs.length % 2) ? devs[mid] : 0.5 * (devs[mid - 1] + devs[mid]);
          const sd0 = Math.max(0.2, 1.4826 * mad);
          mu0 = m;
          var0 = sd0 * sd0;
        }
        score = 0;
        t++;
        return { t, x, reg: sched[regIdx].reg, inGust, score, alarm: false };
      }

      const sd0 = Math.sqrt(var0);
      const z = Math.abs(x - mu0) / sd0;

      if (P.detector === 'raw') {
        score = z;
        if (score > P.thresh) lastAlarm = true;
      } else if (P.detector === 'ema') {
        emaVal += (z - emaVal) / P.emaTau;
        score = emaVal;
        if (score > P.thresh) lastAlarm = true;
      } else if (P.detector === 'std_cusum') {
        S = Math.max(0, S + (z - P.stdDrift));
        score = S;
        if (score > P.thresh) lastAlarm = true;
      } else if (P.detector === 'sym_cusum') {
        lagBuf.push(x);
        if (lagBuf.length > P.win) {
          const xOld = lagBuf.shift();
          // Robust median + MAD over the recent w-sample window resists brief same-sign gusts
          const sorted = lagBuf.slice().sort((a, b) => a - b);
          const mid = sorted.length >> 1;
          const mu1 = (sorted.length % 2) ? sorted[mid] : 0.5 * (sorted[mid - 1] + sorted[mid]);
          const devs = sorted.map(v => Math.abs(v - mu1)).sort((a, b) => a - b);
          const mad = (devs.length % 2) ? devs[mid] : 0.5 * (devs[mid - 1] + devs[mid]);
          const sd1 = Math.max(0.2, 1.4826 * mad);
          const var1 = sd1 * sd1;
          const kl = klGauss(mu0, var0, mu1, var1);
          const llr = logPdf(xOld, mu1, var1) - logPdf(xOld, mu0, var0);
          const inc = Math.max(-P.symCap, Math.min(P.symCap, llr + kl)) - P.symDrift;
          S = Math.max(0, S + inc);
        }
        score = S;
        if (score > P.thresh) lastAlarm = true;
      }

      if (lastAlarm) {
        alarms.push({ t, inGust, reg: sched[regIdx].reg });
        resetDetectorState();
      }
      t++;
      return { t, x, reg: sched[regIdx].reg, inGust, score, alarm: lastAlarm };
    }

    reset(seed);
    return {
      P, step, reset, forceShift, REGIMES,
      get t() { return t; },
      get x() { return x; },
      get reg() { return sched[regIdx].reg; },
      get score() { return score; },
      get alarm() { return lastAlarm; },
      get alarms() { return alarms; },
      get shifts() { return shifts.filter(s => s.t < P.nSteps); },
      get inGust() { return gustLeft > 0; },
      get mu0() { return mu0; },
      get sd0() { return Math.sqrt(var0); },
    };
  }

  const api = { create, DEFAULTS, REGIMES };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.DetectorModel = api;
})(typeof window !== 'undefined' ? window : globalThis);
