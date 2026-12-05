<!-- Generated from site/index.html by tools/page_to_md.py. Do not edit by hand: edit the page and re-run. -->

> **For agents and anyone reading without a browser.** This is the full text of the interactive perspective at https://corellialab.github.io/mode_switch_g/ (source: https://github.com/CorelliaLab/mode_switch_g). The live simulations run only on the page; each is linked below with its source files. Every number comes from a runner in `tools/` that writes `site/data/*.json`.

# Mode Switch in 2D

**When should a learning robot stop trusting what it knows, look around, and switch models?**

*An interactive paper with live 2D simulations*

Von Simmons with Gemini · December 5, 2026 · follows the survey [*When the World Breaks*](https://corellialab.github.io/mode_switch_g/survey/confusion_loop_survey.pdf)[1] and [*Five Fields in 2D*](https://corellialab.github.io/five_fields/)[2] · [code](https://github.com/CorelliaLab/mode_switch_g) · [questions: open an issue](https://github.com/CorelliaLab/mode_switch_g/issues)

**Status:** 3 of 3 stages evaluated · Stop rule reached (Stage 1 partial pass · Stage 2 & 3 kills on return window; active probing cleared Kill 2 twice)

**IN SHORT.** Our previous project (*Five Fields in 2D*) found that classic online learning already works well, and that remembering past situations would pay hugely if an agent knew which situation it was in—yet every passive memory bank failed because the cost landed right after a change, while exploiting old habits hid the change elsewhere. Our follow-up survey (*When the World Breaks*) reviewed 61 sources across control, robotics, reinforcement learning, neuroscience, and dynamical systems, and pinpointed one under-tested loop: accumulate prediction error until confusion crosses a threshold (change-point detection), trigger an active exploratory probe with high plasticity (dual control), and archive or recall models without erasing old ones. We pre-registered and ran three bounded 2D stages on 30 held-out seeds each, testing that loop against both a fair fast single learner and a simpler drop-and-relearn resetter. **The outcome:** symmetric CUSUM fixed standard CUSUM's variance-drop blind spot (Stage 1 partial pass), and active probing beat passive memory banks in both closed-loop worlds (clearing Kill 2 twice)—yet the full five-step archive loop failed its primary return-window bar in both Stage 2 and Stage 3, triggering our pre-registered stop rule. In low-dimensional 2D worlds, continuous online adaptation (and even simple drop-and-relearn) beats discrete mode switching because detection delay, physical probe kicks, and the gust-vs-shift dilemma outweigh recall savings—even though low-plasticity exploitation still delivered real secondary wins in foraging overall intake (+0.80/min) and rock collisions (8× fewer). Every section below can be read on its own; use the ☰ menu (top right) to jump, and the ▶ entries to go straight to a simulation.

**Key takeaways**

- **Active probing beat passive memory banks in both closed-loop worlds.** Triggering deliberate exploratory actions cleared Kill 2 in both foraging ([Stage 2](https://corellialab.github.io/mode_switch_g/#stage2): +1.35 food/min over `Passive-bank`) and continuous dynamics with actuator flips ([Stage 3](https://corellialab.github.io/mode_switch_g/#stage3): −0.139 Return cost and 2.99 s vs. 5.94 s flip recovery).
- **The full five-step archive loop failed its primary return-window test twice (stop rule reached).** In both [Stage 2](https://corellialab.github.io/mode_switch_g/#stage2) and [Stage 3](https://corellialab.github.io/mode_switch_g/#stage3), `Full-loop` triggered Kill 1 (failed to beat `Single-fast`) and Kill 3 (failed to beat `Reset-only`) on the primary return metric, so we stop here rather than bolting on extra layers.
- **A fair continuous indirect adaptive baseline is hard to beat—even through actuator-polarity flips.** While *Five Fields*'s fixed-sign Stage 6 controller completely broke on *B = −I* flips (59.3 s recovery), a fair online indirect adaptive controller (`Single-fast`) recovered in 1.81 s and beat every discrete mode-switcher by nearly 2× ([Stage 3](https://corellialab.github.io/mode_switch_g/#stage3)).
- **Symmetric CUSUM fixed variance-drop blindness, yet gusts still squeeze discrete thresholds.** Ahad et al.'s symmetric KL-stabilized CUSUM with a median+MAD window crushed standard CUSUM in isolation ([Stage 1](https://corellialab.github.io/mode_switch_g/#stage1): F1 0.763 vs. 0.142; 94.7% vs. 0% high-to-low variance recall), but in closed-loop [Stage 3](https://corellialab.github.io/mode_switch_g/#stage3), 0.6 s gusts forced a sharp trade-off between gust false alarms (Kill 4 triggered) and missed mild wind shifts.
- **Real secondary strengths—and one surprise from dynamical systems.** Low-plasticity exploitation lifted overall foraging intake (+0.80/min) and cut starvation (−2.8 pts) in [Stage 2](https://corellialab.github.io/mode_switch_g/#stage2) and cut rock collisions 8× in [Stage 3](https://corellialab.github.io/mode_switch_g/#stage3); meanwhile, an exploratory chaotic destabilization burst matched engineered orthogonal test pulses ([Stage 3](https://corellialab.github.io/mode_switch_g/#stage3)).

*Full plain-language discussion in [What we learned](https://corellialab.github.io/mode_switch_g/#learned), near the end of the page.*

## The design at a glance

One picture of the five-step confusion-driven loop tested on this page, drawn in the style of a control block diagram. Each box is one role; each arrow is labeled with the signal it carries.

**The diagram in words.** Inside the dashed agent boundary sit four blocks. (1) The **Active Model and Policy** exploits what the agent currently believes, outputs actions u(t) to the **Body and World**, and compares predicted outcomes against observations, food, and bump feedback to produce a prediction residual e(t). (2) The **Confusion Accumulator** integrates e(t) with a symmetric CUSUM statistic S_t so brief gusts or blights stay below threshold h while lasting world changes cross it. (3) Past threshold (S > h), the **Mode Switch and Probe** block injects an active exploratory probe u_p and turns plasticity up so the agent actively tests the changed world instead of hiding behind old habits. (4) The **Model Archive** freezes and stores consolidated old models, scores them against incoming probe data, and either recalls a matching past model or spawns a fresh one. Outside sits the **Body and World**, cycling through recurring regimes plus brief transient disturbances. Ablations remove single blocks: **Single-fast** keeps only Step 1 with continuous learning; **Reset-only** drops Steps 4–5 (archive); **Passive-bank** drops Step 3 (triggered probing).

**Figure 0.** How to read it: during normal operation, the active model exploits and sends prediction residuals up to the confusion accumulator. Brief disturbances fade below threshold. When a real world change breaks the model, accumulated confusion crosses *h*, kicking the agent into a short active probe that reveals the new world fast, lets the archive recall a stored model if this world has been seen before, or trains a fresh one without overwriting the old. Compare with standard adaptive control (only block 1), drop-and-relearn (blocks 1–3, no archive), and passive change-point banks such as MBCD (blocks 1, 2, 4–5, no active probe).

**Words used on this page**

- **Whiff**: weak but real evidence that an idea helps. Before each stage we write down the exact number that counts as a whiff.
- **Kill**: a pre-registered failure rule ("kill criterion") that rules an ingredient out in that world. It has nothing to do with skills or harming an agent.
- **Seed**: one random version of a world. Tuning uses seeds 101–110; final numbers average 30 fresh evaluation seeds (1–30). Numbers in [brackets] are 95% confidence ranges, and a difference counts only when its range excludes zero.
- **Confusion accumulator (change-point detector)**: a running score that adds up recent prediction errors and decays toward zero when predictions match, so a single noisy glitch does not trigger a switch while a lasting world shift crosses a threshold *h*.
- **Active probing (dual control)**: deliberately taking short test actions (checking other food sites, or injecting brief left/right and up/down test pulses) to uncover hidden world dynamics instead of blindly repeating an old habit.
- **Reset-only (drop-and-relearn)**: an agent that detects confusion, probes, and wipes its single model to relearn fast from scratch—testing whether keeping an archive of old models is actually worth its complexity.
- **Passive-bank**: an agent that detects confusion and recalls stored models, but never switches into active probing—testing whether looking on purpose is actually needed.
- **Oracle**: an upper-bound cheat that is told which regime is active right now, showing the most any memory could possibly win.

## The short answer

**Where the idea stands (December 5, 2026)**

**3 of 3 stages evaluated on 30 held-out seeds · Stop rule reached.** Two ingredients genuinely worked—symmetric CUSUM caught bidirectional shifts in isolation ([Stage 1](https://corellialab.github.io/mode_switch_g/#stage1)), and triggered active probing beat passive model banks in both closed-loop worlds (clearing Kill 2 twice)—but the full five-step discrete mode-switching + archive loop triggered **Kill 1** and **Kill 3** on its primary return metric in both [Stage 2](https://corellialab.github.io/mode_switch_g/#stage2) and [Stage 3](https://corellialab.github.io/mode_switch_g/#stage3). Per our pre-registered stop rule, we stop here and report the boundaries plainly.

| Stage | Question | Answer |
| --- | --- | --- |
| [1](https://corellialab.github.io/mode_switch_g/#stage1) | Can symmetric CUSUM catch mean + variance shifts fast while ignoring brief gusts? | **Partial pass** (beats all baselines by +0.62 F1, 95% high-to-low recall, 0.08 gust FA/1k; below strict 0.85 F1 bar at 0.763). |
| [2](https://corellialab.github.io/mode_switch_g/#stage2) | In action-masked foraging with blights, does the 5-step loop beat single-fast, reset-only, and passive-bank? | **Kill on Return intake (Kill 1 & 3)**: tied Single-fast (12.42 vs. 12.45/min) and Reset-only (12.30), beat Passive-bank (+1.35/min, Kill 2 cleared); won secondary overall (15.71 vs. 14.91/min), steady (+1.53/min, Kill 4 cleared), and starvation (−2.8 pts). |
| [3](https://corellialab.github.io/mode_switch_g/#stage3) | In continuous tracking with wind, rocks, gusts, and actuator flips, does the 5-step loop beat a fair indirect learner, reset-only, and passive-bank? | **Kill (Kill 1, 3, & 4; Kill 2 cleared)**: fair indirect Single-fast (0.190 Return cost, 1.81 s flip recovery) and Reset-only (0.251) both beat Full-loop (0.354), which beat Passive-bank (0.493, −0.139) and Stage6-fixed-sign (1.098) and cut rock collisions 8×. Exploratory Chaotic-probe (0.330) matched orthogonal probing. |

## The idea being tested

In *Five Fields in 2D*[2], memory failed five times across three worlds even where knowing the regime was worth 60% more food (foraging) or 16% lower return cost (wind and rocks). The bottleneck was the same every time: passive detectors waited for evidence while an exploitative policy kept gathering biased data from old habits. Meanwhile, our companion survey[1] found that while every step of a confusion-driven loop exists in the literature—CUSUM/BOCPD[3][4], dual control[5][6], locus coeruleus disengagement[7], MBCD/ENA[8][9], COIN[10], and chaotic-escape robotics[11][12]—no reset-free system cleanly isolates whether **active probing** and **non-destructive archiving** each pay for themselves against both a fast single learner and a simpler **drop-and-relearn** resetter.

The core trigger is one recursive accumulator over prediction residuals:

$$S_t = \max\big(0,\; S_{t-1} + s(e_t, \hat{\theta}_0, \hat{\theta}_w) - k\big), \qquad \text{trigger probe \& switch when } S_t > h$$

**S_t*: accumulated confusion score (clamped at zero so normal operation stays quiet). *e_t*: prediction residual between observed and expected outcome. *s(·)*: per-step surprise increment (Bernoulli log-likelihood ratio in foraging; symmetric KL-stabilized Gaussian score in continuous dynamics so both variance increases and decreases trigger cleanly[3]). *k*: drift margin that keeps random noise and brief gusts/blights below threshold. *h*: alarm threshold (the single tuned knob).*

## How we tested it

- **Strict pre-registration.** Every stage's world, arms, tuning grid, measures, whiff rule, and four surgical kill rules are committed here on `main` before writing the simulation code.
- **Zero peeking at evaluation seeds.** Each arm tunes one primary knob over an equal 4-value grid on tuning seeds **101–110**. Code and tuned settings are frozen in a dedicated commit before running evaluation seeds **1–30** once.
- **Fair baselines, not strawmen.** In Stage 3 (actuator flips), `Single-fast` is a legitimate online *indirect adaptive controller* that estimates the 2×2 actuator matrix online so it can recover from flips without blowing up; Stage 6's fixed-sign gradient law is shown alongside it strictly as a continuity reference.
- **What 2D can and cannot show.** These worlds test cheaply and cleanly whether confusion-triggered probing and non-destructive archiving earn their complexity over simpler baselines under fair tuning. A pass here is a reason to test on richer dynamics or real hardware, not a claim about physical robots; a kill here saves weeks of wasted engineering.

## The tests

### Stage 1 · Calibration: Catching lasting shifts without jumping at gusts

**In one paragraph**

**Question:** Can a symmetric, variance-normalized CUSUM detector catch abrupt shifts in both mean and variance quickly while ignoring brief 5-step gusts, compared against raw error thresholds, smoothed error thresholds, and standard CUSUM? **Answer: Partial pass (neither killed nor cleared strict 0.85 F1 bar).** On 30 held-out seeds, `Symmetric-CUSUM` crushed all three baselines on F1 (0.763 vs. 0.142 for standard CUSUM), caught 94.7% of high-to-low variance shifts where every baseline scored 0%, and cut gust false alarms 12× (0.08 vs. 1.05 per 1,000 steps)—but finite-sample window noise left 1.78 total false alarms/1k, keeping F1 below the pre-registered 0.85 calibration mark.

Before wiring a confusion accumulator into closed-loop control, we check Step 2 in isolation. Our survey[1] flagged a nasty trap documented by Ahad et al.[3]: standard likelihood-ratio CUSUM is asymmetric when both mean and noise variance change, so one threshold either misses high-to-low variance shifts or fires constantly during gusts. Stage 1 checks whether a symmetric CUSUM detector clears that bar.

> **Live simulation** (runs on the page, not in this file): [open it](https://corellialab.github.io/mode_switch_g/#sim-detector). Source: [`site/sims/detector.js`](https://github.com/CorelliaLab/mode_switch_g/blob/main/site/sims/detector.js), [`site/sims/detector_model.js`](https://github.com/CorelliaLab/mode_switch_g/blob/main/site/sims/detector_model.js).

**Sim 1. Residual stream and confusion accumulators.** Left: the 1D residual stream with colored regime bands (A, B, C), red 5-step gusts, and detector alarm ticks at the bottom. Right: each enabled detector's confusion score relative to its dashed alarm threshold.

**Things to try**

1. **Watch a red 5-step gust pass.** Enable *Raw threshold* and *Standard CUSUM* alongside *Symmetric CUSUM*. Gusts spike the raw signal, while Symmetric CUSUM's median+MAD window stays quiet and decays back to zero.
2. **Press "Shift regime now" when in high-noise Regime C.** When the stream drops from noisy C (σ=1.0) back to quiet A or B (σ=0.3), Standard CUSUM barely moves (0% high-to-low recall on 30 seeds) while Symmetric CUSUM ramps smoothly across the dashed threshold.
3. **Slide Sym-CUSUM *h* down to 8 vs. up to 28.** Low *h* reacts in ~18 steps but fires false alarms on finite-sample noise; high *h* stays quiet but slows detection past 30 steps.

**▸ Stage 1 details: what was written down in advance (and tuning-seed notes)**

**World.** A 1D residual stream of 2,000 steps cycling across 6 regimes of random length 180–320 steps drawn without repeats from three distributions: (A) μ=0, σ=0.3; (B) μ=1.0, σ=0.3; (C) μ=0.5, σ=1.0 (testing both mean shifts and bidirectional variance jumps). Random 5-step transient bursts ("gusts", amplitude ±2.5, mean interval 80 steps) occur throughout and must not trigger alarms. After any alarm, the detector enters a 15-step warm-up to estimate the new baseline (μ_0, σ_0).

**Arms (4 detectors, 4 threshold values each on seeds 101–110).** (1) `Raw-threshold`: alarm when |r_t − μ_0| / σ_0 > θ. (2) `EMA-threshold`: alarm when smoothed error E_t (τ=15) > θ. (3) `Standard-CUSUM`: one-sided CUSUM on standardized residual with drift k=1.2 against threshold h. (4) `Symmetric-CUSUM`: causal lag window (w=12) estimating (μ_1, σ_1) and accumulating Ahad et al.'s symmetric Gaussian KL-stabilized increment against threshold h.

***Design refinement on tuning seeds (101–110) before freezing:** using raw sample mean/variance on the 12-step window let a 5-step same-sign gust inflate σ_1 for 12 steps and fire false alarms. Switching both the warmup baseline and the 12-step window estimator to median + MAD (consistency-scaled) with increment cap 3.0 and drift 1.1 cut gust alarms sharply while keeping exact zero-mean null cancellation in Ahad's increment. Code and tuned thresholds were frozen in commit `4c2c799` before running seeds 1–30.*

**Measures.** Event-level F1 score (true positive if alarm fires within 40 steps after a true shift), mean detection delay (steps), shift recall (including high-σ to low-σ recall), and false alarms per 1,000 steps. Tuning maximizes F1 on seeds 101–110.

**Pass, pre-registered**

On seeds 1–30, `Symmetric-CUSUM` reaches mean F1 ≥ 0.85, detects ≥ 90% of true shifts (including high-to-low variance shifts), keeps false alarms ≤ 2.0 per 1,000 steps, and beats both `Raw-threshold` and `Standard-CUSUM` on F1 (95% paired CI excluding zero).

**Kill, pre-registered**

`Symmetric-CUSUM` fails to beat `Standard-CUSUM` or `EMA-threshold` on F1 (95% paired CI includes zero or favors the baseline), or exceeds 2.0 false alarms per 1,000 steps.

**▸ Stage 1 results: the numbers**

*Code frozen in commit `4c2c799` ("Stage 1: detector model, sim, and tuning on seeds 101-110; frozen before evaluation seeds"). Runner: `tools/stage1.js`; raw numbers in `site/data/stage1.json`. Mean over 30 fresh seeds (1–30) with 95% t-intervals. Note: `std_cusum`'s tuned threshold (24) sat at the upper edge of its 4-value grid; `sym_cusum` (16), `ema` (2.0), and `raw` (4.5) all picked interior values.*

| Detector (tuned thr) | Event F1 | Recall | High→Low σ recall | Delay (steps) | False alarms / 1k | Gust FA / 1k |
| --- | --- | --- | --- | --- | --- | --- |
| Raw-threshold (4.5) | 0.078 [0.040, 0.117] | 6.3% | 0.0% | 38.1 | 1.18 [0.75, 1.62] | 1.13 |
| EMA-threshold (2.0) | 0.114 [0.069, 0.158] | 9.1% | 0.0% | 37.5 | 1.13 [0.69, 1.58] | 1.07 |
| Standard-CUSUM (24) | 0.142 [0.086, 0.199] | 12.7% | 0.0% | 36.7 | 1.18 [0.69, 1.68] | 1.05 |
| **Symmetric-CUSUM (16)** | **0.763** [0.707, 0.818] | **88.9%** | **94.7%** | **24.0** | **1.78** [1.35, 2.22] | **0.08** |

**Stage 1 verdict: Partial pass (between pre-registered Pass and Kill)**

Paired F1 gains for `Symmetric-CUSUM`: **+0.620** [+0.537, +0.704] vs. `Standard-CUSUM`, **+0.649** [+0.582, +0.716] vs. `EMA-threshold`, and **+0.684** [+0.620, +0.748] vs. `Raw-threshold`. It clears every comparative rule, catches 94.7% of high-to-low variance shifts (vs. 0% for all baselines), and practically eliminates gust alarms (0.08/1k), while total false alarms stay at 1.78/1k (≤ 2.0). It misses the strict 0.85 F1 / 90% recall bar slightly (0.763 F1, 88.9% recall) due to occasional finite-sample window noise. Good enough to carry into Stages 2 and 3, with the ~1.8/1k false-alarm rate flagged as a live watchpoint.

### Stage 2 · World A: Action-masked foraging with transient blights

**In one paragraph**

**Question:** In *Five Fields*'s foraging world with recurring seasons and 15 s transient blights, does confusion-triggered active probing plus a non-destructive memory bank beat a fast single learner, a drop-and-relearn resetter, and a passive memory bank? **Answer: Pre-registered Kill on primary Return intake (Kill 1 & Kill 3), with real secondary gains.** On 30 held-out seeds, `Full-loop` matched `Single-fast` (12.42 vs. 12.45 food/min; paired diff −0.04 [−0.74, +0.66]) and `Reset-only` (12.30; +0.12 [−0.52, +0.75]) during the first 60 s of returning seasons because waiting for CUSUM to clear *h*=4.5 plus traveling across the arena to probe burns ~20 s. However, active probing beat `Passive-bank` cleanly (+1.35/min [+0.71, +1.99], clearing Kill 2), low-plasticity exploitation raised steady-state intake (+1.53/min [+1.01, +2.06], clearing Kill 4), and `Full-loop` beat every non-oracle rival on overall food/min (15.71 vs. 14.91) and starvation (16.4% vs. 19.2%, −2.8 pts).

This directly picks up where *Five Fields* Stage 5 stopped[2]. There, an oracle told the season ate 60% more food after returning seasons and starved a quarter as often, yet every passive memory failed because the agent kept returning to its formerly best site and missed the season change during the crucial first minute. Here we test whether accumulating confusion until it crosses a threshold—and then actively sweeping the other sites—unlocks the memory gain without getting fooled by 15 s blights.

> **Live simulation** (runs on the page, not in this file): [open it](https://corellialab.github.io/mode_switch_g/#sim-forage-loop). Source: [`site/sims/forage_loop.js`](https://github.com/CorelliaLab/mode_switch_g/blob/main/site/sims/forage_loop.js), [`site/sims/forage_loop_model.js`](https://github.com/CorelliaLab/mode_switch_g/blob/main/site/sims/forage_loop_model.js).

**Sim 2. Action-masked foraging with recurring seasons and 15 s blights.** Left: four food sites (green disc = true food chance *p*; dashed red ring = active 15 s blight; orange ring = `Full-loop`'s belief *Q*) and enabled agents moving live, with dashed *PROBE* halos when actively sweeping. Right: rolling food/min intake, energy level (red dashed starvation line at 0.1), and `Full-loop`'s Bernoulli CUSUM score *S_t* against dashed threshold *h*.

**Things to try**

1. **Enable *Passive-bank* and *Single-fast*, then click "Next season now".** Watch `Full-loop`'s confusion meter ramp over 4–5 empty visits until it crosses *h*, flash a dashed *PROBE* halo, walk to the other corners, and snap immediately into a recalled season table (readout shows `recalls` ticking up)—while `Passive-bank` lingers without probing.
2. **Watch a red dashed *BLIGHT* ring appear on the rich site.** At *h*=4.5, most 15 s blights expire before confusion crosses threshold, so `Full-loop` stays put on the true rich site while `Single-fast` (α=0.60) immediately erodes its *Q* value and wanders to poor corners.
3. **Slide *confusion h* down to 2.0 vs. up to 6.5.** Low *h* catches returning seasons faster (pushing Return intake toward ~15/min) but trips on blights and random 20% misses; high *h* ignores blights but wastes too much of the first 60 s waiting to alarm.

**▸ Stage 2 details: what was written down in advance (and tuning-seed notes)**

**World.** Directly matches *Five Fields* Stage 5: 4 food sites at (±0.6, ±0.6), visit time 2 s, speed 0.5, good site p=0.8, poor sites p=0.2, 20 recurring seasons of 120 s drawn randomly without repeats from 3 season maps, energy drain 0.05/s, food gain 0.25, plus transient 15 s blights (p=0 at one random site, mean interval 60 s) that must be ignored.

**Arms (5 pre-registered arms, 4-value tuning grid on seeds 101–110, frozen before seeds 1–30).**

- **Single-fast:** one table Q with tuned learning rate α ∈ {0.15, 0.25, 0.40, 0.60} and standard softmax choice (temp 0.10).
- **Reset-only (drop-and-relearn):** Bernoulli log-likelihood-ratio CUSUM accumulator on the active table's predictions (drift margin calibrated so a brief blight rarely alarms; threshold h tuned over 4 values). On alarm, enters **Probe mode**: visits each other site once in order with fast plasticity (α=0.6) to locate the new good site, resets its single table, and returns to exploiting. No archive.
- **Passive-bank (MBCD-style):** same CUSUM accumulator (h tuned over 4 values) + archive of up to 4 frozen season tables; on alarm, switches to the archived table with highest recent log-likelihood (or spawns a fresh table if none fits), with *no* triggered probing (keeps exploiting via softmax).
- **Full-loop (Steps 1–5):** same CUSUM accumulator (h tuned over 4 values) → archives consolidated old table → enters **Probe mode** (visits alternative sites one by one, scoring every archived table live and recalling a match immediately once its posterior/LLR dominates, or finishing the sweep to learn a fresh table with fast plasticity) → settles back to exploitation.
- **Oracle:** told the true season index at every step; dedicated table per season (upper bound).

***Design refinements on tuning seeds (101–110) before freezing:** two real bugs showed up during tuning and were fixed before touching seeds 1–30. First, keeping a high exploit learning rate (α=0.25) during Exploit mode eroded *Q*[site] down toward 0.5 within 2–3 empty visits, making the Bernoulli LLR turn negative before CUSUM could ever cross *h*. Second, switching to low exploit plasticity (α_exploit=0.03) solely after 8 visits accidentally froze tables in ignorance whenever the agent had not yet found the rich site. Requiring *consolidation*—both ≥ 6 visits and max *Q* ≥ 0.65—before dropping into low-plasticity Exploit + CUSUM fixed both issues. We also centered the 4-value CUSUM grid on {2.0, 3.0, 4.5, 6.5} on tuning seeds. Code and tuned parameters were frozen in commit `d72964d` before running seeds 1–30.*

**Measures.** Primary: **Return intake** (food per minute in the first 60 s after switching into a previously seen season). Secondary: overall food per minute, starvation fraction (time with energy < 0.1), steady-state intake (last 60 s of seasons), and blight false-alarm switches. Tuning objective: overall food per minute on seeds 101–110.

**Whiff (pass), pre-registered**

`Full-loop` beats `Single-fast`, `Passive-bank`, and `Reset-only` on Return intake (all three 95% paired CIs excluding zero), recovers at least 50% of the `Oracle − Single-fast` Return-intake gap, and does not worsen starvation or steady-state intake relative to `Single-fast`.

**Four surgical kill rules, pre-registered**

**Kill 1 (Loop unnecessary):** `Full-loop` fails to beat `Single-fast` on Return intake (95% CI includes zero or favors `Single-fast`). **Kill 2 (Active probing unnecessary):** `Passive-bank` matches or beats `Full-loop` on Return intake. **Kill 3 (Archive unnecessary — drop-and-relearn wins):** `Reset-only` matches or beats `Full-loop` on Return intake. **Kill 4 (Blight fragility):** false alarms during blights push `Full-loop`'s steady-state intake worse than `Single-fast` (95% CI excluding zero).

**▸ Stage 2 results: the numbers**

*Code frozen in commit `d72964d` ("Stage 2: foraging loop model, sim, and tuning on seeds 101-110; frozen before evaluation seeds"). Runner: `tools/stage2.js`; raw numbers in `site/data/stage2.json`. Mean over 30 fresh seeds (1–30) with 95% t-intervals. Edge-of-grid note: `Single-fast` (α=0.60) and `Passive-bank` (*h*=6.5) picked the upper edge of their 4-value tuning grids; `Reset-only` (*h*=3.0) and `Full-loop` (*h*=4.5) picked interior values.*

| Arm (tuned knob) | Return intake (/min) | Overall (/min) | Steady intake (/min) | Starving | Alarms | Recalls | Blight FA |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Single-fast (α=0.60) | 12.45 [11.87, 13.04] | 14.91 [14.45, 15.36] | 17.39 [16.79, 17.99] | 19.2% [17.2, 21.1] | 0.0 | 0.0 | 0.0 |
| Reset-only (*h*=3.0) | 12.30 [11.66, 12.94] | 14.89 [14.57, 15.22] | 17.60 [17.15, 18.05] | 17.9% [16.3, 19.4] | 25.4 | 0.0 | 6.4 |
| Passive-bank (*h*=6.5) | 11.06 [10.49, 11.64] | 14.69 [14.26, 15.11] | 18.31 [17.82, 18.80] | 19.8% [18.1, 21.6] | 11.3 | 6.6 | 2.8 |
| **Full-loop (*h*=4.5)** | 12.42 [11.92, 12.91] | **15.71** [15.42, 16.00] | **18.92** [18.54, 19.31] | **16.4%** [15.2, 17.7] | 18.3 | 10.9 | 4.7 |
| Oracle (α=0.60) | 16.61 [16.10, 17.13] | 16.86 [16.43, 17.28] | 17.75 [17.20, 18.30] | 12.5% [11.1, 14.0] | 0.0 | 0.0 | 0.0 |

**Stage 2 verdict: Kill 1 & Kill 3 triggered on primary Return intake (Kill 2 & Kill 4 cleared)**

**Pre-registered primary outcome:** `Oracle − Single-fast` Return intake is **+4.16/min** [+3.35, +4.97], confirming real headroom for memory. Yet `Full-loop − Single-fast` is **−0.04/min** [−0.74, +0.66] (**Kill 1 triggered**, gap recovered −0.8%) and `Full-loop − Reset-only` is **+0.12/min** [−0.52, +0.75] (**Kill 3 triggered**). Why? Tuning maximized overall intake and picked *h*=4.5 to resist 15 s blights; waiting ~4–5 empty visits to cross *h*=4.5 plus walking between corners eats ~18–24 s out of the 60 s return window, roughly matching how fast aggressive `Single-fast` (α=0.60) abandons the dead corner by chance. Meanwhile, **Kill 2 was cleared** (`Full-loop − Passive-bank` = **+1.35/min** [+0.71, +1.99]: active probing genuinely helps recall) and **Kill 4 was cleared** (`Full-loop − Single-fast` steady intake = **+1.53/min** [+1.01, +2.06]).  
 **Secondary (non-primary) trade-off worth noting:** across the full 40-minute episode, `Full-loop` beat every non-oracle arm—overall food/min rose from 14.91 to **15.71** (+0.80/min), steady-state intake beat even the α=0.60 `Oracle` (18.92 vs. 17.75) because Step 1's low exploit plasticity kept the agent locked onto the rich site through random 20% misses and short blights, and starvation dropped by **−2.8 percentage points** [−4.8, −0.7]. In a 4-site bandit, a fresh sweep takes only 2–3 visits—so the main gain of the loop here came from *stabilizing exploitation + active sweeping*, not from saving exploration time via recall.

### Stage 3 · World B: Coupled dynamics with wind, rocks, gusts, and actuator flips

**In one paragraph**

**Question:** When a continuous 2D controller faces recurring wind, rocks (with a bump sensor), brief gusts, and an actuator-polarity flip that destroys the old control orbit, does the 5-step confusion loop beat a fair indirect adaptive learner, drop-and-relearn, and a passive bank? **Answer: Pre-registered Kill (Kill 1, Kill 3, and Kill 4 triggered; Kill 2 cleared).** On 30 held-out seeds, the fair online indirect adaptive baseline (`Single-fast`) smoothly identified actuator sign flips in 1.81 s without any discrete mode switch, reaching 0.190 Return cost and 0.106 overall cost—decisively beating `Full-loop` (0.354 Return, 0.214 overall; paired diff −0.164 [−0.208, −0.121]) and `Reset-only` (0.251 Return, 0.184 overall). Meanwhile, `Stage6-fixed-sign` completely broke on flips (59.3 s recovery, 1.098 Return cost), active probing beat `Passive-bank` cleanly (−0.139 Return cost [+0.090, +0.189], 2.99 s vs. 5.94 s flip recovery, clearing Kill 2), and an exploratory chaotic destabilization burst matched structured orthogonal test pulses (0.330 vs. 0.354).

This extends *Five Fields* Stage 6[2] to test the dynamical-systems intuition directly. In Stage 6, one fast plastic model with a bump sensor handled wind and rocks together because both shared the same actuator sign. Here we add a third recurring regime—an **actuator-polarity flip** (*B = −I*)—where the old orbit is genuinely blasted apart and pushing in the old direction drives the agent away from the target. To avoid beating a strawman, `Single-fast` is upgraded to a fair online indirect adaptive controller that estimates both the spatial wind/rock map and the 2×2 actuator matrix online.

> **Live simulation** (runs on the page, not in this file): [open it](https://corellialab.github.io/mode_switch_g/#sim-dynamics-loop). Source: [`site/sims/dynamics_loop.js`](https://github.com/CorelliaLab/mode_switch_g/blob/main/site/sims/dynamics_loop.js), [`site/sims/dynamics_loop_model.js`](https://github.com/CorelliaLab/mode_switch_g/blob/main/site/sims/dynamics_loop_model.js).

**Sim 3. Coupled 2D tracking with wind, rocks, gusts, and actuator-polarity flips.** Left: arena with circular target track (*R*=0.6), outer soft wall (*R*=2.0), spatial wind arrows, three rocks, and enabled agents with trails and dashed *PROBE* halos during 0.35 s identification bursts. Right: 2 s rolling tracking cost with shaded regime bands (top) and `Full-loop`'s symmetric CUSUM confusion meter *S_t* against dashed threshold *h* (bottom).

**Things to try**

1. **Enable *Stage6-fixed-sign* and click "Flip actuators now".** The old fixed-sign controller gets flung straight out to the dashed arena wall (*B = −I* turns negative feedback into positive feedback), while `Full-loop` and `Reset-only` flash a 0.35 s dashed probe halo, identify *B̂ ≈ −I*, and snap back onto the circle—and `Single-fast` smoothly adapts *B̂* online in ~2 s without probing.
2. **Enable *Passive-bank* and *Chaotic-probe*, then toggle between regimes.** Watch `Passive-bank` struggle to recover from flips (~6 s) with almost no archive recalls, while `Chaotic-probe`'s irregular destabilization burst identifies *B̂* and recalls archived models almost identically to `Full-loop`'s structured orthogonal pulses.
3. **Slide *confusion h* between 18 and 70 with gusts on.** At *h*=18, `Full-loop` catches every shift quickly but gets kicked off the circle by random 0.6 s gusts (look at the spikes in the bottom meter); at *h*=45–70, gusts stay quiet but mild wind↔rocks transitions can slip under threshold.

**▸ Stage 3 details: what was written down in advance (and tuning-seed notes)**

**World.** Point mass tracking a circle (R=0.6, ω=0.8, dt=0.008 s), 16 randomly ordered periods of 40–80 s drawn without repeats from three recurring regimes: **Wind** (normal actuators B=+I + spatial wind + random 0.6 s gusts every ~4 s), **Rocks** (normal actuators B=+I + 3 rocks + bump sensor), and **Flipped** (inverted actuators B=−I + mild spatial wind + gusts). Cost matches *Five Fields* Stage 6: distance to target plus 0.5 while touching a rock. Position and velocity are measured with Gaussian sensor noise.

**Arms (5 core pre-registered arms + 1 Stage 6 reference + 1 exploratory comparator; 4-value tuning grid on seeds 101–110, frozen before seeds 1–30).**

- **Stage6-fixed-sign (continuity reference):** exact *Five Fields* Stage 6 fixed-sign gradient + bump-sensor law (assumes B=+I).
- **Single-fast (fair baseline):** online indirect adaptive controller with bump sensor estimating both RBF disturbance/rock map *w(x)* and 2×2 actuator matrix *B* via normalized RLS/LMS with forgetting factor λ (tuned over 4 values) plus mild constant dither (ε=0.15) for persistent excitation.
- **Reset-only (drop-and-relearn):** symmetric/variance-normalized CUSUM on acceleration prediction residuals (threshold h tuned over 4 values). On alarm, injects a short 0.35 s **orthogonal active probe burst** (+x, −x, +y, −y pulses) that directly identifies *B*, resets *w(x)* and *B* with high plasticity, and returns to exploiting. No archive.
- **Passive-bank (MBCD-style):** same CUSUM detector (h tuned over 4 values) + archive of up to 3 frozen (*B_k, w_k*) models; on alarm, switches to the best-predicting archived model on recent residuals (or allocates a fresh one), with *no* triggered probe burst.
- **Full-loop (Steps 1–5):** same CUSUM detector (h tuned over 4 values) → archives consolidated old model → injects the 0.35 s **orthogonal probe burst** while scoring all archived models on the probe response to recall a matching world immediately (or spawns and rapidly learns a fresh model) → settles back to exploitation.
- **Oracle:** told the true regime (Wind, Rocks, Flipped) at every step; dedicated (*B_k, w_k*) model per regime (upper bound).
- **Chaotic-probe (exploratory, not pre-registered):** identical to `Full-loop` using its frozen threshold, replacing the structured orthogonal test pulses with a chaotic logistic/Duffing destabilization burst (inspired by Shim & Husbands[12] and Steingrube et al.[11]).

***Design refinements on tuning seeds (101–110) before freezing:** six implementation issues surfaced on tuning seeds and were resolved before touching seeds 1–30. (1) Adding a physical soft arena wall (*R*=2.0, hard safety clamp 2.35) kept unstable fixed-sign controllers finite without NaNs. (2) Replacing an initial lagged 2nd-order filter + unconstrained 2×2 RLS (which blew up during gusts) with a zero-phase matched exponential state-variable filter (α_f=0.08) and Huber-guarded normalized projection LMS (γ_B=1−λ) made `Single-fast` a genuinely strong indirect baseline. (3) Restricting the bump-driven rock-avoidance field *A* to localized RBFs (excluding the global bias weight) prevented rock bumps from pushing the agent off the whole circle. (4) Matching fast-learning consolidation time (8.0 s) to one full orbital lap (2π/ω=7.85 s) with Γ_w=24 prevented half-learned wind fields from firing false alarms on the far side of the circle. (5) Fixing the zero-centered CUSUM baseline noise scale (σ_0=0.38) prevented random gusts during the 0.5 s warmup from poisoning *v*_0 and triggering endless variance-drop alarms. (6) Deduplicating archived models and scoring the archive directly on probe-identified (*B̂*, *ŵ*) (rather than raw ±8.5 probe residuals where tiny *B̂* noise was amplified 8.5×) restored clean archive recalls. Code and tuned knobs (λ∈{0.85, 0.91, 0.955, 0.985}; *h*∈{18, 30, 45, 70}) were frozen in commit `050e453` before running seeds 1–30.*

**Measures.** Primary: **Return cost** (mean cost over the first 15 s after switching into a previously seen regime). Secondary: overall lifetime cost, rock-touching fraction, flip-recovery time (s until error < 0.2), steady-state Wind+gust cost (last 15 s of Wind periods), and false-alarm switches during gusts. Tuning objective: overall lifetime cost on seeds 101–110.

**Whiff (pass), pre-registered**

`Full-loop` beats `Single-fast`, `Passive-bank`, and `Reset-only` on Return cost (all three 95% paired CIs excluding zero), recovers at least 50% of the `Single-fast − Oracle` Return-cost gap, and does not degrade steady-state Wind+gust cost relative to `Single-fast`.

**Four surgical kill rules, pre-registered**

**Kill 1 (Loop unnecessary):** `Full-loop` fails to beat `Single-fast` on Return cost. **Kill 2 (Active probing unnecessary):** `Passive-bank` matches or beats `Full-loop` on Return cost. **Kill 3 (Archive unnecessary — drop-and-relearn wins):** `Reset-only` matches or beats `Full-loop` on Return cost. **Kill 4 (Gust fragility):** false-alarm switches during gusts worsen `Full-loop`'s steady-state Wind+gust cost relative to `Single-fast` (95% CI excluding zero).

**▸ Stage 3 results: the numbers**

*Code frozen in commit `050e453` ("Stage 3: coupled dynamics model, sim, and tuning on seeds 101-110; frozen before evaluation seeds"). Runner: `tools/stage3.js`; raw numbers in `site/data/stage3.json`. Mean over 30 fresh seeds (1–30) with 95% t-intervals. Edge-of-grid note: `Single-fast` (λ=0.85, lower edge—flat with 0.92), `Full-loop` (*h*=18, lower edge), and `Passive-bank` (*h*=70, upper edge) picked grid edges; `Reset-only` (*h*=45) picked an interior value.*

| Arm (tuned knob) | Return cost (↓) | Overall cost (↓) | Wind+gust steady (↓) | Rock touch | Flip recovery (s) | Alarms / Recalls | Gust FA |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Stage6-fixed-sign (ref.) | 1.098 [0.991, 1.206] | 0.842 [0.767, 0.917] | 0.026 [0.024, 0.027] | 2.09% | 59.3 [56.9, 61.7] | 0 / 0 | 0.0 |
| **Single-fast (λ=0.85)** | **0.190** [0.171, 0.208] | **0.106** [0.100, 0.112] | **0.021** [0.018, 0.024] | 1.31% | **1.81** [1.53, 2.09] | 0 / 0 | 0.0 |
| Reset-only (*h*=45) | 0.251 [0.240, 0.263] | 0.184 [0.175, 0.193] | 0.124 [0.107, 0.142] | **0.16%** | 2.07 [2.00, 2.15] | 12.9 / 0.0 | 1.8 |
| Passive-bank (*h*=70) | 0.493 [0.466, 0.521] | 0.391 [0.369, 0.413] | 0.128 [0.109, 0.148] | **0.16%** | 5.94 [5.84, 6.04] | 25.7 / 0.6 | 7.9 |
| Full-loop (*h*=18) | 0.354 [0.317, 0.391] | 0.214 [0.195, 0.234] | 0.080 [0.066, 0.094] | **0.16%** | 2.99 [2.47, 3.51] | 44.5 / 18.0 | 25.5 |
| Oracle (λ=0.85) | 0.054 [0.049, 0.059] | 0.056 [0.052, 0.059] | 0.009 [0.008, 0.009] | 0.25% | 0.04 [0.02, 0.05] | 0 / 0 | 0.0 |
| *Chaotic-probe (expl., h=18)* | *0.330* [0.305, 0.356] | *0.210* [0.196, 0.223] | *0.077* [0.064, 0.091] | *0.15%* | *2.60* [2.25, 2.96] | *41.0 / 13.6* | *21.8* |

**Stage 3 verdict: Kill 1, Kill 3, and Kill 4 triggered (Kill 2 cleared)**

**Pre-registered primary outcome:** `Oracle` (0.054) still holds a real Return-cost edge over `Single-fast` (0.190; gap **+0.136** [+0.118, +0.154]). Yet `Single-fast` beat `Full-loop` cleanly on Return cost (`Single-fast − Full-loop` = **−0.164** [−0.208, −0.121]; **Kill 1 triggered**, gapFrac −1.21) and overall cost (0.106 vs. 0.214), and `Reset-only` also beat `Full-loop` on Return cost (`Reset-only − Full-loop` = **−0.103** [−0.141, −0.064]; **Kill 3 triggered**). False-alarm probe kicks during gusts also worsened `Full-loop`'s Wind+gust steady-state cost by **+0.059** [+0.044, +0.073] relative to `Single-fast` (**Kill 4 triggered**).  
 **What still held up:** **Kill 2 was cleared cleanly**—active probing beat `Passive-bank` by **+0.139** Return cost [+0.090, +0.189], cut flip recovery in half (2.99 s vs. 5.94 s), and lifted archive recalls 29× (18.0 vs. 0.6). And on a secondary safety metric, low-plasticity / archived rock maps cut rock-touching time **8×** relative to `Single-fast` (0.16% vs. 1.31%) because `Single-fast`'s fast continuous forgetting erases rock detours whenever the agent leaves the rocks regime.

**Exploratory comparator (not pre-registered): Chaotic-probe vs. orthogonal test pulses**

Replacing `Full-loop`'s engineered four-leg orthogonal pulses (+x, −x, +y, −y) with a coupled chaotic logistic burst (`Chaotic-probe`, inspired by Shim & Husbands[12] and Steingrube et al.[11]) performed statistically identically on Return cost (`Chaotic − Full-loop` = **−0.024** [−0.071, +0.023], CI includes zero), overall cost (0.210 vs. 0.214), and flip recovery (2.60 s vs. 2.99 s), while still losing cleanly to continuous `Single-fast` (**−0.141** [−0.167, −0.114]). Takeaway: chaotic destabilization genuinely supplies enough excitation to identify *B* and match stored models—the bottleneck in World B was discrete mode-switching itself, not the shape of the probe waveform.

## What we learned

*This is a plain-language discussion of what three bounded 2D stages showed—not a final verdict on physical robots or high-dimensional systems.*

### What we set out to test

*Five Fields in 2D*[2] left a sharp puzzle: remembering past worlds would pay hugely if an agent knew which world it was in, yet every passive memory bank failed because old habits hid changes until the crucial post-change window had passed. Our companion survey[1] synthesized a five-step confusion-driven loop—exploit with low plasticity, accumulate prediction error until confusion crosses a threshold, switch into active probing with high plasticity, archive the old model without erasing it, and settle or recall when an old world returns—and asked whether every piece earns its keep without resets against both a fair fast single learner and a simpler drop-and-relearn resetter.

### What held up

- **Symmetric CUSUM fixes variance-drop blindness.** In [Stage 1](https://corellialab.github.io/mode_switch_g/#stage1), Ahad et al.'s[3] symmetric KL-stabilized CUSUM paired with a robust median+MAD causal window beat every baseline by +0.62 F1, caught 94.7% of high-to-low variance shifts where every baseline scored 0%, and cut gust false alarms 12× (0.08 vs. 1.05 per 1,000 steps).
- **Active probing beat passive model banks in every closed-loop test.** Kill 2 was cleared cleanly in both [Stage 2](https://corellialab.github.io/mode_switch_g/#stage2) (+1.35 food/min over `Passive-bank`) and [Stage 3](https://corellialab.github.io/mode_switch_g/#stage3) (−0.139 Return cost, 2.99 s vs. 5.94 s flip recovery, 18.0 vs. 0.6 recalls). Looking on purpose genuinely solves the action-masking bottleneck that broke passive banks in *Five Fields*.
- **Low-plasticity exploitation has real value of its own.** Keeping plasticity low once a model is consolidated prevented random misses and 15 s blights from knocking the forager off the rich corner in [Stage 2](https://corellialab.github.io/mode_switch_g/#stage2) (yielding the best non-oracle overall intake at 15.71/min, best steady-state intake at 18.92/min, and −2.8 percentage points less starvation), and kept rock collisions 8× lower than continuously forgetting `Single-fast` in [Stage 3](https://corellialab.github.io/mode_switch_g/#stage3) (0.16% vs. 1.31%).
- **Chaotic destabilization works as an excitation probe.** In our exploratory [Stage 3](https://corellialab.github.io/mode_switch_g/#stage3) comparison, a simple chaotic logistic burst matched engineered orthogonal test pulses statistically on Return cost (0.330 vs. 0.354), overall cost, and flip recovery—supporting the dynamical-systems intuition of Shim & Husbands[12] and Steingrube et al.[11] as an identification mechanism.

### What did not hold up

- **The full five-step archive loop failed its primary return-window bar in both worlds.** `Full-loop` triggered Kill 1 (failed to beat `Single-fast`) and Kill 3 (failed to beat `Reset-only`) in both [Stage 2](https://corellialab.github.io/mode_switch_g/#stage2) and [Stage 3](https://corellialab.github.io/mode_switch_g/#stage3).
- **Fair continuous indirect adaptation beat discrete mode switching even on actuator-polarity flips.** Had we compared only against *Five Fields*'s fixed-sign Stage 6 controller (1.098 Return cost, 59.3 s flip recovery), `Full-loop` (0.354) would have looked like a 3× triumph. Upgrading `Single-fast` to a legitimate online indirect adaptive controller (Huber-guarded normalized LMS on *B̂* + RBFs) flipped the verdict completely: `Single-fast` recovered from *B = −I* flips in 1.81 s and beat every discrete switcher by nearly 2× (0.190 Return, 0.106 overall).
- **Gusts and mild regime shifts squeezed the discrete alarm threshold in Stage 3 (Kill 4).** When 0.6 s gusts are stronger than mild spatial wind shifts, a low threshold (*h*=18) fires 25.5 gust false alarms—each kicking the agent off the circle for 0.35 s—while a higher threshold (*h*=45–70) misses mild wind↔rocks transitions and leaves a low-plasticity model misaligned.

### Why it turned out this way

Two structural facts explain both kills cleanly. First, **relearning was too cheap in 2D to pay back detection delay and probe cost.** In a 4-corner foraging world, sweeping all corners from scratch takes 2–3 visits; waiting 4–5 visits for CUSUM to clear a blight-proof threshold plus walking between corners eats ~20 s of the 60 s return window, erasing the archive's head start over both `Single-fast` and `Reset-only`. In 2D circular tracking, continuous NLMS learns a 2×2 actuator sign flip in ~2 s and RBF wind in ~8 s, without ever pausing to run an open-loop kick. Second, **a hard binary switch is brittle when transient shocks exceed mild persistent shifts.** Smooth continuous plasticity bends with a 0.6 s gust and rebounds automatically, whereas a hard mode switch either over-reacts to gusts or under-reacts to gentle regime changes.

### What this suggests

Rather than treating confusion-driven mode switching as a universal upgrade over adaptive control, these experiments pinpoint the exact **boundary conditions** where discrete mode switching and non-destructive archives could earn their complexity: (1) worlds where **relearning from scratch is genuinely slow or unsafe** (high-dimensional kinematics, expensive hardware trials, or dangerous collisions—hinted at already by the 8× reduction in rock touches in Stage 3); (2) regime shifts that **continuous local adaptation cannot smoothly cross** (non-convex policy topologies, broken limbs requiring a new gait, or discrete contact modes, unlike a linear 2×2 polarity flip); and (3) **soft, continuous excitation** (gradually dialing up dither and plasticity with accumulated surprise, akin to locus coeruleus tonic gain[7]) instead of a binary open-loop probe kick.

### How far to trust this

Every number on this page comes from 30 held-out seeds run once after a frozen commit, with pre-registered kill rules and fair baselines—so the verdicts are trustworthy *for these two 2D worlds*. They do not prove that archives or mode switching cannot pay in harder, higher-dimensional, or slower-to-relearn tasks, nor do they test physical robot hardware. Three tuned arms also landed on edges of their 4-value grids (`Single-fast` and `Passive-bank` in Stage 2; `Single-fast`, `Full-loop`, and `Passive-bank` in Stage 3), which is reported transparently in each results table.

## What would come next

***Status: stop rule reached — none of the questions below have been run or approved.** Both Stage 2 and Stage 3 triggered Kill 1 and Kill 3 on their pre-registered primary metrics, so we stop this line of 2D experiments here rather than adding extra layers.*

1. **Soft surprise-modulated plasticity instead of a hard binary switch.** Can scaling learning rate and mild dither *continuously* with accumulated confusion *S_t* capture both Stage 2's steady-state stability and Stage 3's fast flip recovery without the gust-kick penalty of a discrete threshold?
2. **A world where relearning from scratch is genuinely slow or non-convex.** In a higher-dimensional task (e.g., multi-joint locomotion with a locked or inverted joint, or a 16-site / graph navigation world where re-exploration takes minutes rather than 2 visits), does the archive finally beat both continuous adaptation and `Reset-only`?
3. **Safety-constrained tasks where collisions are unacceptable.** Stage 3 showed an 8× drop in rock collisions (0.16% vs. 1.31%) because frozen specialist maps did not forget obstacle locations during wind periods. When obstacle contact carries severe cost rather than +0.5, does non-destructive memory pay on its own even without faster tracking?

## References

1. Von Simmons and Gemini. *When the World Breaks: A Survey of Confusion-Driven Mode Switching, Active Probing, and Non-Destructive Memory.* Open Perspective survey, December 5, 2026. [PDF](https://corellialab.github.io/mode_switch_g/survey/confusion_loop_survey.pdf) · [source and reference audit](https://github.com/CorelliaLab/mode_switch_g/tree/main/survey). [own work]
2. Von Simmons and Claude Opus 5.5. *Five Fields in 2D: How Do Robots Keep Learning After They Ship?* Open Perspective, December 4, 2026. [github.com/CorelliaLab/five_fields](https://github.com/CorelliaLab/five_fields). [full]
3. N. Ahad, M. A. Davenport, and Y. Xie. Data-Adaptive Symmetric CUSUM for Sequential Change Detection. *Sequential Analysis* 43(1):1–27, 2024. [doi:10.1080/07474946.2023.2272908](https://doi.org/10.1080/07474946.2023.2272908) [full]
4. R. P. Adams and D. J. C. MacKay. Bayesian Online Changepoint Detection. arXiv:0710.3742, 2007. [doi:10.48550/arXiv.0710.3742](https://doi.org/10.48550/arXiv.0710.3742) [full]
5. A. A. Feldbaum. Dual Control Theory. I. *Automation and Remote Control* 21(9):874–880, 1961 (Russian original 1960). [record](https://en.wikipedia.org/wiki/Dual_control_theory) [memory]
6. E. Arcari, L. Hewing, M. Schlichting, and M. N. Zeilinger. Dual Stochastic MPC for Systems with Parametric and Structural Uncertainty. *L4DC (PMLR 120)*:894–906, 2020. [doi:10.48550/arXiv.1912.10114](https://doi.org/10.48550/arXiv.1912.10114) [full]
7. G. Aston-Jones and J. D. Cohen. An Integrative Theory of Locus Coeruleus–Norepinephrine Function: Adaptive Gain and Optimal Performance. *Annual Review of Neuroscience* 28:403–450, 2005. [doi:10.1146/annurev.neuro.28.061604.135709](https://doi.org/10.1146/annurev.neuro.28.061604.135709) [full]
8. L. N. Alegre, A. L. C. Bazzan, and B. C. da Silva. Minimum-Delay Adaptation in Non-Stationary Reinforcement Learning via Online High-Confidence Change-Point Detection. *AAMAS*:97–105, 2021. [doi:10.48550/arXiv.2105.09452](https://doi.org/10.48550/arXiv.2105.09452) [full]
9. B. E. Vicco Zarate and M. H. Vicco. Mitigating Catastrophic Forgetting with Physics-Indexed Specialist Memory: The Evolutionary Neuroplastic Agent. arXiv:2611.21598v2, 2026. [doi:10.48550/arXiv.2611.21598](https://doi.org/10.48550/arXiv.2611.21598) [full]
10. J. B. Heald, M. Lengyel, and D. M. Wolpert. Contextual Inference Underlies the Learning of Sensorimotor Repertoires. *Nature* 600:489–493, 2021. [doi:10.1038/s41586-021-04129-3](https://doi.org/10.1038/s41586-021-04129-3) [full]
11. S. Steingrube, M. Timme, F. Wörgötter, and P. Manoonpong. Self-Organized Adaptation of a Simple Neural Circuit Enables Complex Robot Behaviour. *Nature Physics* 6(3):224–230, 2010. [doi:10.1038/nphys1508](https://doi.org/10.1038/nphys1508) [full]
12. Y. Shim and P. Husbands. Incremental Embodied Chaotic Exploration of Self-Organized Motor Behaviors with Proprioceptor Adaptation. *Frontiers in Robotics and AI* 2:7, 2015. [doi:10.3389/frobt.2015.00007](https://doi.org/10.3389/frobt.2015.00007) [full]

Von Simmons (independent researcher; questions: [open an issue](https://github.com/CorelliaLab/mode_switch_g/issues)) with Gemini (Google DeepMind), AI collaborator: survey, simulations, sweeps, drafting, and site, at medium reasoning effort. December 5, 2026. Code MIT; text and figures CC BY 4.0. Simulations are plain JavaScript in `site/sims/`; every run is seeded and repeatable. Text version for agents and readers without a browser: [PERSPECTIVE.md](https://github.com/CorelliaLab/mode_switch_g/blob/main/PERSPECTIVE.md). Format: [Open Perspective, interactive](https://github.com/CorelliaLab/mode_switch_g/blob/main/OPEN_PERSPECTIVE_TEMPLATE.md).
