// Stage 2 (World A) runner: tunes 5 arms on seeds 101-110, evaluates once on seeds 1-30.
// Usage: node tools/stage2.js tune  -> site/data/stage2_tuning.json
//        node tools/stage2.js eval  -> site/data/stage2.json
const fs = require('fs');
const path = require('path');
const M = require('../site/sims/forage_loop_model.js');

const TUNE = Array.from({ length: 10 }, (_, i) => i + 101);
const EVAL = Array.from({ length: 30 }, (_, i) => i + 1);
const mean = x => x.reduce((a, b) => a + b, 0) / x.length;
const sd = x => { const m = mean(x); return Math.sqrt(x.reduce((a, b) => a + (b - m) ** 2, 0) / Math.max(1, x.length - 1)); };
const ci = x => { const m = mean(x), h = 2.045 * sd(x) / Math.sqrt(x.length); return { mean: +m.toFixed(4), lo: +(m - h).toFixed(4), hi: +(m + h).toFixed(4) }; };

function run(seed, prm) {
  const sim = M.create(seed, prm);
  const N = Math.round(sim.duration / M.dt);
  const per = Array.from({ length: sim.P.nSeasons }, (_, k) => ({ season: sim.sched[k], first60: 0, last60: 0, total: 0 }));

  for (let i = 0; i < N; i++) {
    const k = sim.seasonIdx;
    const tIn = sim.t - k * sim.P.seasonLen;
    const ate = sim.step();
    if (ate) {
      per[k].total++;
      if (tIn < 60) per[k].first60++;
      if (tIn >= sim.P.seasonLen - 60) per[k].last60++;
    }
  }

  // Primary measure: food per minute in first 60 s of RETURNING seasons (previously seen)
  const seen = new Set();
  const retRates = [];
  const steadyRates = [];
  for (let k = 0; k < per.length; k++) {
    steadyRates.push(per[k].last60); // last 60 s = per minute
    if (seen.has(per[k].season)) retRates.push(per[k].first60); // first 60 s = per minute
    seen.add(per[k].season);
  }

  return {
    overallPerMin: sim.intake / (sim.duration / 60),
    returnIntake: mean(retRates),
    steadyIntake: mean(steadyRates),
    starveFrac: sim.starveT / sim.duration,
    alarms: sim.alarms,
    recalls: sim.recalls,
    blightAlarms: sim.blightAlarms,
  };
}

// Pre-registered equal 4-value tuning grids
const GRIDS = {
  single_fast:  { param: 'alpha',  vals: [0.15, 0.25, 0.40, 0.60] },
  reset_only:   { param: 'cusumH', vals: [2.0, 3.0, 4.5, 6.5] },
  passive_bank: { param: 'cusumH', vals: [2.0, 3.0, 4.5, 6.5] },
  full_loop:    { param: 'cusumH', vals: [2.0, 3.0, 4.5, 6.5] },
};

