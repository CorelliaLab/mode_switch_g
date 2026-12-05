# References Audit

Audit of all **61** sources in [`paper/refs.bib`](paper/refs.bib) cited by [`paper/confusion_loop_survey.tex`](paper/confusion_loop_survey.tex).

- **Date:** December 5, 2026
- **Automated check (`python3 survey/paper/tools/check_refs.py --online`):** `61 entries, 61 cited keys, 0 errors, 0 warnings`
- **Read-status breakdown:** `full = 39`, `partial = 2`, `abstract = 19`, `memory = 1` (67% full or partial).
- **Online verification method:** Every DOI entry was checked against both `https://doi.org/api/handles/<doi>` (registration) and `https://doi.org/<doi>` with `Accept: application/vnd.citationstyles.csl+json` (title overlap $\ge 50\%$). Every URL-only entry returned a live HTTP 200 response.

---

## 1. Search Strategy, Query Log, and Citation Chasing

### Search waves (December 5, 2026)

1. **Wave 1 — Core tracks (change detection, dual control, MMAC, non-stationary RL, neuroscience, ART):**
   - `CUSUM change point detection adaptive control reinforcement learning non-stationary`
   - `Bayesian online changepoint detection non-stationary MDP reinforcement learning`
   - `dual control active probing adaptive MPC survey`
   - `multiple model adaptive control switching mixing robust survey`
   - `unexpected uncertainty locus coeruleus norepinephrine adaptive gain exploration plasticity`
   - `adaptive resonance theory reinforcement learning continual learning survey`
   - `non-stationary reinforcement learning context detection model bank recall`
2. **Wave 2 — Novelty stress-test (looking for prior full 5-step loops):**
   - `"minimum-delay adaptation" "non-stationary" CUSUM Alegre MBCD`
   - `online continual model-based RL Chinese restaurant process MOLe Nagabandi`
   - `change point detection triggered exploration memory bank recall robot`
   - `reset-free robot damage recovery MAP-Elites Gaussian process RTE APROL`
   - `Bayesian policy reuse non-stationary continual RL`
   - `evolutionary neuroplastic agent change detection Hall of Fame Bayesian policy reuse`
   - `symmetric CUSUM variance change sequential change detection`
3. **Wave 3 — Neuroscience, metaplasticity, and cognitive task-set/contextual inference:**
   - `contextual inference motor learning COIN Heald Lengyel Wolpert`
   - `metaplastic synapses surprise detection adaptive learning Iigaya`
   - `locus coeruleus active inference prediction error Sales Friston`
   - `latent cause inference memory modification Gershman Monfils Niv`
   - `pupil linked arousal learning dynamics change point probability Nassar Gold`
   - `cognitive control creating clustering task-set structure Collins Frank`
   - `change detection multiple controllers dynamic environments Pearson Platt`
4. **Wave 4 — Dynamical systems theory (manifold collapse, ultrastability, chaotic escape):**
   - `Ashby ultrastability homeostatic adaptation visual inversion Di Paolo`
   - `chaotic exploration locomotion adaptive bifurcation Shim Husbands`
   - `self-organized adaptation chaos control walking robot Steingrube Manoonpong`
   - `instabilities phase transitions critical slowing down Kelso HKB`
   - `chaotic itinerancy attractor ruins "I don't know" Tsuda Freeman`
   - `dynamical systems perspective agent environment interaction Beer 1995`

### Backward and forward citation chasing

