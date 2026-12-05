// Stage 3 model (World B): 2D point mass tracking a circle through three recurring regimes:
//   'wind'    B = +I, steady spatial wind (fixed per seed) + random 0.6 s gusts every ~4 s
//   'rocks'   B = +I, no wind, 3 rocks on the circular path (fixed per seed) + bump sensor
//   'flipped' B = -I (actuator polarity flip!), mild spatial wind + random 0.6 s gusts
//
// Arms (P.arm):
//   'stage6_fixed'  exact Five Fields Stage 6 fixed-sign gradient + bump-sensor law (continuity reference)
//   'single_fast'   fair online indirect adaptive controller (normalized LMS/RLS for B + RBF wind & rock maps + mild dither)
//   'reset_only'    symmetric/variance-normalized CUSUM -> 0.35 s orthogonal active probe -> reset single model (no archive)
//   'passive_bank'  same CUSUM + 3-slot archive -> passive recall on recent window, no active probe (MBCD-style)
//   'full_loop'     Steps 1-5: CUSUM -> archive -> 0.35 s orthogonal active probe -> recall or spawn fresh -> settle
//   'oracle'        told the true regime at every step; dedicated (B, W, A) model per regime
//   'chaotic_probe' (exploratory) identical to full_loop but replaces orthogonal probe with chaotic destabilization burst
//
// Shared by the live page (sims/dynamics_loop.js) and the headless sweeps (tools/stage3.js).
(function (root) {
  function rng(seed) {
    let a = (seed >>> 0) || 1;
    const u = () => {
      a |= 0; a = a + 0x6D2B79F5 | 0;
      let t = Math.imul(a ^ a >>> 15, 1 | a);
      t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
      return ((t ^ t >>> 14) >>> 0) / 4294967296;
    };
    const gauss = () => Math.sqrt(-2 * Math.log(u() + 1e-12)) * Math.cos(2 * Math.PI * u());
    return { u, gauss };
  }

  const KINDS = ['wind', 'rocks', 'flipped'];
  const dt = 0.008;
  const OMEGA = 0.8, R = 0.6, m = 1.0, K = 4.0, lam = 3.0;
  const U_MAX = 18.0, WALL_R = 2.0, WALL_K = 120.0, WALL_B = 18.0;

  // 9x9 RBF grid over [-1, 1]^2 plus bias (matches Five Fields Stage 6)
  const NC = 9, F = NC * NC + 1, WIDTH = 0.16, INV_2W2 = 1 / (2 * WIDTH * WIDTH);
  const STEP = 0.25, CUT_R = Math.sqrt(12 * 2 * WIDTH * WIDTH);
  const centersX = new Float64Array(NC);
  for (let i = 0; i < NC; i++) centersX[i] = -1 + STEP * i;

  const DEFAULTS = {
    arm: 'full_loop',
    schedule: 'random',
    nPeriods: 16,
    pMin: 40,
    pMax: 80,
    fixedLen: 60,
    noise: 0.02,
    gusts: true,
    gustAmp: 3.0,
    gustInterval: 4.0,
    gustDur: 0.6,
    windAmp: 1.0,
    rockR: 0.09,
    agentR: 0.03,
    kc: 300,
    bc: 12,
    touchCost: 0.5,
    // Indirect adaptive & Stage 6 parameters
    rlsLam: 0.96,       // tuned knob for single_fast (forgetting factor; NLMS step = 1 - rlsLam)
    dither: 0.15,       // mild constant excitation for single_fast
    GammaW: 24.0,       // RBF wind learning rate (converges spatial wind within 1 full 7.85 s orbit)
    GammaA: 18.0,       // RBF rock-avoidance learning rate
    sigmaW: 0.03,       // gentle leak on RBFs
    s6Gamma: 16.0,      // Stage 6 reference Gamma
    s6Sigma: 0.05,      // Stage 6 reference leak
    s6Kappa: 1.0,       // Stage 6 reference bump gain
    // Confusion detector (Stage 1 symmetric KL-stabilized CUSUM, ticked every 4 steps = 32 ms)
    cusumH: 45.0,       // tuned knob for reset_only, passive_bank, full_loop
    cusumDrift: 1.45,   // calibrated so 0.6 s gusts peak ~25 and decay to 0 in <0.8 s, while wind<->rocks climbs cleanly
    cusumWin: 10,       // 10 ticks = 0.32 s causal median+MAD window
    cusumSub: 4,        // subsample every 4 sim steps (32 ms)
    cusumCap: 4.8,
    // Probe & archive
    probeSteps: 44,     // 44 * 0.008 = 0.352 s (11 steps per orthogonal leg)
    probeAmp: 8.5,
    recallThresh: 1.15, // RMSE threshold to recall an archived model
    maxArchive: 3,
    minConsolidate: 8.0,// seconds (~1 full 7.85 s orbit) before archiving
    fastLearnDur: 8.0,  // seconds (~1 full orbit) of high plasticity after spawning/resetting
    exploitScale: 0.08, // low plasticity during consolidated exploitation (protects archived models & keeps CUSUM sharp)
  };

  function evalPhiSparse(x, y, outIdx, outVal) {
    let n = 0;
    const i0 = Math.max(0, Math.floor((x - CUT_R + 1) / STEP));
    const i1 = Math.min(NC - 1, Math.ceil((x + CUT_R + 1) / STEP));
    const j0 = Math.max(0, Math.floor((y - CUT_R + 1) / STEP));
    const j1 = Math.min(NC - 1, Math.ceil((y + CUT_R + 1) / STEP));
    for (let i = i0; i <= i1; i++) {
      const dx = x - centersX[i], dx2 = dx * dx;
      const base = i * NC;
      for (let j = j0; j <= j1; j++) {
        const dy = y - centersX[j];
        const q = (dx2 + dy * dy) * INV_2W2;
        if (q <= 12) {
          outIdx[n] = base + j;
          outVal[n] = Math.exp(-q);
          n++;
        }
      }
    }
    outIdx[n] = F - 1;
    outVal[n] = 1.0;
    return n + 1;
  }

  function evalField(W, idx, val, nAct) {
    let wx = 0, wy = 0;
    for (let k = 0; k < nAct; k++) {
      const i = idx[k] << 1, v = val[k];
      wx += W[i] * v;
      wy += W[i + 1] * v;
    }
    return [wx, wy];
  }

  function evalFieldAt(W, x, y, tmpIdx, tmpVal) {
    const n = evalPhiSparse(x, y, tmpIdx, tmpVal);
    return evalField(W, tmpIdx, tmpVal, n);
  }

  // Tikhonov-damped 2x2 inverse: u = (B^T B + delta I)^-1 B^T uNet, saturated to ||u|| <= U_MAX
  function invertB(B, ux, uy, delta = 0.08) {
    const b00 = B[0], b01 = B[1], b10 = B[2], b11 = B[3];
    const m00 = b00 * b00 + b10 * b10 + delta;
    const m01 = b00 * b01 + b10 * b11;
    const m11 = b01 * b01 + b11 * b11 + delta;
    const det = m00 * m11 - m01 * m01;
    const r0 = b00 * ux + b10 * uy;
    const r1 = b01 * ux + b11 * uy;
    let cx = (m11 * r0 - m01 * r1) / det;
    let cy = (-m01 * r0 + m00 * r1) / det;
    const nrm = Math.hypot(cx, cy);
    if (nrm > U_MAX) {
      const s = U_MAX / nrm;
      cx *= s; cy *= s;
    }
    return [cx, cy];
  }

  function klGauss(mu0, v0, mu1, v1) {
    return 0.5 * (Math.log(v1 / v0) + (v0 + (mu0 - mu1) * (mu0 - mu1)) / v1 - 1);
  }

  // Zero-allocation insertion sort for small buffers
  const sortBuf = new Float64Array(32);
  function medianZeroAlloc(arr, n) {
    for (let i = 0; i < n; i++) {
      const v = arr[i];
      let j = i - 1;
      while (j >= 0 && sortBuf[j] > v) { sortBuf[j + 1] = sortBuf[j]; j--; }
      sortBuf[j + 1] = v;
    }
    const mid = n >> 1;
    return n & 1 ? sortBuf[mid] : 0.5 * (sortBuf[mid - 1] + sortBuf[mid]);
  }
  function madZeroAlloc(arr, n, med) {
    for (let i = 0; i < n; i++) {
      const v = Math.abs(arr[i] - med);
      let j = i - 1;
      while (j >= 0 && sortBuf[j] > v) { sortBuf[j + 1] = sortBuf[j]; j--; }
      sortBuf[j + 1] = v;
    }
    const mid = n >> 1;
    const mval = n & 1 ? sortBuf[mid] : 0.5 * (sortBuf[mid - 1] + sortBuf[mid]);
    return 1.4826 * mval;
  }

  function makeModel() {
    return {
      B: new Float64Array([1, 0, 0, 1]),
      W: new Float64Array(F * 2), // learned spatial wind field
      A: new Float64Array(F * 2), // learned rock avoidance field
      age: 0,
      uses: 0,
      id: 0,
    };
  }

  function cloneModel(mObj) {
    return {
      B: new Float64Array(mObj.B),
      W: new Float64Array(mObj.W),
      A: new Float64Array(mObj.A),
      age: mObj.age,
      uses: mObj.uses,
      id: mObj.id,
    };
  }

  // Normalized projection LMS/RLS update for y = B * u + wHat with Huber outlier guard
  function nlmsUpdateB(model, ux, uy, rx, ry, gammaB) {
    const u2 = ux * ux + uy * uy;
    if (u2 < 0.16) return;
    const denom = u2 + 4.0;
    let ex = rx, ey = ry;
    const en = Math.hypot(ex, ey);
    const huber = 5.0;
    if (en > huber) { const s = huber / en; ex *= s; ey *= s; }
    const step = gammaB / denom;
    const B = model.B;
    B[0] += step * ex * ux;
    B[1] += step * ex * uy;
    B[2] += step * ey * ux;
    B[3] += step * ey * uy;
    // Project B entries into physically reasonable box [-1.6, 1.6]
    for (let i = 0; i < 4; i++) {
      if (B[i] > 1.6) B[i] = 1.6;
      else if (B[i] < -1.6) B[i] = -1.6;
    }
  }

  // Solve 3x3 ridge least squares for y_d = b0*ux + b1*uy + w0 from samples {ux, uy, ax, ay}
  function fitBAndOffset(samples) {
    const n = samples.length;
    if (n < 4) return { B: [1, 0, 0, 1], w: [0, 0] };
    let s00 = 0.05, s01 = 0, s02 = 0, s11 = 0.05, s12 = 0, s22 = 0.01;
    let rx0 = 0, rx1 = 0, rx2 = 0, ry0 = 0, ry1 = 0, ry2 = 0;
    for (let i = 0; i < n; i++) {
      const s = samples[i];
      const u0 = s.ux, u1 = s.uy;
      s00 += u0 * u0; s01 += u0 * u1; s02 += u0;
      s11 += u1 * u1; s12 += u1; s22 += 1;
      rx0 += u0 * s.ax; rx1 += u1 * s.ax; rx2 += s.ax;
      ry0 += u0 * s.ay; ry1 += u1 * s.ay; ry2 += s.ay;
    }
    const c00 = s11 * s22 - s12 * s12;
    const c01 = -(s01 * s22 - s12 * s02);
    const c02 = s01 * s12 - s11 * s02;
    const c11 = s00 * s22 - s02 * s02;
    const c12 = -(s00 * s12 - s01 * s02);
    const c22 = s00 * s11 - s01 * s01;
    const det = s00 * c00 + s01 * c01 + s02 * c02;
    if (Math.abs(det) < 1e-9) return { B: [1, 0, 0, 1], w: [0, 0] };
    const inv = 1 / det;
    const clampB = v => Math.max(-1.6, Math.min(1.6, v));
    const b00 = clampB((c00 * rx0 + c01 * rx1 + c02 * rx2) * inv);
    const b01 = clampB((c01 * rx0 + c11 * rx1 + c12 * rx2) * inv);
    const wx  = (c02 * rx0 + c12 * rx1 + c22 * rx2) * inv;
    const b10 = clampB((c00 * ry0 + c01 * ry1 + c02 * ry2) * inv);
    const b11 = clampB((c01 * ry0 + c11 * ry1 + c12 * ry2) * inv);
    const wy  = (c02 * ry0 + c12 * ry1 + c22 * ry2) * inv;
    return { B: [b00, b01, b10, b11], w: [wx, wy] };
  }

  function create(seed = 1, params = {}) {
    const P = Object.assign({}, DEFAULTS, params);
    const tmpIdx = new Int32Array(F), tmpVal = new Float64Array(F);
    const evalIdx = new Int32Array(F), evalVal = new Float64Array(F);

    let Rs, Rw, Rr, Rg, Rn, Rd;
    let wind, windFlip, rocks, sched, kind, periodIdx, t, p, v, gust, gustT, touching, fb, fwall, lastCost;
    let active, archive, oracleModels, nextModelId;

    // Zero-phase matched 1st-order EMA filter (alphaF = 0.08 -> tau = 0.10 s, noise std ~0.20)
    const alphaF = 0.08;
    let prevVm, af, uf, fbf, fwf, wf, svfWarm;

    // Stage 1 symmetric CUSUM detector state (ticked every cusumSub steps = 32 ms)
    let cusumS, detWarm, warmX, warmY, mu0x, mu0y, v0x, v0y, winX, winY, winPtr, winFill, subTick;
    let mode, probeIdx, probeLegStartV, probeLegU, probeLegFb, probeLegP, probeLegN, probeLegs;
    let chaoticSamples, czx, czy, chaosU;
    let recentBuf;
    let fastTimer, justFailedId;
    let alarms, recalls, spawns, gustAlarms, gustCooldown, periodAge;

    function resetDetector() {
      cusumS = 0;
      detWarm = 0;
      warmX = new Float64Array(16);
      warmY = new Float64Array(16);
      mu0x = 0; mu0y = 0; v0x = 0.18; v0y = 0.18;
      winX = new Float64Array(P.cusumWin);
      winY = new Float64Array(P.cusumWin);
      winPtr = 0; winFill = 0; subTick = 0;
    }

    function resetSVF(vInit) {
      prevVm = [vInit[0], vInit[1]];
      af = [0, 0]; uf = [0, 0]; fbf = [0, 0]; fwf = [0, 0]; wf = [0, 0];
      svfWarm = 0;
    }

    function reset(newSeed = seed) {
      seed = newSeed;
      Rs = rng(seed * 13 + 1);
      Rw = rng(seed * 13 + 2);
      Rr = rng(seed * 13 + 3);
      Rg = rng(seed * 13 + 4);
      Rn = rng(seed * 13 + 5);
      Rd = rng(seed * 13 + 6);

      const a = Rw.u() * 2 * Math.PI;
      wind = {
        cx: P.windAmp * Math.cos(a),
        cy: P.windAmp * Math.sin(a),
        A: 0.8 + 1.2 * Rw.u(),
        kx: 1 + Rw.u() * 1.5,
        ky: 1 + Rw.u() * 1.5,
        ph: Rw.u() * 6.28,
      };
      const a2 = Rw.u() * 2 * Math.PI;
      windFlip = {
        cx: 0.55 * P.windAmp * Math.cos(a2),
        cy: 0.55 * P.windAmp * Math.sin(a2),
        A: 0.45 + 0.65 * Rw.u(),
        kx: 1 + Rw.u() * 1.5,
        ky: 1 + Rw.u() * 1.5,
        ph: Rw.u() * 6.28,
      };
      const a0 = Rr.u() * 2 * Math.PI;
      rocks = [0, 1, 2].map(i => {
        const b = a0 + i * 2 * Math.PI / 3 + (Rr.u() - 0.5) * 0.8;
        return [R * Math.cos(b), R * Math.sin(b)];
      });

      sched = [];
      let st = 0, k = 'wind';
      for (let i = 0; i < P.nPeriods; i++) {
        const len = P.schedule === 'fixed' ? P.fixedLen : P.pMin + (P.pMax - P.pMin) * Rs.u();
        const pk = P.schedule === 'fixed' ? KINDS[i % 3] : k;
        sched.push({ kind: pk, start: st, end: st + len });
        st += len;
        const others = KINDS.filter(x => x !== k);
        k = others[Math.floor(Rs.u() * others.length)];
      }

      periodIdx = 0; kind = sched[0].kind; t = 0; periodAge = 0;
      const s0 = target(0);
      p = [s0.pd[0], s0.pd[1]];
      v = [s0.vd[0], s0.vd[1]];
      gust = [0, 0]; gustT = 0; gustCooldown = 0;
      touching = false; fb = [0, 0]; fwall = [0, 0]; lastCost = 0;

      nextModelId = 1;
      active = makeModel(); active.id = nextModelId++;
      archive = [];
      oracleModels = KINDS.map(rk => {
        const mo = makeModel();
        mo.id = nextModelId++;
        if (rk === 'flipped') { mo.B[0] = -1; mo.B[3] = -1; }
        return mo;
      });
      if (P.arm === 'oracle') active = oracleModels[KINDS.indexOf(kind)];

      resetSVF(v);
      resetDetector();
      mode = 'exploit';
      probeIdx = 0; probeLegs = []; chaoticSamples = [];
      czx = 0.23 + 0.5 * Rd.u(); czy = 0.37 + 0.5 * Rd.u();
      chaosU = [0, 0];
      recentBuf = [];
      fastTimer = P.fastLearnDur;
      justFailedId = -1;
      alarms = 0; recalls = 0; spawns = 0; gustAlarms = 0;
    }

    function target(tt) {
      const c = Math.cos(OMEGA * tt), s = Math.sin(OMEGA * tt);
      return {
        pd: [R * c, R * s],
        vd: [-R * OMEGA * s, R * OMEGA * c],
        ad: [-R * OMEGA * OMEGA * c, -R * OMEGA * OMEGA * s],
      };
    }

    function trueWind(x, y) {
      if (kind === 'wind') {
        return [
          wind.cx + wind.A * Math.sin(wind.ky * Math.PI * y + wind.ph),
          wind.cy + wind.A * Math.cos(wind.kx * Math.PI * x),
        ];
      }
      if (kind === 'flipped') {
        return [
          windFlip.cx + windFlip.A * Math.sin(windFlip.ky * Math.PI * y + windFlip.ph),
          windFlip.cy + windFlip.A * Math.cos(windFlip.kx * Math.PI * x),
        ];
      }
      return [0, 0];
    }

    function trueBSign() { return kind === 'flipped' ? -1 : 1; }
    function setRegime(k) { if (k !== kind) { kind = k; periodAge = 0; } }
    function nextRegime() {
      const others = KINDS.filter(x => x !== kind);
      setRegime(others[Math.floor(Rs.u() * others.length)]);
    }
    function advanceSchedule() {
      if (P.schedule === 'manual') return;
      while (periodIdx < sched.length - 1 && t >= sched[periodIdx].end) {
        periodIdx++;
        kind = sched[periodIdx].kind;
        periodAge = 0;
      }
    }

    function archiveCurrent() {
      if (active.age < P.minConsolidate) return;
      // 1. Update in place if this model ID is already archived
      const idx = archive.findIndex(mObj => mObj.id === active.id);
      if (idx >= 0) {
        archive[idx] = cloneModel(active);
        return;
      }
      // 2. Deduplicate: if an archived slot has nearly identical B and wind field on the circle, overwrite it
      for (let i = 0; i < archive.length; i++) {
        const cand = archive[i];
        const bDist = Math.hypot(
          cand.B[0] - active.B[0], cand.B[1] - active.B[1],
          cand.B[2] - active.B[2], cand.B[3] - active.B[3]
        );
        if (bDist < 0.45) {
          let wDiff = 0;
          for (let a = 0; a < 8; a++) {
            const ang = a * Math.PI / 4;
            const cx = R * Math.cos(ang), cy = R * Math.sin(ang);
            const w1 = evalFieldAt(cand.W, cx, cy, evalIdx, evalVal);
            const w2 = evalFieldAt(active.W, cx, cy, evalIdx, evalVal);
            wDiff += Math.hypot(w1[0] - w2[0], w1[1] - w2[1]);
          }
          if (wDiff / 8 < 0.70) {
            archive[i] = cloneModel(active);
            return;
          }
        }
      }
      if (archive.length < P.maxArchive) {
        archive.push(cloneModel(active));
      } else {
        let ev = 0;
        for (let i = 1; i < archive.length; i++) {
          if (archive[i].uses < archive[ev].uses) ev = i;
        }
        archive[ev] = cloneModel(active);
      }
    }

    function scoreArchiveOnSamples(samples, skipId) {
      let bestIdx = -1, bestRmse = Infinity;
      for (let i = 0; i < archive.length; i++) {
        const cand = archive[i];
        if (cand.id === skipId) continue;
        let sse = 0;
        for (let j = 0; j < samples.length; j++) {
          const s = samples[j];
          const w = evalFieldAt(cand.W, s.px, s.py, evalIdx, evalVal);
          const predX = cand.B[0] * s.ux + cand.B[1] * s.uy + w[0];
          const predY = cand.B[2] * s.ux + cand.B[3] * s.uy + w[1];
          const ex = s.ax - predX, ey = s.ay - predY;
          sse += ex * ex + ey * ey;
        }
        const rmse = Math.sqrt(sse / Math.max(1, samples.length));
        if (rmse < bestRmse) { bestRmse = rmse; bestIdx = i; }
      }
      return { bestIdx, bestRmse };
    }

    // Score archived models directly against probe-identified (B_fit, w_fit) at probe center (px, py).
    // Does not blindly exclude current model: if a gust triggered a probe, the probe can re-confirm it.
    function scoreArchiveOnFit(fitRes, px, py) {
      const offCircle = Math.hypot(px, py) > 1.05;
      const wWeight = offCircle ? 0.25 : 1.0;
      let bestIdx = -1, bestDist = Infinity;
      for (let i = 0; i < archive.length; i++) {
        const cand = archive[i];
        const bDist = Math.hypot(
          cand.B[0] - fitRes.B[0], cand.B[1] - fitRes.B[1],
          cand.B[2] - fitRes.B[2], cand.B[3] - fitRes.B[3]
        );
        const w = evalFieldAt(cand.W, px, py, evalIdx, evalVal);
        const wDist = Math.hypot(w[0] - fitRes.w[0], w[1] - fitRes.w[1]);
        const dist = bDist + wWeight * wDist;
        if (dist < bestDist) { bestDist = dist; bestIdx = i; }
      }
      return { bestIdx, bestRmse: bestDist };
    }

    function spawnFresh(fitRes) {
      const mo = makeModel();
      mo.id = nextModelId++;
      if (fitRes) {
        mo.B[0] = fitRes.B[0]; mo.B[1] = fitRes.B[1];
        mo.B[2] = fitRes.B[2]; mo.B[3] = fitRes.B[3];
        mo.W[2 * (F - 1)] = fitRes.w[0];
        mo.W[2 * (F - 1) + 1] = fitRes.w[1];
      }
      active = mo;
      fastTimer = P.fastLearnDur;
      spawns++;
    }

    function updateCusum(ex, ey) {
      subTick++;
      if (subTick < P.cusumSub) return false;
      subTick = 0;

      if (detWarm < 16) {
        warmX[detWarm] = ex; warmY[detWarm] = ey;
        detWarm++;
        if (detWarm === 16) {
          // Null model is zero-mean prediction error with known sensor+RBF noise scale (0.38);
          // keeps warmup immune to random gusts.
          mu0x = 0; mu0y = 0;
          v0x = 0.38 * 0.38; v0y = 0.38 * 0.38;
        }
        return false;
      }
      winX[winPtr] = ex; winY[winPtr] = ey;
      winPtr = (winPtr + 1) % P.cusumWin;
      if (winFill < P.cusumWin) winFill++;
      if (winFill < P.cusumWin) return false;

      const mu1x = medianZeroAlloc(winX, P.cusumWin);
      const mu1y = medianZeroAlloc(winY, P.cusumWin);
      const sx1 = Math.max(0.38, madZeroAlloc(winX, P.cusumWin, mu1x));
      const sy1 = Math.max(0.38, madZeroAlloc(winY, P.cusumWin, mu1y));
      const v1x = sx1 * sx1, v1y = sy1 * sy1;

      const llrx = 0.5 * (Math.log(v0x / v1x) + (ex - mu0x) * (ex - mu0x) / v0x - (ex - mu1x) * (ex - mu1x) / v1x);
      const llry = 0.5 * (Math.log(v0y / v1y) + (ey - mu0y) * (ey - mu0y) / v0y - (ey - mu1y) * (ey - mu1y) / v1y);
      const rawScore = (llrx + klGauss(mu0x, v0x, mu1x, v1x)) + (llry + klGauss(mu0y, v0y, mu1y, v1y));
      // Cap moderate residuals at 2.3 so 0.6 s gusts stay bounded (~25), while extreme flips (|e|>6) climb fast at 4.8
      const cap = (ex * ex + ey * ey > 36) ? P.cusumCap : 2.3;
      const inc = rawScore >= 0 ? Math.min(cap, Math.log1p(rawScore)) : Math.max(-2.0, rawScore);
      cusumS = Math.max(0, cusumS + inc - P.cusumDrift);
      return cusumS > P.cusumH;
    }

    function step() {
      advanceSchedule();
      const { pd, vd, ad } = target(t);
      const pm = [p[0] + 0.2 * P.noise * Rn.gauss(), p[1] + 0.2 * P.noise * Rn.gauss()];
      const vm = [v[0] + P.noise * Rn.gauss(), v[1] + P.noise * Rn.gauss()];
      const ep = [pm[0] - pd[0], pm[1] - pd[1]];
      const ev = [vm[0] - vd[0], vm[1] - vd[1]];
      const s = [ev[0] + lam * ep[0], ev[1] + lam * ep[1]];
      const nAct = evalPhiSparse(pm[0], pm[1], tmpIdx, tmpVal);

      if (P.arm === 'oracle') {
        const oi = KINDS.indexOf(kind);
        if (active !== oracleModels[oi]) {
          active = oracleModels[oi];
          active.uses++;
          fastTimer = active.age < P.minConsolidate ? P.fastLearnDur : 0;
        }
      }

      const wHat = evalField(active.W, tmpIdx, tmpVal, nAct);
      const aAvoid = evalField(active.A, tmpIdx, tmpVal, nAct);

      // Compute control action u for this step
      let u = [0, 0];
      const legLen = Math.floor(P.probeSteps / 4);

      if (P.arm === 'stage6_fixed') {
        const uDesX = m * (ad[0] - lam * ev[0]) - K * s[0];
        const uDesY = m * (ad[1] - lam * ev[1]) - K * s[1];
        u = [uDesX - wHat[0], uDesY - wHat[1]];
        const nrm = Math.hypot(u[0], u[1]);
        if (nrm > U_MAX) { u[0] *= U_MAX / nrm; u[1] *= U_MAX / nrm; }
        const e0 = s[0] - P.s6Kappa * fb[0], e1 = s[1] - P.s6Kappa * fb[1];
        const W = active.W;
        for (let k = 0; k < nAct; k++) {
          const idx2 = tmpIdx[k] << 1, pv = tmpVal[k];
          W[idx2]     += dt * (P.s6Gamma * pv * e0 - P.s6Sigma * W[idx2]);
          W[idx2 + 1] += dt * (P.s6Gamma * pv * e1 - P.s6Sigma * W[idx2 + 1]);
        }
        if (P.s6Sigma) {
          const dec = 1 - dt * P.s6Sigma;
          for (let i = 0; i < F * 2; i++) W[i] *= dec;
        }
      } else if (mode === 'probe') {
        if (P.arm === 'chaotic_probe') {
          if (probeIdx % 4 === 0) {
            czx = 3.99 * czx * (1 - czx);
            czy = 3.99 * czy * (1 - czy);
            chaosU = [P.probeAmp * (2 * czx - 1), P.probeAmp * (2 * czy - 1)];
          }
          u = [chaosU[0] - 1.5 * vm[0], chaosU[1] - 1.5 * vm[1]];
          const nrm = Math.hypot(u[0], u[1]);
          if (nrm > U_MAX) { u[0] *= U_MAX / nrm; u[1] *= U_MAX / nrm; }
        } else {
          const leg = Math.min(3, Math.floor(probeIdx / legLen));
          const inLeg = probeIdx - leg * legLen;
          if (inLeg === 0) {
            probeLegStartV = [vm[0], vm[1]];
            probeLegU = [0, 0]; probeLegFb = [0, 0]; probeLegP = [0, 0]; probeLegN = 0;
          }
          const dirs = [[1, 0], [-1, 0], [0, 1], [0, -1]];
          u = [P.probeAmp * dirs[leg][0] - 1.5 * vm[0], P.probeAmp * dirs[leg][1] - 1.5 * vm[1]];
          const nrm = Math.hypot(u[0], u[1]);
          if (nrm > U_MAX) { u[0] *= U_MAX / nrm; u[1] *= U_MAX / nrm; }
        }
      } else {
        const uDesX = m * (ad[0] - lam * ev[0]) - K * s[0];
        const uDesY = m * (ad[1] - lam * ev[1]) - K * s[1];
        const uNetX = uDesX - wHat[0] + aAvoid[0];
        const uNetY = uDesY - wHat[1] + aAvoid[1];
        u = invertB(active.B, uNetX, uNetY, 0.08);
        if (P.arm === 'single_fast' && P.dither > 0) {
          u[0] += P.dither * Rd.gauss();
          u[1] += P.dither * Rd.gauss();
          const nrm = Math.hypot(u[0], u[1]);
          if (nrm > U_MAX) { u[0] *= U_MAX / nrm; u[1] *= U_MAX / nrm; }
        }
      }

      // --- World Physics Step ---
      const hasGusts = P.gusts && (kind === 'wind' || kind === 'flipped');
      if (hasGusts) {
        if (gustT <= 0 && Rg.u() < dt / P.gustInterval) {
          const ga = Rg.u() * 6.2831853, gA = P.gustAmp * (1 + Rg.u());
          gust = [gA * Math.cos(ga), gA * Math.sin(ga)];
          gustT = P.gustDur;
        }
        if (gustT > 0) { gustT -= dt; gustCooldown = 0.5; }
        else { gust = [0, 0]; if (gustCooldown > 0) gustCooldown = Math.max(0, gustCooldown - dt); }
      } else {
        gust = [0, 0]; gustT = 0; gustCooldown = 0;
      }

      const wt = trueWind(p[0], p[1]);
      let fc = [0, 0]; touching = false;
      if (kind === 'rocks') {
        for (let i = 0; i < rocks.length; i++) {
          const dx = p[0] - rocks[i][0], dy = p[1] - rocks[i][1];
          const d = Math.hypot(dx, dy), pen = P.rockR + P.agentR - d;
          if (pen > 0 && d > 1e-9) {
            const nx = dx / d, ny = dy / d, vn = v[0] * nx + v[1] * ny;
            const f = P.kc * pen - P.bc * Math.min(0, vn);
            fc[0] += f * nx; fc[1] += f * ny;
            touching = true;
          }
        }
      }
      let fw = [0, 0];
      const rad = Math.hypot(p[0], p[1]);
      if (rad > WALL_R) {
        const nx = p[0] / rad, ny = p[1] / rad, vr = v[0] * nx + v[1] * ny;
        const f = WALL_K * (rad - WALL_R) + WALL_B * vr;
        if (f > 0) { fw[0] = -f * nx; fw[1] = -f * ny; }
      }

      const bSign = trueBSign();
      const axTrue = bSign * u[0] + wt[0] + gust[0] + fc[0] + fw[0];
      const ayTrue = bSign * u[1] + wt[1] + gust[1] + fc[1] + fw[1];
      v[0] += dt * axTrue / m;
      v[1] += dt * ayTrue / m;
      p[0] += dt * v[0];
      p[1] += dt * v[1];
      // Hard safety clamp at rad = 2.35 so no arm can ever numerically escape
      const rad2 = Math.hypot(p[0], p[1]);
      if (rad2 > 2.35) {
        const sc = 2.35 / rad2;
        p[0] *= sc; p[1] *= sc;
        v[0] *= 0.5; v[1] *= 0.5;
      }
      fb = fc;
      fwall = fw;

      // Zero-phase matched EMA update using post-step velocity observation
      const vmPost = [v[0] + P.noise * Rn.gauss(), v[1] + P.noise * Rn.gauss()];
      const aObsX = (vmPost[0] - prevVm[0]) / dt;
      const aObsY = (vmPost[1] - prevVm[1]) / dt;
      prevVm = vmPost;

      af[0]  += alphaF * (aObsX - af[0]);       af[1]  += alphaF * (aObsY - af[1]);
      uf[0]  += alphaF * (u[0] - uf[0]);        uf[1]  += alphaF * (u[1] - uf[1]);
      fbf[0] += alphaF * (fb[0] - fbf[0]);      fbf[1] += alphaF * (fb[1] - fbf[1]);
      fwf[0] += alphaF * (fwall[0] - fwf[0]);   fwf[1] += alphaF * (fwall[1] - fwf[1]);
      wf[0]  += alphaF * (wHat[0] - wf[0]);     wf[1]  += alphaF * (wHat[1] - wf[1]);
      svfWarm++;

      // Zero-phase dynamics residual
      const dynAx = af[0] - fbf[0] - fwf[0];
      const dynAy = af[1] - fbf[1] - fwf[1];
      const predAx = active.B[0] * uf[0] + active.B[1] * uf[1] + wf[0];
      const predAy = active.B[2] * uf[0] + active.B[3] * uf[1] + wf[1];
      const resX = dynAx - predAx;
      const resY = dynAy - predAy;

      if (svfWarm >= 15) {
        recentBuf.push({ ux: uf[0], uy: uf[1], ax: dynAx, ay: dynAy, px: pm[0], py: pm[1] });
        if (recentBuf.length > P.probeSteps) recentBuf.shift();
      }

      // --- Post-step Learning, Probing, and Confusion Updates ---
      if (P.arm !== 'stage6_fixed') {
        if (mode === 'probe') {
          if (P.arm === 'chaotic_probe') {
            if (probeIdx >= 6) {
              chaoticSamples.push({ ux: uf[0], uy: uf[1], ax: dynAx, ay: dynAy, px: pm[0], py: pm[1] });
            }
            probeIdx++;
            if (probeIdx >= P.probeSteps) {
              const fitRes = fitBAndOffset(chaoticSamples);
              let mx = pm[0], my = pm[1];
              if (chaoticSamples.length) {
                mx = chaoticSamples.reduce((a, s) => a + s.px, 0) / chaoticSamples.length;
                my = chaoticSamples.reduce((a, s) => a + s.py, 0) / chaoticSamples.length;
              }
              const { bestIdx, bestRmse } = scoreArchiveOnFit(fitRes, mx, my, justFailedId);
              if (bestIdx >= 0 && bestRmse < P.recallThresh) {
                active = cloneModel(archive[bestIdx]);
                archive[bestIdx].uses++;
                active.uses = archive[bestIdx].uses;
                fastTimer = 0.8;
                recalls++;
              } else {
                spawnFresh(fitRes);
              }
              mode = 'exploit';
              resetDetector();
            }
          } else {
            probeLegU[0] += u[0]; probeLegU[1] += u[1];
            probeLegFb[0] += fb[0] + fwall[0]; probeLegFb[1] += fb[1] + fwall[1];
            probeLegP[0] += pm[0]; probeLegP[1] += pm[1];
            probeLegN++;
            probeIdx++;
            if (probeIdx > 0 && probeIdx % legLen === 0 && probeLegs.length < 4) {
              const Tleg = legLen * dt;
              const axMean = (vmPost[0] - probeLegStartV[0]) / Tleg - probeLegFb[0] / probeLegN;
              const ayMean = (vmPost[1] - probeLegStartV[1]) / Tleg - probeLegFb[1] / probeLegN;
              probeLegs.push({
                ux: probeLegU[0] / probeLegN,
                uy: probeLegU[1] / probeLegN,
                ax: axMean,
                ay: ayMean,
                px: probeLegP[0] / probeLegN,
                py: probeLegP[1] / probeLegN,
              });
              if (probeLegs.length === 4) {
                const dux0 = probeLegs[0].ux - probeLegs[1].ux, duy0 = probeLegs[0].uy - probeLegs[1].uy;
                const dux1 = probeLegs[2].ux - probeLegs[3].ux, duy1 = probeLegs[2].uy - probeLegs[3].uy;
                const dax0 = probeLegs[0].ax - probeLegs[1].ax, day0 = probeLegs[0].ay - probeLegs[1].ay;
                const dax1 = probeLegs[2].ax - probeLegs[3].ax, day1 = probeLegs[2].ay - probeLegs[3].ay;
                const detU = dux0 * duy1 - dux1 * duy0;
                let fitRes;
                if (Math.abs(detU) > 1e-4) {
                  const clampB = val => Math.max(-1.6, Math.min(1.6, val));
                  const b00 = clampB((dax0 * duy1 - dax1 * duy0) / detU);
                  const b01 = clampB((dux0 * dax1 - dux1 * dax0) / detU);
                  const b10 = clampB((day0 * duy1 - day1 * duy0) / detU);
                  const b11 = clampB((dux0 * day1 - dux1 * day0) / detU);
                  let wx = 0, wy = 0;
                  for (let j = 0; j < 4; j++) {
                    wx += probeLegs[j].ax - (b00 * probeLegs[j].ux + b01 * probeLegs[j].uy);
                    wy += probeLegs[j].ay - (b10 * probeLegs[j].ux + b11 * probeLegs[j].uy);
                  }
                  fitRes = { B: [b00, b01, b10, b11], w: [wx / 4, wy / 4] };
                } else {
                  fitRes = fitBAndOffset(probeLegs);
                }

                if (P.arm === 'reset_only') {
                  spawnFresh(fitRes);
                } else {
                  const mx = 0.25 * (probeLegs[0].px + probeLegs[1].px + probeLegs[2].px + probeLegs[3].px);
                  const my = 0.25 * (probeLegs[0].py + probeLegs[1].py + probeLegs[2].py + probeLegs[3].py);
                  const { bestIdx, bestRmse } = scoreArchiveOnFit(fitRes, mx, my, justFailedId);
                  if (bestIdx >= 0 && bestRmse < P.recallThresh) {
                    active = cloneModel(archive[bestIdx]);
                    archive[bestIdx].uses++;
                    active.uses = archive[bestIdx].uses;
                    fastTimer = 0.8;
                    recalls++;
                  } else {
                    spawnFresh(fitRes);
                  }
                }
                mode = 'exploit';
                resetDetector();
              }
            }
          }
        } else {
          // Exploit mode updates
          active.age += dt;
          if (fastTimer > 0) fastTimer = Math.max(0, fastTimer - dt);
          const isConsolidated = active.age >= P.minConsolidate && fastTimer <= 0;
          const lrScale = (P.arm === 'single_fast' || P.arm === 'oracle') ? 1.0 : (isConsolidated ? P.exploitScale : 1.0);
          const gammaB = Math.max(0.002, 1.0 - P.rlsLam);

          if (svfWarm >= 15 && !touching) {
            if (P.arm === 'single_fast') {
              nlmsUpdateB(active, uf[0], uf[1], resX, resY, gammaB);
            } else if (P.arm === 'passive_bank') {
              if (!isConsolidated) nlmsUpdateB(active, uf[0], uf[1], resX, resY, gammaB);
            }
            // Oracle knows regime B; probe arms rely on probe-identified B (protected during Exploit)

            const gW = P.GammaW * lrScale;
            const leakW = P.arm === 'single_fast' ? Math.max(P.sigmaW, 0.10 * gammaB / 0.04) : P.sigmaW * lrScale;
            let rxC = resX, ryC = resY;
            const rn = Math.hypot(rxC, ryC);
            if (rn > 3.5) { rxC *= 3.5 / rn; ryC *= 3.5 / rn; }
            const W = active.W;
            for (let k = 0; k < nAct; k++) {
              const idx2 = tmpIdx[k] << 1, pv = tmpVal[k];
              W[idx2]     += dt * (gW * pv * rxC - leakW * W[idx2]);
              W[idx2 + 1] += dt * (gW * pv * ryC - leakW * W[idx2 + 1]);
            }
          }

          // Localized rock-avoidance field A (spatial RBFs only, excluding global bias F-1)
          const A = active.A;
          if (touching) {
            for (let k = 0; k < nAct - 1; k++) {
              const idx2 = tmpIdx[k] << 1, pv = tmpVal[k];
              A[idx2]     += dt * (P.GammaA * pv * fb[0]);
              A[idx2 + 1] += dt * (P.GammaA * pv * fb[1]);
            }
          } else {
            // Gentle pullback on active local RBFs so avoidance hugs the rock tightly without drifting
            const pull = P.arm === 'single_fast' ? 1.8 : 0.45 * lrScale;
            const decA = P.arm === 'single_fast' ? Math.max(0.03, 0.08 * gammaB / 0.04) : 0.01 * lrScale;
            for (let k = 0; k < nAct - 1; k++) {
              const idx2 = tmpIdx[k] << 1, pv = tmpVal[k];
              A[idx2]     += dt * (-pull * pv * s[0] - decA * A[idx2]);
              A[idx2 + 1] += dt * (-pull * pv * s[1] - decA * A[idx2 + 1]);
            }
          }

          // Confusion accumulator (Step 2)
          if (P.arm === 'reset_only' || P.arm === 'passive_bank' || P.arm === 'full_loop' || P.arm === 'chaotic_probe') {
            if (svfWarm >= 15 && fastTimer <= 0) {
              const fired = updateCusum(resX, resY);
              if (fired) {
                alarms++;
                if ((gustT > 0 || gustCooldown > 0) && periodAge > 5.0) gustAlarms++;
                justFailedId = active.id;
                if (P.arm === 'passive_bank') {
                  archiveCurrent();
                  const { bestIdx, bestRmse } = scoreArchiveOnSamples(recentBuf, justFailedId);
                  if (bestIdx >= 0 && bestRmse < P.recallThresh) {
                    active = cloneModel(archive[bestIdx]);
                    archive[bestIdx].uses++;
                    active.uses = archive[bestIdx].uses;
                    fastTimer = 0;
                    recalls++;
                  } else {
                    spawnFresh(null);
                  }
                  resetDetector();
                } else if (P.arm === 'reset_only') {
                  mode = 'probe';
                  probeIdx = 0; probeLegs = [];
                  resetDetector();
                } else if (P.arm === 'full_loop') {
                  archiveCurrent();
                  mode = 'probe';
                  probeIdx = 0; probeLegs = [];
                  resetDetector();
                } else if (P.arm === 'chaotic_probe') {
                  archiveCurrent();
                  mode = 'probe';
                  probeIdx = 0; chaoticSamples = [];
                  resetDetector();
                }
              }
            }
          }
        }
      }

      t += dt;
      periodAge += dt;
      const err = Math.hypot(p[0] - pd[0], p[1] - pd[1]);
      lastCost = err + (touching ? P.touchCost : 0);
      return lastCost;
    }

    reset(seed);
    return {
      P, step, reset, setRegime, nextRegime, target, trueWind,
      rocks: () => rocks, KINDS,
      get t() { return t; },
      get p() { return p; },
      get kind() { return kind; },
      get sched() { return sched; },
      get periodIdx() { return periodIdx; },
      get touching() { return touching; },
      get gust() { return gust; },
      get gustActive() { return gustT > 0; },
      get cost() { return lastCost; },
      get err() { const { pd } = target(t); return Math.hypot(p[0] - pd[0], p[1] - pd[1]); },
      get duration() { return sched[sched.length - 1].end; },
      get mode() { return mode; },
      get cusumS() { return cusumS; },
      get B() { return active.B; },
      get archiveSize() { return archive.length; },
      get activeId() { return active.id; },
      get alarms() { return alarms; },
      get recalls() { return recalls; },
      get spawns() { return spawns; },
      get gustAlarms() { return gustAlarms; },
    };
  }

  const api = { create, DEFAULTS, dt, KINDS, F };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.DynamicsLoopModel = api;
})(typeof window !== 'undefined' ? window : globalThis);