const mode = process.argv[2];
if (mode === 'tune') {
  const out = { generated: new Date().toISOString().slice(0, 10) };
  for (const [arm, { param, vals }] of Object.entries(GRIDS)) {
    let best = null;
    const grid = vals.map(v => {
      const rs = TUNE.map(s => run(s, { arm, [param]: v }));
      const overall = mean(rs.map(r => r.overallPerMin));
      const ret = mean(rs.map(r => r.returnIntake));
      const steady = mean(rs.map(r => r.steadyIntake));
      const starve = mean(rs.map(r => r.starveFrac));
      const ba = mean(rs.map(r => r.blightAlarms));
      if (!best || overall > best.overall) best = { v, overall };
      return { [param]: v, overallPerMin: +overall.toFixed(3), returnIntake: +ret.toFixed(3), steadyIntake: +steady.toFixed(3), starveFrac: +starve.toFixed(4), blightAlarms: +ba.toFixed(2) };
    });
    out[arm] = { param, best: best.v, grid };
  }
  const dest = path.join(__dirname, '..', 'site', 'data', 'stage2_tuning.json');
  fs.writeFileSync(dest, JSON.stringify(out, null, 2));
  console.log(JSON.stringify(out, null, 2));
} else if (mode === 'eval') {
  const T = require('../site/data/stage2_tuning.json');
  const arms = {
    single_fast:  { arm: 'single_fast',  alpha: T.single_fast.best },
    reset_only:   { arm: 'reset_only',   cusumH: T.reset_only.best },
    passive_bank: { arm: 'passive_bank', cusumH: T.passive_bank.best },
    full_loop:    { arm: 'full_loop',    cusumH: T.full_loop.best },
    oracle:       { arm: 'oracle',       alpha: T.single_fast.best },
  };
  const res = Object.fromEntries(Object.entries(arms).map(([nm, prm]) => [nm, EVAL.map(s => run(s, prm))]));
  const summ = Object.fromEntries(Object.keys(arms).map(nm => [nm, {
    overallPerMin: ci(res[nm].map(r => r.overallPerMin)),
    returnIntake:  ci(res[nm].map(r => r.returnIntake)),
    steadyIntake:  ci(res[nm].map(r => r.steadyIntake)),
    starveFrac:    ci(res[nm].map(r => r.starveFrac)),
    alarms:        +mean(res[nm].map(r => r.alarms)).toFixed(2),
    recalls:       +mean(res[nm].map(r => r.recalls)).toFixed(2),
    blightAlarms:  +mean(res[nm].map(r => r.blightAlarms)).toFixed(2),
  }]));
  const diff = (a, b, fn) => ci(res[a].map((r, i) => fn(r) - fn(res[b][i])));
  const paired = {
    full_vs_single_ret:  diff('full_loop', 'single_fast',  r => r.returnIntake),
    full_vs_passive_ret: diff('full_loop', 'passive_bank', r => r.returnIntake),
    full_vs_reset_ret:   diff('full_loop', 'reset_only',   r => r.returnIntake),
    reset_vs_single_ret: diff('reset_only', 'single_fast', r => r.returnIntake),
    oracle_vs_single_ret: diff('oracle', 'single_fast',    r => r.returnIntake),
    full_vs_single_steady: diff('full_loop', 'single_fast', r => r.steadyIntake),
    full_vs_single_starve: diff('full_loop', 'single_fast', r => r.starveFrac),
  };
  const gapFrac = paired.oracle_vs_single_ret.mean > 0 ? +(paired.full_vs_single_ret.mean / paired.oracle_vs_single_ret.mean).toFixed(3) : 0;
  const kill1 = !(paired.full_vs_single_ret.lo > 0);
  const kill2 = !(paired.full_vs_passive_ret.lo > 0);
  const kill3 = !(paired.full_vs_reset_ret.lo > 0);
  const kill4 = paired.full_vs_single_steady.hi < 0;
  const whiff = !kill1 && !kill2 && !kill3 && !kill4 && gapFrac >= 0.50 && !(paired.full_vs_single_starve.lo > 0);
  const out = { generated: new Date().toISOString().slice(0, 10), tuning: T, summ, paired, gapFrac, verdict: { whiff, kill1, kill2, kill3, kill4 } };
  const dest = path.join(__dirname, '..', 'site', 'data', 'stage2.json');
  fs.writeFileSync(dest, JSON.stringify(out, null, 2));
  for (const [nm, v] of Object.entries(summ)) {
    console.log(`${nm.padEnd(13)} ret=${v.returnIntake.mean} [${v.returnIntake.lo},${v.returnIntake.hi}] overall=${v.overallPerMin.mean} steady=${v.steadyIntake.mean} starve=${(v.starveFrac.mean*100).toFixed(1)}% alarms=${v.alarms} recalls=${v.recalls} blightFA=${v.blightAlarms}`);
  }
  console.log('paired:', JSON.stringify(paired));
  console.log('gapFrac:', gapFrac, 'verdict:', JSON.stringify(out.verdict));
} else {
  console.log('usage: node tools/stage2.js tune|eval');
}