- From **da Silva et al. (2006) `RL-CD`** $\to$ chased forward to **Padakandla et al. (2020) `Context-QL`**, **Alegre et al. (2021) `MBCD`**, **Khetarpal et al. (2022) CRL review**, and **Vicco Zarate & Vicco (2026) `ENA`**.
- From **Adams & MacKay (2007) `BOCPD`** $\to$ chased forward to **Nassar et al. (2010, 2012)** and **Mahfoud, Alami & Moulines (2023) `R-BOCPD-UCRL2`**.
- From **Page (1954)** / **Lorden (1971)** / **Basseville & Nikiforov (1993)** $\to$ chased forward to **Ahad, Davenport & Xie (2024) `DAS-CUSUM`** and **Alegre et al. (2021) `MBCD`**.
- From **Feldbaum (1960/1961)** / **Bar-Shalom & Tse (1974)** $\to$ chased forward to **Mesbah (2018)**, **Arcari et al. (2020)**, and **Meijer & Rantzer (2026)**.
- From **Morse (1996)** / **Narendra & Balakrishnan (1997)** $\to$ chased forward to **Anderson et al. (2000)**, **Hespanha, Liberzon & Morse (2003)**, **Fekri, Athans & Pascoal (2006) `RMMAC`**, and **Kuipers & Ioannou (2010) `AMC`**.
- From **Wolpert & Kawato (1998)** / **Haruno et al. (2001) `MOSAIC`** $\to$ chased forward to **Pearson & Platt (2013)** and **Heald, Lengyel & Wolpert (2021) `COIN`**.
- From **Ashby (1960)** / **HKB (1985)** / **Beer (1995)** $\to$ chased forward to **Di Paolo (2000)**, **Kelso (2010)**, **Steingrube et al. (2010)**, **Shim & Husbands (2012, 2015)**, and **Tsuda (2013)**.

### Errors caught and fixed during verification

Automated CSL-JSON title checking caught **5 initially mistyped DOIs** (all resolved to wrong papers) plus **1 filename/paper mismatch** before writing `refs.bib`:
1. `mesbah2018`: mistyped `10.1016/j.arcontrol.2018.04.003` $\to$ corrected to `10.1016/j.arcontrol.2017.11.001` (verified from PDF header & CSL-JSON).
2. `hespanha2003`: mistyped `10.1109/MCS.2003.1251181` $\to$ corrected to `10.1016/S0167-6911(02)00342-0` (*Systems & Control Letters* 49(1):49–65).
3. `kuipers2010`: mistyped `10.1109/TAC.2010.2041684` $\to$ corrected to `10.1109/TAC.2010.2042345` (verified from PDF header & CSL-JSON).
4. `britodasilva2019`: mistyped `10.1016/j.neunet.2019.08.033` (a 2020 paper by the same authors) $\to$ corrected to `10.1016/j.neunet.2019.09.012` (*Neural Networks* 120:167–203).
5. `chatzilygeroudis2018`: mistyped `10.1016/j.robot.2017.11.008` $\to$ corrected to `10.1016/j.robot.2017.11.010` (*Robotics and Autonomous Systems* 100:236–250).
6. `khomami2026`: an arXiv PDF downloaded under a scratch filename `canonaco2024_cpd.txt` turned out on full-text reading to be Khomami & Vassileva (`arXiv:2609.05298`, Sept. 2026), not Canonaco et al.; it is cited accurately under `khomami2026`.
7. `kuipers2010` extraction note: `pdftotext` dropped inline math symbols and Table I numerical entries from the IEEE PDF, so only the legible prose results and limits were used in the survey.

---

## 2. Per-Source Audit Table (All 61 Entries)

