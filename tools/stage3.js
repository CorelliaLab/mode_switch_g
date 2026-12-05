#!/usr/bin/env node
// Stage 3 runner (World B: coupled dynamics with wind, rocks, gusts, and actuator-polarity flips).
//   node tools/stage3.js tune   -> tunes on seeds 101-110 (4-value equal grids), writes site/data/stage3_tuning.json
//   node tools/stage3.js eval   -> runs ONCE on held-out seeds 1-30 with frozen tuned params, writes site/data/stage3.json
const fs = require('fs');
const path = require('path');
const M = require('../site/sims/dynamics_loop_model.js');

const TUNE_SEEDS = Array.from({ length: 10 }, (_, i) => 101 + i);
const EVAL_SEEDS = Array.from({ length: 30 }, (_, i) => 1 + i);

const T95 = { 9: 2.262, 29: 2.045 };
function stats(arr) {
  const n = arr.length;
  const mean = arr.reduce((a, b) => a + b, 0) / n;
  const v = arr.reduce((a, x) => a + (x - mean) ** 2, 0) / Math.max(1, n - 1);
  const se = Math.sqrt(v / n), t = T95[n - 1] || 2.045;
  return { mean: +mean.toFixed(4), lo: +(mean - t * se).toFixed(4), hi: +(mean + t * se).toFixed(4) };
}
function paired(a, b) { return stats(a.map((x, i) => x - b[i])); }

function runEpisode(seed, params) {
  const sim = M.create(seed, params);
  const sched = sim.sched;
  const dur = sim.duration;
  const nSteps = Math.round(dur / M.dt);

  const seen = new Set();
  let curP = 0;
  let isReturn = false;

  let totalCost = 0, touchSteps = 0;
  let retCost = 0, retSteps = 0;
  let windSteadyCost = 0, windSteadySteps = 0;

  // Flip recovery time: seconds after entering 'flipped' until err < 0.2 sustained for 0.5 s
  const flipRecTimes = [];
  let inFlip = false, flipRecovered = false, flipGoodStreak = 0, flipLen = 0;

  for (let i = 0; i < nSteps; i++) {
    const t = sim.t;
    while (curP < sched.length - 1 && t >= sched[curP].end) {
      if (inFlip && !flipRecovered) flipRecTimes.push(flipLen);
      seen.add(sched[curP].kind);
      curP++;
      isReturn = seen.has(sched[curP].kind);
      inFlip = sched[curP].kind === 'flipped';
      flipRecovered = false;
      flipGoodStreak = 0;
      flipLen = sched[curP].end - sched[curP].start;
    }
    const c = sim.step();
    totalCost += c;
    if (sim.touching) touchSteps++;

    const pStart = sched[curP].start, pEnd = sched[curP].end;
    const elapsed = sim.t - pStart;
    if (isReturn && elapsed <= 15.0) {
      retCost += c; retSteps++;
    }
    if (sched[curP].kind === 'wind' && sim.t >= pEnd - 15.0) {
      windSteadyCost += c; windSteadySteps++;
    }
    if (inFlip && !flipRecovered) {
      if (sim.err < 0.2) {
        flipGoodStreak += M.dt;
        if (flipGoodStreak >= 0.5) {
          flipRecTimes.push(Math.max(0, elapsed - 0.5));
          flipRecovered = true;
        }
      } else {
        flipGoodStreak = 0;
      }
    }
  }
  if (inFlip && !flipRecovered) flipRecTimes.push(flipLen);

  return {
    overallCost: totalCost / nSteps,
    returnCost: retSteps ? retCost / retSteps : 0,
    windSteadyCost: windSteadySteps ? windSteadyCost / windSteadySteps : 0,
    touchFrac: touchSteps / nSteps,
    flipRecSec: flipRecTimes.length ? flipRecTimes.reduce((a, b) => a + b, 0) / flipRecTimes.length : 0,
    alarms: sim.alarms,
    recalls: sim.recalls,
    spawns: sim.spawns,
    gustAlarms: sim.gustAlarms,
  };
}

const RLS_GRID = [0.85, 0.91, 0.955, 0.985];
const CUSUM_GRID = [18, 30, 45, 70];

