// Stage 2 (World A) model: action-masked foraging with recurring seasons and 15 s transient blights.
// Directly extends five_fields Stage 5 (forage_model.js) to test the 5-step confusion-driven loop.
// Shared UMD module used by both site/sims/forage_loop.js and tools/stage2.js.
//
// Arms (P.arm):
//   'single_fast'  one belief table Q with tuned learning rate alpha, softmax choice (temp = 0.10)
//   'reset_only'   Bernoulli LLR CUSUM -> Probe mode (active sweep of other sites + high plasticity),
//                  resets single table; NO archive (drop-and-relearn)
//   'passive_bank' same CUSUM + archive of up to 4 frozen tables; switches to best archived table on
//                  recent window (or spawns fresh), NO triggered active probing (MBCD-style)
//   'full_loop'    Steps 1-5: same CUSUM -> archive consolidated old table -> Probe mode (prioritizing
//                  archived peak sites, instant recall on match or fast learn new table) -> Exploit
//   'oracle'       told the true season index at every step; dedicated table per season (upper bound)

(function (root) {
  function rng(seed) {
    let a = (seed >>> 0) || 1;
    const u = () => {
      a |= 0; a = (a + 0x6D2B79F5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
    return { u };
  }

  const dt = 0.05;
  const SITES = [[-0.6, -0.6], [0.6, -0.6], [0.6, 0.6], [-0.6, 0.6]];

  const DEFAULTS = {
    arm: 'full_loop',
    alpha: 0.25,          // base learning rate (tuned for single_fast & oracle)
    alphaInit: 0.45,      // learning rate while a fresh table is still consolidating
    alphaExploit: 0.03,   // low plasticity once consolidated (Step 1) so CUSUM sees lasting shifts
    alphaProbe: 0.60,     // high plasticity during triggered Probe mode (Step 3)
    sigma: 0.01,          // mild leak toward 0.5
    cusumH: 5.0,          // alarm threshold h (tuned for reset_only, passive_bank, full_loop)
    cusumDrift: 0.15,     // small drift margin
    minConsolidate: 8,    // visits before a table is consolidated & eligible to archive
    maxArchive: 4,
    recentWin: 8,         // recent visit window for passive_bank model scoring
    transients: true,
    seasonLen: 120,
    nSeasons: 20,
    speed: 0.5,
    visitTime: 2,
    drain: 0.05,
    foodGain: 0.25,
    temp: 0.10,
    travelCost: 0.10,
    pGood: 0.80,
    pBad: 0.20,
    blightRate: 1 / 60,
    blightLen: 15,
  };

  function create(seed = 1, params = {}) {
    const P = Object.assign({}, DEFAULTS, params);
    let Rw, Rn, Rc, Rb;
    let goods, sched, season, curSeasonIdx, t, pos, target, eating, eatT, h, intake, starveT;
    let blight, lastBlightT;
    // Learning & memory state
    let Q, activeVisits, mode, S, probeQueue, probeEvidence, probeCand;
    let archive; // array of { Q: Float64Array(4), peak: int }
    let oracleTables, recentVisits, activeSlot;
    let alarms, recalls, blightAlarms, lastSeasonChangeT;

    function reset(newSeed = seed) {
      seed = newSeed;
      Rw = rng(seed * 7 + 1);
      Rn = rng(seed * 7 + 2);
      Rc = rng(seed * 7 + 3);
      Rb = rng(seed * 7 + 4);

      // Permute 4 sites; 3 recurring seasons each have 1 distinct good site
      const perm = [0, 1, 2, 3];
      for (let i = 3; i > 0; i--) {
        const j = Math.floor(Rw.u() * (i + 1));
        [perm[i], perm[j]] = [perm[j], perm[i]];
      }
      goods = perm.slice(0, 3);
      sched = [];
      for (let k = 0; k < P.nSeasons; k++) {
        let c;
        do c = Math.floor(Rw.u() * 3); while (k && c === sched[k - 1]);
        sched.push(c);
      }

      curSeasonIdx = 0;
      season = sched[0];
      lastSeasonChangeT = 0;
      t = 0;
      pos = [0, 0];
      target = Math.floor(Rc.u() * 4);
      eating = false;
      eatT = 0;
      h = 1.0;
      intake = 0;
      starveT = 0;
      blight = new Float64Array(4);
      lastBlightT = -999;

      Q = new Float64Array(4).fill(0.5);
      activeVisits = 0;
      mode = 'exploit'; // 'exploit' | 'probe'
      S = 0;
      probeQueue = [];
      probeEvidence = [];
      probeCand = new Float64Array(4).fill(0.5);
      archive = [];
      oracleTables = Array.from({ length: 3 }, () => new Float64Array(4).fill(0.5));
      recentVisits = [];
      activeSlot = 0;
      alarms = 0;
      recalls = 0;
      blightAlarms = 0;
    }

    const pFood = i => (blight[i] > 0 ? 0 : (i === goods[season] ? P.pGood : P.pBad));
    const clipProb = p => Math.max(0.12, Math.min(0.88, p));

    function peakOf(tbl) {
      let best = 0;
      for (let i = 1; i < 4; i++) if (tbl[i] > tbl[best]) best = i;
      return best;
    }

    function activeQ() {
      return P.arm === 'oracle' ? oracleTables[season] : Q;
    }

    function chooseSoftmax(tbl) {
      const w = new Float64Array(4);
      let mx = -Infinity;
      for (let i = 0; i < 4; i++) {
        const d = Math.hypot(SITES[i][0] - pos[0], SITES[i][1] - pos[1]);
        w[i] = (tbl[i] - P.travelCost * d) / P.temp;
        if (w[i] > mx) mx = w[i];
      }
      let sum = 0;
      for (let i = 0; i < 4; i++) { w[i] = Math.exp(w[i] - mx); sum += w[i]; }
      let r = Rc.u() * sum;
      for (let i = 0; i < 4; i++) { r -= w[i]; if (r <= 0) return i; }
      return 3;
    }

    function archiveCurrent() {
      if (activeVisits < P.minConsolidate) return;
      const pk = peakOf(Q);
      // Only archive if table actually learned a clear preference (> 0.62)
      if (Q[pk] < 0.62) return;
      // Update existing archive entry with same peak (avoid duplicate slots for same season)
      const existing = archive.findIndex(a => a.peak === pk);
      if (existing >= 0) {
        archive[existing].Q = new Float64Array(Q);
        return;
      }
      if (archive.length < P.maxArchive) {
        archive.push({ Q: new Float64Array(Q), peak: pk });
      }
    }

    function logLik(tbl, visits) {
      let ll = 0;
      for (const v of visits) {
        const p = clipProb(tbl[v.site]);
        ll += v.r ? Math.log(p) : Math.log(1 - p);
      }
      return ll;
    }

    function recordAlarm() {
      alarms++;
      // Count as blight false alarm if a blight occurred within 20 s and no real season shift in last 25 s
      const anyBlightRecent = (t - lastBlightT <= 20) || blight.some(b => b > 0);
      if (anyBlightRecent && (t - lastSeasonChangeT > 25)) blightAlarms++;
    }

    function triggerSwitch(failedSite) {
      recordAlarm();
      S = 0;

      if (P.arm === 'reset_only') {
        // Drop-and-relearn: wipe single table, build active probe queue of other 3 sites (nearest first)
        Q.fill(0.5);
        activeVisits = 0;
        mode = 'probe';
        probeQueue = [0, 1, 2, 3]
          .filter(i => i !== failedSite)
          .sort((a, b) => Math.hypot(SITES[a][0] - pos[0], SITES[a][1] - pos[1]) - Math.hypot(SITES[b][0] - pos[0], SITES[b][1] - pos[1]));
        return;
      }

      if (P.arm === 'passive_bank') {
        // Archive current consolidated table, pick best archived table on recent visits (no probing!)
        archiveCurrent();
        let bestIdx = -1, bestLL = logLik(new Float64Array(4).fill(0.5), recentVisits) + 0.35;
        const failedPeak = peakOf(Q);
        for (let k = 0; k < archive.length; k++) {
          if (archive[k].peak === failedPeak) continue;
          const ll = logLik(archive[k].Q, recentVisits);
          if (ll > bestLL) { bestLL = ll; bestIdx = k; }
        }
        if (bestIdx >= 0) {
          Q = new Float64Array(archive[bestIdx].Q);
          activeSlot = bestIdx + 1;
          activeVisits = P.minConsolidate;
          recalls++;
        } else {
          Q = new Float64Array(4).fill(0.5);
          // Mark the failed site slightly lower so softmax naturally drifts away without active probing
          Q[failedSite] = 0.25;
          activeSlot = archive.length + 1;
          activeVisits = 0;
        }
        return;
      }

      if (P.arm === 'full_loop') {
        archiveCurrent();
        mode = 'probe';
        probeEvidence = [{ site: failedSite, r: 0 }];
        probeCand = new Float64Array(4).fill(0.5);
        probeCand[failedSite] = 0.25;
        // Prioritize peak sites of archived models first (excluding just-failed site), then remaining sites
        const archivedPeaks = archive.map(a => a.peak).filter(pk => pk !== failedSite);
        const uniqPeaks = [...new Set(archivedPeaks)];
        const rest = [0, 1, 2, 3].filter(i => i !== failedSite && !uniqPeaks.includes(i));
        const sortNear = arr => arr.sort((a, b) =>
          Math.hypot(SITES[a][0] - pos[0], SITES[a][1] - pos[1]) - Math.hypot(SITES[b][0] - pos[0], SITES[b][1] - pos[1]));
        probeQueue = [...sortNear(uniqPeaks), ...sortNear(rest)];
      }
    }

    function handleVisit(site, r) {
      recentVisits.push({ site, r });
      if (recentVisits.length > P.recentWin) recentVisits.shift();

      if (P.arm === 'oracle') {
        const T = oracleTables[season];
        T[site] += P.alpha * (r - T[site]) - P.sigma * (T[site] - 0.5);
        activeSlot = season + 1;
        return chooseSoftmax(T);
      }

      if (P.arm === 'single_fast') {
        Q[site] += P.alpha * (r - Q[site]) - P.sigma * (Q[site] - 0.5);
        return chooseSoftmax(Q);
      }

      // Probe mode handling for reset_only and full_loop
      if (mode === 'probe') {
        if (P.arm === 'reset_only') {
          Q[site] += P.alphaProbe * (r - Q[site]);
          activeVisits++;
          if (r === 1 || probeQueue.length === 0) {
            mode = 'exploit';
            S = 0;
            return chooseSoftmax(Q);
          }
          return probeQueue.shift();
        }
        if (P.arm === 'full_loop') {
          probeEvidence.push({ site, r });
          probeCand[site] += P.alphaProbe * (r - probeCand[site]);
          // Check for instant recall of an archived table matching a positive hit
          if (r === 1) {
            const matchIdx = archive.findIndex(a => a.peak === site);
            if (matchIdx >= 0) {
              Q = new Float64Array(archive[matchIdx].Q);
              // Gentle update with the confirming observation
              Q[site] += 0.15 * (r - Q[site]);
              activeSlot = matchIdx + 1;
              activeVisits = P.minConsolidate;
              mode = 'exploit';
              S = 0;
              recalls++;
              return chooseSoftmax(Q);
            }
            // Positive hit on a genuinely novel good site -> settle immediately into new table!
            Q = new Float64Array(probeCand);
            activeSlot = archive.length + 1;
            activeVisits = probeEvidence.length;
            mode = 'exploit';
            S = 0;
            return chooseSoftmax(Q);
          }
          if (probeQueue.length === 0) {
            // None of the probed sites yielded food (e.g. alarm triggered by a blight or unlucky 20% miss):
            // score all archived tables + candidate on probe evidence
            let bestIdx = -1, bestLL = logLik(probeCand, probeEvidence) - 0.1;
            for (let k = 0; k < archive.length; k++) {
              const ll = logLik(archive[k].Q, probeEvidence);
              if (ll > bestLL) { bestLL = ll; bestIdx = k; }
            }
            if (bestIdx >= 0) {
              Q = new Float64Array(archive[bestIdx].Q);
              activeSlot = bestIdx + 1;
              activeVisits = P.minConsolidate;
              recalls++;
            } else {
              Q = new Float64Array(probeCand);
              activeSlot = archive.length + 1;
              activeVisits = probeEvidence.length;
            }
            mode = 'exploit';
            S = 0;
            return chooseSoftmax(Q);
          }
          return probeQueue.shift();
        }
      }

      // Exploit mode for reset_only, passive_bank, full_loop:
      // Table is only "consolidated" once it has actually found a good site (prevents freezing in ignorance)
      const consolidated = activeVisits >= P.minConsolidate && Q[peakOf(Q)] >= 0.65;

      // 1. Update Bernoulli LLR CUSUM confusion score once consolidated
      if (consolidated) {
        const p0 = clipProb(Q[site]);
        const p1 = 1 - p0;
        const llr = r ? Math.log(p1 / p0) : Math.log((1 - p1) / (1 - p0));
        S = Math.max(0, S + llr - P.cusumDrift);
      }

      // 2. Check threshold BEFORE overwriting Q if alarm triggers (so archive saves clean pre-shift Q!)
      if (S > P.cusumH) {
        triggerSwitch(site);
        if (mode === 'probe' && probeQueue.length > 0) return probeQueue.shift();
        return chooseSoftmax(Q);
      }

      // 3. Exploit-mode update: fast while still finding the good site, low plasticity once consolidated (Step 1)
      const lr = consolidated ? P.alphaExploit : P.alphaInit;
      Q[site] += lr * (r - Q[site]) - (consolidated ? 0 : P.sigma * (Q[site] - 0.5));
      activeVisits++;
      return chooseSoftmax(Q);
    }

    function nextSeasonNow() {
      curSeasonIdx = Math.min(P.nSeasons - 1, curSeasonIdx + 1);
      season = sched[curSeasonIdx];
      lastSeasonChangeT = t;
    }

    function step() {
      // World blights (independent of agent actions)
      for (let i = 0; i < 4; i++) if (blight[i] > 0) blight[i] = Math.max(0, blight[i] - dt);
      if (P.transients && Rb.u() < P.blightRate * dt) {
        blight[Math.floor(Rb.u() * 4)] = P.blightLen;
        lastBlightT = t;
      }

      // Agent movement / foraging
      let ate = 0;
      if (eating) {
        eatT -= dt;
        if (eatT <= 0) {
          eating = false;
          const r = Rn.u() < pFood(target) ? 1 : 0;
          if (r) { h = Math.min(1, h + P.foodGain); intake++; ate = 1; }
          target = handleVisit(target, r);
        }
      } else {
        const g = SITES[target];
        const dx = g[0] - pos[0], dy = g[1] - pos[1];
        const dist = Math.hypot(dx, dy), stepL = P.speed * dt;
        if (dist <= stepL) { pos = [g[0], g[1]]; eating = true; eatT = P.visitTime; }
        else { pos = [pos[0] + dx / dist * stepL, pos[1] + dy / dist * stepL]; }
      }

      h = Math.max(0, h - P.drain * dt);
      if (h < 0.1) starveT += dt;
      t += dt;

      const k = Math.min(P.nSeasons - 1, Math.floor(t / P.seasonLen));
      if (k !== curSeasonIdx) {
        curSeasonIdx = k;
        season = sched[k];
        lastSeasonChangeT = t;
      }
      return ate;
    }

    reset(seed);
    return {
      P, step, reset, nextSeasonNow, pFood, SITES,
      get t() { return t; },
      get pos() { return pos; },
      get h() { return h; },
      get intake() { return intake; },
      get starveT() { return starveT; },
      get season() { return season; },
      get seasonIdx() { return curSeasonIdx; },
      get sched() { return sched; },
      get goods() { return goods; },
      get Q() { return activeQ(); },
      get blight() { return blight; },
      get target() { return target; },
      get eating() { return eating; },
      get mode() { return mode; },
      get S() { return S; },
      get archiveSize() { return archive.length; },
      get activeSlot() { return activeSlot; },
      get alarms() { return alarms; },
      get recalls() { return recalls; },
      get blightAlarms() { return blightAlarms; },
      get duration() { return P.seasonLen * P.nSeasons; },
    };
  }

  const api = { create, DEFAULTS, dt, SITES };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.ForageLoopModel = api;
})(typeof window !== 'undefined' ? window : globalThis);