| Key | Year | Read Status | Where Read / Verified | Exact Claims Supported in Paper | Online Check |
| :--- | :---: | :---: | :--- | :--- | :--- |
| `simmons2026fivefields` | 2026 | `full` | Cloned repo (`PERSPECTIVE.md`, `plasticity_survey.tex`) | Four leads from 2D sims; Stage 2/2b/2c/5 foraging (+60% oracle food, 47% first-min match); Stage 6 bump-sensor pass (7.2% vs. 24% rocks, +1% wind) and memory kill (61% match, 0.117 vs. 0.117, oracle 0.098). | HTTP 200 |
| `page1954` | 1954 | `abstract` | DOI CSL-JSON; cited in Basseville, Ahad, Alegre | Original CUSUM cumulative log-likelihood ratio test. | DOI + title |
| `lorden1971` | 1971 | `abstract` | DOI CSL-JSON; cited in Ahad (2024), Alegre (2021) | Asymptotic minimax optimality of CUSUM for worst-case detection delay under ARL bound. | DOI + title |
| `basseville1993` | 1993 | `abstract` | HAL record `hal-00008518` | Textbook synthesis of CUSUM, GLR, and dynamical residual generation. | HTTP 200 |
| `adams2007` | 2007 | `full` | Full arXiv PDF (`0710.3742`) via subagent | Exact causal run-length posterior $r_t$; i.i.d. segments with independent post-change parameters (forgets past regimes); $O(t)$ space/time complexity quote. | DOI + title |
| `alami2023` | 2023 | `full` | Full arXiv PDF (`2304.00232`) via subagent | Multinomial `R-BOCPD-UCRL2`, FAR $\le\delta$, $\tilde{O}(\sqrt{T})$ regret, bias toward radical TV shifts quote, global wipe on local shift, synthetic MDPs only. | DOI + title |
| `ahad2024` | 2024 | `full` | Full PMC XML (`PMC12002415`) via subagent | LLR CUSUM/GLR variance asymmetry quote; `DAS-CUSUM` KL symmetrization, look-ahead latency floor $w$ ($w\ge 20$ sim, $w=300$ wheelchair pressure mat), univariate i.i.d. Gaussian theory. | DOI + title |
| `khomami2026` | 2026 | `full` | Full arXiv PDF (`2609.05298`) via subagent | PPR (SMA+EMV+KSWIN) on MARL returns; opening question quote; ~250-episode (~6.2k-step) delay, 8–11 pre-shift false alarms, brittle sensitivity–stability trade-off. | DOI + title |
| `feldbaum1960` | 1961 | `memory` | Verified bibliographic record (1960 Russian / 1961 English); cited in Mesbah (2018) & Meijer (2026) | Founding definition of dual control (directing + probing roles of control inputs). | HTTP 200 |
| `barshalom1974` | 1974 | `abstract` | DOI CSL-JSON; cited in Mesbah (2018) | Formalization of dual effect and failure of certainty-equivalence separation. | DOI + title |
| `mesbah2018` | 2018 | `full` | Full PDF (`arcontrol.2017.11.001`) via subagent | Survey of implicit vs. explicit dual SMPC; quotes on standard MPC inability to learn actively and EDC lacking improvement guarantees; cautious turn-off vs. CE bursting; distillation failure. | DOI + title |
| `arcari2020` | 2020 | `full` | Full arXiv PDF (`1912.10114v2`) via subagent | Dual SMPC with $L$-step branching dual tree + exploitation tail; Cessna 75% gain fault probed at $k=40$; $(N_s n_m)^L$ scaling; quote on heuristic 0.05 probability floor and variance cap. | DOI + title |
| `meijer2026` | 2026 | `full` | Full arXiv PDF (`2608.20073`) via subagent | Quotes on Feldbaum probing and optimal-feedback non-identifiability ($\log T$ vs. $\sqrt{T}$ phase transition); randomized minimax dual control SDP; single-input known-$A$ LTI limit. | DOI + title |
| `lanillos2021` | 2021 | `full` | Full arXiv PDF (`2112.01871`, main text) via subagent | Robotics Active Inference survey; EFE extrinsic + epistemic exploration; goal-biased belief false alarms quote; open intrinsic/extrinsic balance. | DOI + title |
| `pearcehall1980` | 1980 | `abstract` | DOI CSL-JSON | Classical surprise/prediction-error scaling of Pavlovian associability (learning rate). | DOI + title |
| `sutton1992` | 1992 | `full` | Full author PDF (`sutton-92a.pdf`) read directly | IDBD per-weight meta-gradient step-size adaptation; ~60% MSE reduction (3.5 to 1.5), $\alpha\approx 0.13$ relevant / $<0.007$ irrelevant; linear single unit only. | HTTP 200 |
| `yudayan2005` | 2005 | `full` | Full PDF (`neuron.2005.04.026`) via subagent | ACh = expected uncertainty, NE = unexpected uncertainty; quote on ACh monotonically setting NE switch threshold; blurred line & passive 10-trial reset window. | DOI + title |
| `astonjones2005` | 2005 | `full` | Full PDF (`annurev.neuro.28`) via subagent | Adaptive Gain Theory: phasic (exploit) vs. tonic LC-NE (disengage/explore) quotes; positive-feedback utility drop quote; tonic optimality still unproved formally. | DOI + title |
| `bouretsara2005` | 2005 | `abstract` | DOI CSL-JSON; cited in Sales (2019) | LC-NE network-reset theory. | DOI + title |
| `dayanyu2006` | 2006 | `abstract` | DOI CSL-JSON; cited in Sales (2019) | Phasic NE as a neural interrupt signal for unexpected events. | DOI + title |
| `behrens2007` | 2007 | `abstract` | DOI CSL-JSON; cited in Nassar (2012), Iigaya (2016) | Human learning rates track environmental volatility in ACC. | DOI + title |
| `nassar2010` | 2010 | `abstract` | PMC2945906 summary + DOI CSL-JSON; model read in full in Nassar (2012) | Original reduced Bayesian delta-rule model for belief updating under changepoints. | DOI + title |
| `nassar2012` | 2012 | `full` | Full PMC XML (`PMC3386464`) via subagent | Reduced Bayesian $\alpha_t = \tau_t + (1-\tau_t)\Omega_t$; pupillometry quote ($n=30+22$, CPP $p<0.001$, RU $p<0.05$); causal auditory switch $+0.113$ LR boost ($p<0.01$); discards history. | DOI + title |
| `iigaya2016` | 2016 | `full` | Full PMC XML (`PMC5017896`) read directly | Metaplastic cascade synapses + surprise detection boosting plasticity without explicit volatility estimation; overwrites prior contingencies rather than archiving. | DOI + title |
| `sales2019` | 2019 | `full` | Full PMC XML (`PMC6334975`) via subagent | SAPE-driven LC Active Inference modulating Dirichlet decay $\alpha$; emergent phasic/tonic quote; destructive forgetting of single model; reward-omission discrepancy. | DOI + title |
| `nikishin2022` | 2022 | `full` | Full arXiv PDF (`2205.07802`) via subagent | Primacy bias quote; periodic resets + preserved replay buffer (Atari 0.380$\to$0.478, DMC state 501$\to$656, pixel 569$\to$762); stationary only, blind schedule, post-reset collapse quote. | DOI + title |
| `dohare2024` | 2024 | `abstract` | DOI CSL-JSON; also audited in `five_fields` | Progressive loss of plasticity in continual deep learning. | DOI + title |
| `morse1996` | 1996 | `abstract` | DOI CSL-JSON; framework read in Anderson (2000) & Hespanha (2003) | Foundational deterministic supervisory switching control over families of set-point controllers. | DOI + title |
| `narendra1997` | 1997 | `abstract` | DOI CSL-JSON; discussed in Fekri (2006) & Haruno (2001) | Foundational multiple-model adaptive control combining fixed and adaptive models. | DOI + title |
| `anderson2000` | 2000 | `full` | Full author PDF (`mmodel.pdf`) via subagent | Finite controller coverings via $\nu$-gap and Zames $\epsilon$-entropy; negative impossibility for unrestricted $H_\infty$ balls; non-conservatism quote. | HTTP 200 |
| `hespanha2003` | 2003 | `partial` | Author PDF (`ppsurvey.pdf`, Abstract, Secs. 1–2, 4.2, 5) read directly | Logic-based supervisory switching quote; dwell-time/hysteresis; avoiding convex-hull loss of stabilizability. | DOI + title |
| `fekri2006` | 2006 | `full` | Full author PDF (`1524_J2.pdf`) via subagent | RMMAC & RMMAC/XI; 2–5$\times$ RMS gain over GNARC; BPM undefined for unstable plants quote; 2.6–3.4 s mismatch instability; $100\times$ disturbance-intensity confusion; passive PE. | DOI + title |
| `kuipers2010` | 2010 | `full` | Full IEEE PDF via subagent (prose legible; inline math/Table I stripped by extractor) | Adaptive Mixing Control (AMC); survives $100\times$ off-nominal disturbance; quote on slower response to dramatic changes than switching; Q-blending bursting. | DOI + title |
| `wolpert1998` | 1998 | `abstract` | DOI CSL-JSON; full implementation read in Haruno (2001) | Original proposal of multiple paired forward/inverse models for motor control. | DOI + title |
| `haruno2001` | 2001 | `full` | Full PDF (`haruno2001_mosaic.txt`) via subagent | MOSAIC & HMM-MOSAIC; error ratio 0.32–0.44; fixed $n$; quotes on Gradient-MOSAIC spurious spikes and extrapolation outside convex hull. | DOI + title |
| `pearson2013` | 2013 | `full` | Full PMC XML (`PMC3565226`) read directly | Conceptual synthesis linking ACC/CGp error accumulation and change detection to multiple-controller architectures. | DOI + title |
| `gershman2010` | 2010 | `abstract` | DOI CSL-JSON; expanded framework read in full in Gershman (2017) | Foundational latent-cause model of Pavlovian extinction and renewal. | DOI + title |
| `gershman2017` | 2017 | `full` | Full PMC XML (`PMC5391211`) via subagent | Time-sensitive ddCRP latent-cause model; dual role of prediction error; quote on intermediate `sweet spot` (update vs. spawn new cause); Pavlovian simulations only. | DOI + title |
| `collins2013` | 2013 | `full` | Full PDF (`collins2013_taskset.txt`) via subagent | CRP task-set clustering + 2-loop corticostriatal network with PFC–STN conflict brake; human Exp 1 & 2 ($N=33, 35$); quote on stationary context-to-task-set assumption. | DOI + title |
| `heald2021` | 2021 | `full` | Full PMC XML (`PMC8809113`) via subagent | COIN (sticky HDP-HMM); human vBOT force fields ($n=40$); quotes on unified contextual inference and proper vs. apparent learning; $\Delta\text{BIC}>300$; passive 1D trials. | DOI + title |
| `carpenter1987` | 1987 | `partial` | Full PDF (`carpenter1987_art.txt`, Abstract & Secs. 1–2) read directly | ART 1 attentional/orienting architecture, vigilance reset, and stability–plasticity framing. | DOI + title |
| `tan2008` | 2008 | `abstract` | DOI CSL-JSON; reviewed in full-text Brito da Silva (2019) | TD-FALCON integrating TD RL with Fusion ART. | DOI + title |
| `britodasilva2019` | 2019 | `full` | Full arXiv PDF (`1905.11437`) via subagent | ART survey; quotes on vigilance-vs.-cluster trade-off and category proliferation; order dependence; TD-FALCON limits; single-sample mismatch. | DOI + title |
| `rosman2016` | 2016 | `full` | Full arXiv PDF (`1505.00284v2`) via subagent | Bayesian Policy Reuse (BPR-EI converging in ~15 eps across 68 tasks); global policy-space update quote; static offline library, zero plasticity, stationary trials. | DOI + title |
| `dasilva2006` | 2006 | `full` | Full ICML PDF (`dasilva2006_rlcd.txt`) via subagent | `RL-CD` quality-trace context detection + partial models; quotes on noise susceptibility and worse performance under short context durations; tabular only. | DOI + title |
| `padakandla2020` | 2020 | `full` | Full arXiv PDF (`1905.03970v4`) via subagent | `Context-QL` (ODCP + Q-tables); quotes on needing non-optimal action exploration to detect changes and assuming a known model-change pattern; RL-CD over-creation. | DOI + title |
| `alegre2021` | 2021 | `full` | Full arXiv PDF (`2105.09452`) via subagent | `MBCD` (MCUSUM on 5-MLP ensemble + SAC + policy bank); tracks oracle on 25-step Half-Cheetah switches; warm-up assumption quote; no active probing; copies prior policy. | DOI + title |
| `nagabandi2019` | 2019 | `full` | Full arXiv PDF (`1812.07671v2`) via subagent | `MOLe` (MAML + online CRP EM + MPC); +200% over continued adaptation on final crawler phase; crude single E–M step quote; needs offline meta-training & known reward. | DOI + title |
| `vicco2026` | 2026 | `full` | Full arXiv PDF (`2611.21598v2`) via subagent | `ENA` (PM-CUSUM / 64-step chirp + failure Plasticity + HoF + BPR); CartPole 83.9% / Jupiter ret. 98.6%; HalfCheetah ret. 115.6% vs. SAC 34.4% but lower return; linear misfire (30/30) and dynamic-effort open-question quotes; reset requirement (~85% steps). | DOI + title |
| `chatzilygeroudis2018` | 2018 | `full` | Full arXiv PDF (`1610.04213v4`) via subagent | `RTE` reset-free damage recovery on physical 18-DOF hexapod; quotes on offline-repertoire restriction and $O(N^3)$ GP bottleneck. | DOI + title |
| `kaushik2020` | 2020 | `full` | Full arXiv PDF (`1907.07029v3`) via subagent | `APROL` multi-prior UCB1 + GP on physical 18-DOF hexapod (100% success, up to 88% intact speed); quote on prior-vs.-reality dependence; task dim $<10$; single stationary damage. | DOI + title |
| `khetarpal2022` | 2022 | `full` | Full arXiv PDF (`2012.13490v2`) via subagent | Continual RL survey; quotes on modularity chicken-and-egg problem and reactive CPD; one-pass evaluation paradox. | DOI + title |
| `ashby1960` | 1960 | `abstract` | Springer digital reprint DOI CSL-JSON; mechanism reviewed in Di Paolo (2000) | Ultrastability: essential-variable threshold triggering step-function parameter reconfiguration. | DOI + title |
| `hkb1985` | 1985 | `abstract` | DOI CSL-JSON; equations & tests read in full in Kelso (2010) | Haken–Kelso–Bunz potential-landscape bifurcation model of bimanual phase transitions. | DOI + title |
| `beer1995` | 1995 | `abstract` | DOI CSL-JSON | Coupled agent–environment dynamical systems formulation. | DOI + title |
| `dipaolo2000` | 2000 | `full` | Full author PDF (`homeostatic_adaptation_2000.pdf`, all 10 pp.) via subagent | 8-neuron homeostatic CTRNN adapting to unseen visual inversion over 16k–54k steps; critical-period hardening and quote on no reverse adaptation upon re-inversion. | HTTP 200 |
| `steingrube2010` | 2010 | `full` | Full manuscript PDF (`NPHYS-2009-04-00611B`) via subagent | Physical 18-DOF AMOS-WD06 hexapod; 2-neuron chaotic CPG stabilizing 11 behaviors; quote on chaotic untrapping; 1D slope-gait synaptic learning; reactive-only limit. | DOI + title |
| `kelso2010` | 2010 | `full` | Full Frontiers PDF (`fnhum.2010.00023`) via subagent | Quotes on fixed point turning into repellor and switchless phase-transition switching; empirical critical slowing down and rising variance before collapse. | DOI + title |
| `shim2012` | 2012 | `abstract` | DOI CSL-JSON; follow-up read in full in Shim & Husbands (2015) | Original adaptive-bifurcation chaotic locomotion exploration architecture. | DOI + title |
| `shim2015` | 2015 | `full` | Full Frontiers HTML/text (`frobt.2015.00007`) via subagent | Performance-driven crisis chaos + proprioceptive reflex landscape warping; quotes on chaos sensitization and stabilization when $E\ge E_d$; sim-only, extrinsic fitness, no recall bank. | DOI + title |
| `tsuda2013` | 2013 | `full` | Full Scholarpedia text (`scholarpedia.4459`) via subagent | Chaotic itinerancy over attractor ruins; quote on `"I don't know"` chaotic basin enabling novel Hebbian trial-and-error without reinforcing old attractors. | DOI + title |