function tune() {
  const out = { generated: new Date().toISOString().slice(0, 10) };

  // 1. single_fast
  const sfRows = RLS_GRID.map(rlsLam => {
    const rs = TUNE_SEEDS.map(s => runEpisode(s, { arm: 'single_fast', rlsLam }));
    return {
      rlsLam,
      overallCost: +(rs.reduce((a, r) => a + r.overallCost, 0) / rs.length).toFixed(4),
      returnCost: +(rs.reduce((a, r) => a + r.returnCost, 0) / rs.length).toFixed(4),
      windSteadyCost: +(rs.reduce((a, r) => a + r.windSteadyCost, 0) / rs.length).toFixed(4),
      touchFrac: +(rs.reduce((a, r) => a + r.touchFrac, 0) / rs.length).toFixed(4),
      flipRecSec: +(rs.reduce((a, r) => a + r.flipRecSec, 0) / rs.length).toFixed(2),
    };
  });
  sfRows.sort((a, b) => a.overallCost - b.overallCost);
  out.single_fast = { param: 'rlsLam', best: sfRows[0].rlsLam, grid: RLS_GRID.map(v => sfRows.find(r => r.rlsLam === v)) };
  console.log('single_fast tune:', JSON.stringify(out.single_fast));

  // 2. reset_only, passive_bank, full_loop
  for (const arm of ['reset_only', 'passive_bank', 'full_loop']) {
    const rows = CUSUM_GRID.map(cusumH => {
      const rs = TUNE_SEEDS.map(s => runEpisode(s, { arm, cusumH }));
      return {
        cusumH,
        overallCost: +(rs.reduce((a, r) => a + r.overallCost, 0) / rs.length).toFixed(4),
        returnCost: +(rs.reduce((a, r) => a + r.returnCost, 0) / rs.length).toFixed(4),
        windSteadyCost: +(rs.reduce((a, r) => a + r.windSteadyCost, 0) / rs.length).toFixed(4),
        touchFrac: +(rs.reduce((a, r) => a + r.touchFrac, 0) / rs.length).toFixed(4),
        flipRecSec: +(rs.reduce((a, r) => a + r.flipRecSec, 0) / rs.length).toFixed(2),
        alarms: +(rs.reduce((a, r) => a + r.alarms, 0) / rs.length).toFixed(1),
        recalls: +(rs.reduce((a, r) => a + r.recalls, 0) / rs.length).toFixed(1),
        gustAlarms: +(rs.reduce((a, r) => a + r.gustAlarms, 0) / rs.length).toFixed(1),
      };
    });
    const bestRow = [...rows].sort((a, b) => a.overallCost - b.overallCost)[0];
    out[arm] = { param: 'cusumH', best: bestRow.cusumH, grid: rows };
    console.log(`${arm} tune:`, JSON.stringify(out[arm]));
  }

  // Also print stage6_fixed, oracle, and chaotic_probe on tuning seeds for sanity check
  const s6 = TUNE_SEEDS.map(s => runEpisode(s, { arm: 'stage6_fixed' }));
  const orc = TUNE_SEEDS.map(s => runEpisode(s, { arm: 'oracle', rlsLam: out.single_fast.best }));
  const ch = TUNE_SEEDS.map(s => runEpisode(s, { arm: 'chaotic_probe', cusumH: out.full_loop.best }));
  const avg = (arr, k) => +(arr.reduce((a, r) => a + r[k], 0) / arr.length).toFixed(4);
  console.log('stage6_fixed tune sanity:', { overall: avg(s6, 'overallCost'), ret: avg(s6, 'returnCost'), flipRec: avg(s6, 'flipRecSec') });
  console.log('oracle tune sanity:', { overall: avg(orc, 'overallCost'), ret: avg(orc, 'returnCost'), windSteady: avg(orc, 'windSteadyCost'), flipRec: avg(orc, 'flipRecSec') });
  console.log('chaotic_probe tune sanity:', { overall: avg(ch, 'overallCost'), ret: avg(ch, 'returnCost'), recalls: avg(ch, 'recalls'), flipRec: avg(ch, 'flipRecSec') });

  const dest = path.join(__dirname, '..', 'site', 'data', 'stage3_tuning.json');
  fs.writeFileSync(dest, JSON.stringify(out, null, 2) + '\n');
  console.log('wrote', dest);
}

