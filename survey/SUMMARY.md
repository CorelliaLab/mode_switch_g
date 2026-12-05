# One-Page Summary: Confusion-Driven Learning Loop Survey

**Companion paper:** [`survey/paper/confusion_loop_survey.pdf`](paper/confusion_loop_survey.pdf) (source: [`confusion_loop_survey.tex`](paper/confusion_loop_survey.tex))
**Authors:** Von Simmons and Gemini (Google DeepMind) · **Date:** December 5, 2026
**Evidence base:** 61 verified sources (39 read in full, 2 in part, 19 abstract/metadata, 1 memory with verified record; 0 checker errors).

---

## 1. Is the Five-Step Loop New? (Closest Prior Work)

**No—every individual step is mature, and near-complete assemblies already exist across four communities.** Their reported failure modes are more informative than their successes:

| Closest system | What it covers | What breaks or is missing |
| :--- | :--- | :--- |
| **MBCD** (Alegre et al., 2021) | Exploit + MCUSUM on neural ensembles + online model creation + SAC policy recall | **No triggered active probing**; needs warm-up per new context; diagonal Gaussian assumption. |
| **ENA** (Vicco Zarate & Vicco, 2026) | Closest 5-step RL match: PM-CUSUM / 64-step wavelet chirp + failure-driven Plasticity + frozen Hall of Fame + BPR recall | Linear transition models misfire on **30/30** HalfCheetah seeds; chirps + candidate evals consume ~85% of steps and **require simulator resets**; slower than PPO, far lower HalfCheetah return than SAC; authors leave open whether dynamic effort beats uniform effort. |
| **MOLe** (Nagabandi et al., 2019) | MAML dynamics prior + online CRP EM mixture + MPC recall | Needs offline meta-training over a task distribution + known reward; no active probing. |
| **Dual SMPC** (Arcari et al., 2020) | Exploit + mode posterior + automatic active probing when risk enters horizon | Fixed offline mode set; full state observation; heuristic probability floor (0.05); exponential scenario tree. |
| **RTE / APROL** (Chatzilygeroudis 2018; Kaushik 2020) | Strongest **physical-robot** reset-free recovery (18-DOF hexapod) | Heavy offline MAP-Elites simulator priors (300k–500k evals each); $O(N^3)$ GPs; assumes one stationary damage per mission. |
| **COIN** (Heald et al., 2021) | Sticky HDP-HMM unifying memory creation, updating (*proper learning*) and recall (*apparent learning*) | Passive 1D scalar force-field trials; no active exploration policy. |
| **Steingrube 2010; Shim & Husbands 2015** | Closest to the **DST intuition**: positive-feedback / crisis-route chaotic escape when an orbit fails (real 18-DOF hexapod in 2010; reflex landscape warping in 2015) | Slow blind/chaotic search without priors; **no non-destructive discrete recall bank** (and Di Paolo 2000 shows single-manifold homeostatic plasticity hardens and cannot re-adapt on reversal). |

---

## 2. Connection to `five_fields` Stage 6

- **Why Stage 6's single plastic model won:** Giving the 1980s gradient law a bump sensor supplied a dense, local, sign-consistent teaching signal where wind and rock avoidance could coexist in one parameter vector (7.2% rock contact vs. 24% classic control; +1% wind cost). Passive memory failed (61% match; 0.117 vs. 0.117 return cost; oracle 0.098) because the single model relearned faster than passive detection could confirm the shift.
- **Why foraging (Stages 2b/2c/5) was different:** Exploitative actions *masked* the shift (the exact dual-control / non-identifiability bottleneck of Feldbaum 1961, Meijer & Rantzer 2026, and Padakandla et al. 2020), leaving a +60% oracle food gap that passive banks could not capture.
- **Rule of thumb:** Whenever a cheap sensor provides a direct, sign-consistent teaching signal and one model can hold the regimes together, **do not add mode switching or memory**. The loop can only pay under **action-masked feedback**, **incompatible control signs/basins** (e.g., inverted actuators), or **slowly relearned recurring regimes**.

---

## 3. Genuine Gaps Remaining

1. **G1 — Reset-free active probing + online model creation/recall:** Systems with online creation/recall (`MBCD`, `MOLe`, `COIN`) do not probe; systems that probe (`Dual SMPC`, `ENA`) either fix the model bank offline or require simulator resets.
2. **G2 — Variance- and contact-robust confusion detection:** Standard CUSUM breaks under bidirectional error-variance shifts (Ahad et al. 2024), and linear residual models misfire on contact-rich dynamics (`ENA` 2026).
3. **G3 — Unproven against drop-and-relearn and strong fast learners:** Almost no multi-model RL paper tests whether **archive-and-recall** beats **detect-probe-and-reset** (`R-BOCPD-UCRL2` / voice-memo drop-and-relearn) or Stage 6's fast plastic learner.
4. **G4 — Physical-robot recurring-regime tests without offline simulator banks.**

---

## 4. Verdict: **Conditional Go** (Run the Cheap 2D Kill Test First)

**Do not** build a complex robot architecture yet. **Do** run a cheap, pre-registered 2D kill test on two worlds where Stage 6's single learner is actually exposed—**World A** (action-masked foraging + 15 s transient blights) and **World B** (Stage 6 wind/rocks + *actuator polarity flip* + 3 s gusts)—comparing five arms over 30 fresh seeds:

1. `Single-fast` (tuned Stage 6 learner + mild constant $\epsilon$ exploration),
2. `Reset-only` (symmetric CUSUM $\to$ brief active probe + weight reset; *drop-and-relearn*),
3. `Passive-bank` (symmetric CUSUM + archive/recall, *no* triggered probe),
4. `Full-loop` (Steps 1–5: symmetric CUSUM $\to$ triggered active probe + fast plasticity $\to$ archive + recall),
5. `Oracle` (true regime label + archived models).

**Kill criteria:** Kill the full loop if `Full-loop` fails to beat `Single-fast` on returning regimes (95% CI), fails to beat `Passive-bank` (probing doesn't pay), fails to beat `Reset-only` (archiving doesn't pay—collapsing cleanly to drop-and-relearn), or suffers false-alarm switches on gusts/blights that worsen steady-state cost below `Single-fast`.
