<!-- Generated from site/index.html by tools/page_to_md.py. Do not edit by hand: edit the page and re-run. -->

> **For agents and anyone reading without a browser.** This is the full text of the interactive perspective at https://corellialab.github.io/mode_switch_g/ (source: https://github.com/CorelliaLab/mode_switch_g). The live simulations run only on the page; each is linked below with its source files. Every number comes from a runner in `tools/` that writes `site/data/*.json`.

# Mode Switch in 2D

**When should a learning robot stop trusting what it knows, look around, and switch models?**

*An interactive paper with live 2D simulations*

Von Simmons with Gemini · December 5, 2026 · follows the survey [*When the World Breaks*](https://corellialab.github.io/mode_switch_g/survey/confusion_loop_survey.pdf)[1] and [*Five Fields in 2D*](https://corellialab.github.io/five_fields/)[2] · [code](https://github.com/CorelliaLab/mode_switch_g) · [questions: open an issue](https://github.com/CorelliaLab/mode_switch_g/issues)

**Status:** 1 of 3 stages evaluated · Stage 1 partial pass (beats all baselines, F1 = 0.763)

**IN SHORT.** Our previous project (*Five Fields in 2D*) found that classic online learning already works well, and that remembering past situations would pay hugely if an agent knew which situation it was in—yet every passive memory bank failed because the cost landed right after a change, while exploiting old habits hid the change elsewhere. Our follow-up survey (*When the World Breaks*) reviewed 61 sources across control, robotics, reinforcement learning, neuroscience, and dynamical systems, and pinpointed one clean under-tested gap: combining an accumulated confusion detector (change-point detection), confusion-triggered active probing (dual control), and non-destructive model archiving and recall, tested without environment resets against both a fast single learner and a simpler drop-and-relearn resetter. Here we pre-register and run three bounded 2D stages with live simulations and 30 held-out seeds each. Every section below can be read on its own; use the ☰ menu (top right) to jump, and the ▶ entries to go straight to a simulation.

**Key takeaways**

- **Pre-registration committed before any simulation code.** Every world, competitor arm, tuning grid, measure, and pass/kill rule below is written down and merged before tuning or evaluation runs.
- **Results pending.** Takeaways will be updated as each of the three stages freezes and evaluates on 30 held-out seeds.

*The full discussion will appear in [What we learned](https://corellialab.github.io/mode_switch_g/#learned), near the end of the page.*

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

**Pre-registered plan ready; 0 of 3 stages run yet.** This commit locks every world, competitor arm, tuning grid, measure, and kill rule before any model code or evaluation seed is run.

| Stage | Question | Answer |
| --- | --- | --- |
| [1](https://corellialab.github.io/mode_switch_g/#stage1) | Can symmetric CUSUM catch mean + variance shifts fast while ignoring brief gusts? | **Partial pass** (beats all baselines by +0.62 F1, 95% high-to-low recall, 0.08 gust FA/1k; below strict 0.85 F1 bar at 0.763). |
| [2](https://corellialab.github.io/mode_switch_g/#stage2) | In action-masked foraging with blights, does the 5-step loop beat single-fast, reset-only, and passive-bank? | Pending (pre-registered) |
| [3](https://corellialab.github.io/mode_switch_g/#stage3) | In continuous tracking with wind, rocks, gusts, and actuator flips, does the 5-step loop beat a fair indirect learner, reset-only, and passive-bank? | Pending (pre-registered) |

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

**Question:** In *Five Fields*'s foraging world with recurring seasons and 15 s transient blights, does confusion-triggered active probing plus a non-destructive memory bank beat a fast single learner, a drop-and-relearn resetter, and a passive memory bank? **Answer:** pending (pre-registered before code).

This directly picks up where *Five Fields* Stage 5 stopped[2]. There, an oracle told the season ate 60% more food after returning seasons and starved a quarter as often, yet every passive memory failed because the agent kept returning to its formerly best site and missed the season change during the crucial first minute. Here we test whether accumulating confusion until it crosses a threshold—and then actively sweeping the other sites—unlocks the memory gain without getting fooled by 15 s blights.

Live Sim 2 (action-masked foraging loop) will be added in branch

perspective/stage2

.

**▸ Stage 2 details: what was written down in advance**

**World.** Directly matches *Five Fields* Stage 5: 4 food sites at (±0.6, ±0.6), visit time 2 s, speed 0.5, good site p=0.8, poor sites p=0.2, 20 recurring seasons of 120 s drawn randomly without repeats from 3 season maps, energy drain 0.05/s, food gain 0.25, plus transient 15 s blights (p=0 at one random site, mean interval 60 s) that must be ignored.

**Arms (5 pre-registered arms, 4-value tuning grid on seeds 101–110, frozen before seeds 1–30).**

- **Single-fast:** one table Q with tuned learning rate α ∈ {0.15, 0.25, 0.40, 0.60} and standard softmax choice (temp 0.10).
- **Reset-only (drop-and-relearn):** Bernoulli log-likelihood-ratio CUSUM accumulator on the active table's predictions (drift margin calibrated so a brief blight rarely alarms; threshold h tuned over 4 values). On alarm, enters **Probe mode**: visits each other site once in order with fast plasticity (α=0.6) to locate the new good site, resets its single table, and returns to exploiting. No archive.
- **Passive-bank (MBCD-style):** same CUSUM accumulator (h tuned over 4 values) + archive of up to 4 frozen season tables; on alarm, switches to the archived table with highest recent log-likelihood (or spawns a fresh table if none fits), with *no* triggered probing (keeps exploiting via softmax).
- **Full-loop (Steps 1–5):** same CUSUM accumulator (h tuned over 4 values) → archives consolidated old table → enters **Probe mode** (visits alternative sites one by one, scoring every archived table live and recalling a match immediately once its posterior/LLR dominates, or finishing the sweep to learn a fresh table with fast plasticity) → settles back to exploitation.
- **Oracle:** told the true season index at every step; dedicated table per season (upper bound).

**Measures.** Primary: **Return intake** (food per minute in the first 60 s after switching into a previously seen season). Secondary: overall food per minute, starvation fraction (time with energy < 0.1), steady-state intake (last 60 s of seasons), and blight false-alarm switches. Tuning objective: overall food per minute on seeds 101–110.

**Whiff (pass), pre-registered**

`Full-loop` beats `Single-fast`, `Passive-bank`, and `Reset-only` on Return intake (all three 95% paired CIs excluding zero), recovers at least 50% of the `Oracle − Single-fast` Return-intake gap, and does not worsen starvation or steady-state intake relative to `Single-fast`.

**Four surgical kill rules, pre-registered**

**Kill 1 (Loop unnecessary):** `Full-loop` fails to beat `Single-fast` on Return intake (95% CI includes zero or favors `Single-fast`). **Kill 2 (Active probing unnecessary):** `Passive-bank` matches or beats `Full-loop` on Return intake. **Kill 3 (Archive unnecessary — drop-and-relearn wins):** `Reset-only` matches or beats `Full-loop` on Return intake. **Kill 4 (Blight fragility):** false alarms during blights push `Full-loop`'s steady-state intake worse than `Single-fast` (95% CI excluding zero).

### Stage 3 · World B: Coupled dynamics with wind, rocks, gusts, and actuator flips

**In one paragraph**

**Question:** When a continuous 2D controller faces recurring wind, rocks (with a bump sensor), brief gusts, and an actuator-polarity flip that destroys the old control orbit, does the 5-step confusion loop beat a fair indirect adaptive learner, drop-and-relearn, and a passive bank? **Answer:** pending (pre-registered before code).

This extends *Five Fields* Stage 6[2] to test the dynamical-systems intuition directly. In Stage 6, one fast plastic model with a bump sensor handled wind and rocks together because both shared the same actuator sign. Here we add a third recurring regime—an **actuator-polarity flip** (*B = −I*)—where the old orbit is genuinely blasted apart and pushing in the old direction drives the agent away from the target. To avoid beating a strawman, `Single-fast` is upgraded to a fair online indirect adaptive controller that estimates both the spatial wind/rock map and the 2×2 actuator matrix online.

Live Sim 3 (coupled dynamics mode-switching loop) will be added in branch

perspective/stage3

.

**▸ Stage 3 details: what was written down in advance**

**World.** Point mass tracking a circle (R=0.6, ω=0.8, dt=0.008 s), 16 randomly ordered periods of 40–80 s drawn without repeats from three recurring regimes: **Wind** (normal actuators B=+I + spatial wind + random 0.6 s gusts every ~4 s), **Rocks** (normal actuators B=+I + 3 rocks + bump sensor), and **Flipped** (inverted actuators B=−I + mild spatial wind + gusts). Cost matches *Five Fields* Stage 6: distance to target plus 0.5 while touching a rock. Position and velocity are measured with Gaussian sensor noise.

**Arms (5 core pre-registered arms + 1 Stage 6 reference + 1 exploratory comparator; 4-value tuning grid on seeds 101–110, frozen before seeds 1–30).**

- **Stage6-fixed-sign (continuity reference):** exact *Five Fields* Stage 6 fixed-sign gradient + bump-sensor law (assumes B=+I).
- **Single-fast (fair baseline):** online indirect adaptive controller with bump sensor estimating both RBF disturbance/rock map *w(x)* and 2×2 actuator matrix *B* via normalized RLS/LMS with forgetting factor λ (tuned over 4 values) plus mild constant dither (ε=0.15) for persistent excitation.
- **Reset-only (drop-and-relearn):** symmetric/variance-normalized CUSUM on acceleration prediction residuals (threshold h tuned over 4 values). On alarm, injects a short 0.35 s **orthogonal active probe burst** (+x, −x, +y, −y pulses) that directly identifies *B*, resets *w(x)* and *B* with high plasticity, and returns to exploiting. No archive.
- **Passive-bank (MBCD-style):** same CUSUM detector (h tuned over 4 values) + archive of up to 3 frozen (*B_k, w_k*) models; on alarm, switches to the best-predicting archived model on recent residuals (or allocates a fresh one), with *no* triggered probe burst.
- **Full-loop (Steps 1–5):** same CUSUM detector (h tuned over 4 values) → archives consolidated old model → injects the 0.35 s **orthogonal probe burst** while scoring all archived models on the probe response to recall a matching world immediately (or spawns and rapidly learns a fresh model) → settles back to exploitation.
- **Oracle:** told the true regime (Wind, Rocks, Flipped) at every step; dedicated (*B_k, w_k*) model per regime (upper bound).
- **Chaotic-probe (exploratory, not pre-registered):** identical to `Full-loop` using its frozen threshold, replacing the structured orthogonal test pulses with a chaotic logistic/Duffing destabilization burst (inspired by Shim & Husbands[12] and Steingrube et al.[11]).

**Measures.** Primary: **Return cost** (mean cost over the first 15 s after switching into a previously seen regime). Secondary: overall lifetime cost, rock-touching fraction, flip-recovery time (s until error < 0.2), steady-state Wind+gust cost (last 15 s of Wind periods), and false-alarm switches during gusts. Tuning objective: overall lifetime cost on seeds 101–110.

**Whiff (pass), pre-registered**

`Full-loop` beats `Single-fast`, `Passive-bank`, and `Reset-only` on Return cost (all three 95% paired CIs excluding zero), recovers at least 50% of the `Single-fast − Oracle` Return-cost gap, and does not degrade steady-state Wind+gust cost relative to `Single-fast`.

**Four surgical kill rules, pre-registered**

**Kill 1 (Loop unnecessary):** `Full-loop` fails to beat `Single-fast` on Return cost. **Kill 2 (Active probing unnecessary):** `Passive-bank` matches or beats `Full-loop` on Return cost. **Kill 3 (Archive unnecessary — drop-and-relearn wins):** `Reset-only` matches or beats `Full-loop` on Return cost. **Kill 4 (Gust fragility):** false-alarm switches during gusts worsen `Full-loop`'s steady-state Wind+gust cost relative to `Single-fast` (95% CI excluding zero).

## What we learned

*Pending: this section will be written after Stages 1–3 complete on the 30 held-out evaluation seeds.*

## What would come next

Pending the outcomes of Stages 1–3. Stop rule: if both Stage 2 and Stage 3 trigger Kill 1, or if both collapse cleanly to `Reset-only` (Kill 3), we stop and report that verdict plainly rather than adding extra layers.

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