function evaluate() {
  const tunePath = path.join(__dirname, '..', 'site', 'data', 'stage3_tuning.json');
  const tuned = JSON.parse(fs.readFileSync(tunePath, 'utf8'));
  const configs = {
    stage6_fixed:  { arm: 'stage6_fixed' },
    single_fast:   { arm: 'single_fast', rlsLam: tuned.single_fast.best },
    reset_only:    { arm: 'reset_only', cusumH: tuned.reset_only.best },
    passive_bank:  { arm: 'passive_bank', cusumH: tuned.passive_bank.best },
    full_loop:     { arm: 'full_loop', cusumH: tuned.full_loop.best },
    oracle:        { arm: 'oracle', rlsLam: tuned.single_fast.best },
    chaotic_probe: { arm: 'chaotic_probe', cusumH: tuned.full_loop.best },
  };
  const perSeed = {};
  const summ = {};
  for (const [k, cfg] of Object.entries(configs)) {
    const rs = EVAL_SEEDS.map(s => runEpisode(s, cfg));
    perSeed[k] = rs;
    summ[k] = {
      overallCost: stats(rs.map(r => r.overallCost)),
      returnCost: stats(rs.map(r => r.returnCost)),
      windSteadyCost: stats(rs.map(r => r.windSteadyCost)),
      touchFrac: stats(rs.map(r => r.touchFrac)),
      flipRecSec: stats(rs.map(r => r.flipRecSec)),
      alarms: +(rs.reduce((a, r) => a + r.alarms, 0) / rs.length).toFixed(2),
      recalls: +(rs.reduce((a, r) => a + r.recalls, 0) / rs.length).toFixed(2),
      spawns: +(rs.reduce((a, r) => a + r.spawns, 0) / rs.length).toFixed(2),
      gustAlarms: +(rs.reduce((a, r) => a + r.gustAlarms, 0) / rs.length).toFixed(2),
    };
  }
  const p = (a, b, field) => paired(perSeed[a].map(r => r[field]), perSeed[b].map(r => r[field]));
  // Note: lower cost is better, so positive (b - a) means a is better than b
  const pairedOut = {
    single_minus_full_ret:     p('single_fast', 'full_loop', 'returnCost'),
    passive_minus_full_ret:    p('passive_bank', 'full_loop', 'returnCost'),
    reset_minus_full_ret:      p('reset_only', 'full_loop', 'returnCost'),
    single_minus_oracle_ret:   p('single_fast', 'oracle', 'returnCost'),
    full_minus_single_steady:  p('full_loop', 'single_fast', 'windSteadyCost'),
    single_minus_full_overall: p('single_fast', 'full_loop', 'overallCost'),
    chaotic_minus_full_ret:    p('chaotic_probe', 'full_loop', 'returnCost'),
    single_minus_chaotic_ret:  p('single_fast', 'chaotic_probe', 'returnCost'),
  };
  const gap = summ.single_fast.returnCost.mean - summ.oracle.returnCost.mean;
  const gapFrac = gap > 0 ? +((summ.single_fast.returnCost.mean - summ.full_loop.returnCost.mean) / gap).toFixed(3) : 0;

  const verdict = {
    whiff:
      pairedOut.single_minus_full_ret.lo > 0 &&
      pairedOut.passive_minus_full_ret.lo > 0 &&
      pairedOut.reset_minus_full_ret.lo > 0 &&
      gapFrac >= 0.5 &&
      pairedOut.full_minus_single_steady.lo <= 0,
    kill1: pairedOut.single_minus_full_ret.lo <= 0,
    kill2: pairedOut.passive_minus_full_ret.lo <= 0,
    kill3: pairedOut.reset_minus_full_ret.lo <= 0,
    kill4: pairedOut.full_minus_single_steady.lo > 0,
  };

  const out = { generated: new Date().toISOString().slice(0, 10), tuning: tuned, summ, paired: pairedOut, gapFrac, verdict };
  const dest = path.join(__dirname, '..', 'site', 'data', 'stage3.json');
  fs.writeFileSync(dest, JSON.stringify(out, null, 2) + '\n');
  console.log(JSON.stringify({ summ, paired: pairedOut, gapFrac, verdict }, null, 2));
  console.log('wrote', dest);
}

const cmd = process.argv[2];
if (cmd === 'tune') tune();
else if (cmd === 'eval') evaluate();
else { console.error('Usage: node tools/stage3.js <tune|eval>'); process.exit(1); }
