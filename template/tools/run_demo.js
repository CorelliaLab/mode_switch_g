// Demo runner (replace with your own stage runners). Loads the page's own model in Node, so the page's numbers and the
// sliders come from the same code. Tuning seeds and evaluation seeds never overlap; every result has a 95% interval.
// Usage: node tools/run_demo.js   -> writes site/data/demo.json
const M = require('../site/sims/demo_model.js');
const fs = require('fs');
const EVAL = Array.from({ length: 30 }, (_, i) => i + 1);      // evaluation seeds
const mean = x => x.reduce((p, q) => p + q, 0) / x.length;
const sd = x => { const m = mean(x); return Math.sqrt(x.reduce((p, q) => p + (q - m) ** 2, 0) / (x.length - 1)); };
const ci = x => { const m = mean(x), h = 2.045 * sd(x) / Math.sqrt(x.length); return { mean: +m.toFixed(4), lo: +(m - h).toFixed(4), hi: +(m + h).toFixed(4) }; };
function run(seed, prm) { const s = M.create(seed, prm), n = Math.round(30 / M.dt); let acc = 0; for (let i = 0; i < n; i++) { const e = s.step(); if (i > n / 2) acc += e; } return acc / (n / 2); }
const none = EVAL.map(s => run(s, { learner: 'none' })), learn = EVAL.map(s => run(s, { learner: 'learn' }));
const out = { generated: new Date().toISOString().slice(0, 10), none: ci(none), learn: ci(learn), paired_diff: ci(learn.map((x, i) => x - none[i])) };
fs.mkdirSync(__dirname + '/../site/data', { recursive: true });
fs.writeFileSync(__dirname + '/../site/data/demo.json', JSON.stringify(out, null, 1));
console.log(JSON.stringify(out));
