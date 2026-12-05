// Stage 1 runner: tunes 4 detectors on seeds 101-110, evaluates once on seeds 1-30.
// Usage: node tools/stage1.js tune  -> site/data/stage1_tuning.json
//        node tools/stage1.js eval  -> site/data/stage1.json
const fs = require('fs');
const path = require('path');
const M = require('../site/sims/detector_model.js');

const TUNE = Array.from({ length: 10 }, (_, i) => i + 101);
const EVAL = Array.from({ length: 30 }, (_, i) => i + 1);
const mean = x => x.reduce((a, b) => a + b, 0) / x.length;
const sd = x => { const m = mean(x); return Math.sqrt(x.reduce((a, b) => a + (b - m) ** 2, 0) / Math.max(1, x.length - 1)); };
const ci = x => { const m = mean(x), h = 2.045 * sd(x) / Math.sqrt(x.length); return { mean: +m.toFixed(4), lo: +(m - h).toFixed(4), hi: +(m + h).toFixed(4) }; };

const DETECT_WINDOW = 40; // pre-registered: true positive if alarm fires within 40 steps after shift

function run(seed, prm) {
  const sim = M.create(seed, prm);
  for (let i = 0; i < sim.P.nSteps; i++) sim.step();
  const shifts = sim.shifts; // {t, from, to} with t < nSteps
  const alarms = sim.alarms; // {t, inGust, reg}

  let tp = 0, hiToLoTotal = 0, hiToLoHit = 0;
  const delays = [];
  const usedAlarm = new Set();

  for (const sh of shifts) {
    const isHiToLo = M.REGIMES[sh.from].sd > M.REGIMES[sh.to].sd;
    if (isHiToLo) hiToLoTotal++;
    let found = -1;
    for (let j = 0; j < alarms.length; j++) {
      if (usedAlarm.has(j)) continue;
      const d = alarms[j].t - sh.t;
      if (d >= 0 && d <= DETECT_WINDOW) { found = j; break; }
    }
    if (found >= 0) {
      usedAlarm.add(found);
      tp++;
      delays.push(alarms[found].t - sh.t);
      if (isHiToLo) hiToLoHit++;
    } else {
      delays.push(DETECT_WINDOW);
    }
  }
  const fp = alarms.length - usedAlarm.size;
  const gustFp = alarms.filter((a, j) => !usedAlarm.has(j) && a.inGust).length;
  const prec = alarms.length ? tp / alarms.length : 0;
  const rec = shifts.length ? tp / shifts.length : 1;
  const f1 = (prec + rec) ? 2 * prec * rec / (prec + rec) : 0;
  return {
    f1,
    prec,
    rec,
    hiToLoRec: hiToLoTotal ? hiToLoHit / hiToLoTotal : 1,
    delay: mean(delays),
    faPer1k: fp / (sim.P.nSteps / 1000),
    gustFaPer1k: gustFp / (sim.P.nSteps / 1000),
    nShifts: shifts.length,
    nAlarms: alarms.length,
  };
}

// Equal 4-value tuning grids per detector
const GRIDS = {
  raw:       [3.0, 4.5, 6.0, 8.0],
  ema:       [1.2, 1.6, 2.0, 2.5],
  std_cusum: [6.0, 10.0, 16.0, 24.0],
  sym_cusum: [10.0, 16.0, 24.0, 34.0],
};

const mode = process.argv[2];
if (mode === 'tune') {
  const out = { generated: new Date().toISOString().slice(0, 10) };
  for (const [det, vals] of Object.entries(GRIDS)) {
    let best = null;
    const grid = vals.map(v => {
      const rs = TUNE.map(s => run(s, { detector: det, thresh: v }));
      const f1 = mean(rs.map(r => r.f1));
      const fa = mean(rs.map(r => r.faPer1k));
      const rec = mean(rs.map(r => r.rec));
      const h2l = mean(rs.map(r => r.hiToLoRec));
      const dly = mean(rs.map(r => r.delay));
      // Pre-registered: maximize F1 (preferring fa <= 2.0/1k where achievable)
      const score = f1 - (fa > 2.0 ? 0.05 * (fa - 2.0) : 0);
      if (!best || score > best.score) best = { v, score, f1, fa };
      return { thresh: v, f1: +f1.toFixed(4), rec: +rec.toFixed(4), hiToLoRec: +h2l.toFixed(4), delay: +dly.toFixed(2), faPer1k: +fa.toFixed(3) };
    });
    out[det] = { best: best.v, grid };
  }
  const dest = path.join(__dirname, '..', 'site', 'data', 'stage1_tuning.json');
  fs.writeFileSync(dest, JSON.stringify(out, null, 2));
  console.log(JSON.stringify(out, null, 2));
} else if (mode === 'eval') {
  const T = require('../site/data/stage1_tuning.json');
  const res = {};
  for (const det of Object.keys(GRIDS)) {
    res[det] = EVAL.map(s => run(s, { detector: det, thresh: T[det].best }));
  }
  const summ = {};
  for (const det of Object.keys(GRIDS)) {
    summ[det] = {
      thresh: T[det].best,
      f1: ci(res[det].map(r => r.f1)),
      rec: ci(res[det].map(r => r.rec)),
      hiToLoRec: ci(res[det].map(r => r.hiToLoRec)),
      delay: ci(res[det].map(r => r.delay)),
      faPer1k: ci(res[det].map(r => r.faPer1k)),
      gustFaPer1k: ci(res[det].map(r => r.gustFaPer1k)),
    };
  }
  const diff = (a, b, fn) => ci(res[a].map((r, i) => fn(r) - fn(res[b][i])));
  const vsRaw = diff('sym_cusum', 'raw', r => r.f1);
  const vsEma = diff('sym_cusum', 'ema', r => r.f1);
  const vsStd = diff('sym_cusum', 'std_cusum', r => r.f1);
  const s = summ.sym_cusum;
  const pass = s.f1.mean >= 0.85 && s.rec.mean >= 0.90 && s.hiToLoRec.mean >= 0.90 && s.faPer1k.mean <= 2.0 && vsRaw.lo > 0 && vsStd.lo > 0;
  const kill = !(vsStd.lo > 0) || !(vsEma.lo > 0) || s.faPer1k.mean > 2.0;
  const out = {
    generated: new Date().toISOString().slice(0, 10),
    tuning: T,
    summ,
    paired: { sym_vs_raw_f1: vsRaw, sym_vs_ema_f1: vsEma, sym_vs_std_f1: vsStd },
    verdict: { pass, kill },
  };
  const dest = path.join(__dirname, '..', 'site', 'data', 'stage1.json');
  fs.writeFileSync(dest, JSON.stringify(out, null, 2));
  for (const [k, v] of Object.entries(summ)) {
    console.log(`${k.padEnd(10)} thr=${String(v.thresh).padEnd(4)} F1=${v.f1.mean} [${v.f1.lo},${v.f1.hi}] rec=${v.rec.mean} h2l=${v.hiToLoRec.mean} dly=${v.delay.mean} fa/1k=${v.faPer1k.mean}`);
  }
  console.log('paired:', JSON.stringify(out.paired));
  console.log('verdict:', JSON.stringify(out.verdict));
} else {
  console.log('usage: node tools/stage1.js tune|eval');
}
