# Mode Switch in 2D — Plain-English Summary

*A jargon-free summary of what we tested, what happened, and what we learned. For the full interactive simulations see the [live page](https://corellialab.github.io/mode_switch_g/); for exact tables, confidence intervals, and code links see [`PERSPECTIVE.md`](PERSPECTIVE.md).*

---

## What we set out to test

In our previous project ([*Five Fields in 2D*](https://corellialab.github.io/five_fields/)), we noticed a clear pattern: a simple robot that just keeps learning on the fly actually does quite well. Giving it a **memory bank** of past situations *should* have helped a lot whenever an old situation came back — except every passive memory bank failed because the robot couldn't tell **when** the world had changed. It kept repeating its old habits and stayed blind to the change.

Our hypothesis for fixing that was a **five-step confusion-driven loop**:

1. **Coast on what works:** once you figure out the current world, lower plasticity so tiny hiccups don't knock you off a good policy.
2. **Build up confusion:** keep a running "something is wrong" meter so one brief gust or unlucky break doesn't freak you out — only a *lasting* change does.
3. **Flip into explore mode:** once confusion crosses a threshold, intentionally poke the world (look around or wiggle your motors) and turn learning way up.
4. **Save the old playbook:** put the old model on a shelf instead of overwriting it.
5. **Settle and recall:** if your exploration shows an old world is back, pull that old playbook off the shelf; otherwise learn a new one and go back to coasting.

---

## What we actually built and ran

First, we wrote a [61-source literature survey](survey/paper/confusion_loop_survey.pdf) (*When the World Breaks*) to see what already existed across control theory, robotics, reinforcement learning, neuroscience, and dynamical systems, and to make sure we weren't testing against weak "strawman" rivals.

Then we pre-registered and built **three live 2D simulations** and ran each one across 30 fresh held-out random worlds (after tuning on 10 separate seeds and freezing the code), comparing the five-step loop against simpler alternatives:

- **One fast continuous learner:** no confusion meter, no explore mode, no memory shelf — just constantly adapts.
- **Drop-and-relearn (`Reset-only`):** has the confusion meter and explore mode, but *throws away* the old playbook instead of keeping a memory shelf.
- **Passive memory (`Passive-bank`):** has the confusion meter and memory shelf, but *never* intentionally pokes or explores.
- **Oracle:** a cheat that is told which world is active right now, showing the upper bound of what memory could possibly win.

---

## What happened in each of the three tests

### Test 1: Can the "confusion meter" tell a real change from a quick gust?

- **Setup:** A noisy 1D error stream with sudden lasting shifts (in both average error and noise level) plus quick 5-step fakeouts ("gusts").
- **Outcome:** **Mostly worked (partial pass).** Standard alarms either tripped on gusts or completely missed when a noisy world suddenly became quiet (0% caught). The upgraded symmetric confusion meter caught **95%** of those quiet-downs and almost completely ignored gusts (12× fewer gust false alarms) — beating every baseline cleanly, though finite-sample noise kept its overall F1 (0.763) slightly shy of our strict 0.85 calibration bar.

### Test 2: Foraging for food when the rich corner moves (plus 15-second fake droughts)

- **Setup:** A 2D creature visits 4 corners for food. Every 2 minutes the rich corner moves (cycling randomly between 3 recurring season maps), while random 15-second droughts hit a corner to try to trick the creature.
- **What we hoped:** In the first 60 seconds right after an old season returns, the five-step loop would recognize it quickly, grab the old map off the shelf, and eat much more food than simpler rivals.
- **Outcome:** **Failed its main goal, but won a real side prize.**
  - **Main goal (first 60 s after a season returns):** The five-step loop basically **tied** the simple fast learner (12.42 vs. 12.45 food/min) and the drop-and-relearn resetter (12.30). Waiting ~4–5 empty visits for the confusion meter to be sure it wasn't a 15-second drought, then walking across the arena to check other corners, burned ~20 seconds — roughly how long an aggressive single learner takes to stumble onto the new corner anyway.
  - **What worked (#1):** Actively walking around to check corners **clearly beat** passive memory (+1.35 food/min), proving that deliberate probing really does fix the *Five Fields* blindness.
  - **What worked (#2, secondary surprise):** Over the *entire* 40-minute run, the five-step loop **ate the most food overall (15.71 vs. 14.91/min) and starved the least (16.4% vs. 19.2%)** of every non-oracle agent. That gain came mainly from **Step 1 (coasting with low plasticity)** keeping it locked onto the good corner through unlucky 20% misses and short droughts, whereas the jumpy fast learner kept wandering off.

### Test 3: Chasing a moving circle through wind, rocks, gusts — and suddenly flipped controls

- **Setup:** The direct test of our dynamical-systems intuition ("the world underneath breaks so the old orbit blows apart"). The world switched randomly between **Wind** (with 0.6-second gusts), **Rocks** (with a bump sensor), and **Flipped** (left becomes right, up becomes down: $B = -I$).
- **Outcome:** **The five-step loop lost decisively to a fair continuous learner.**
  - The old *Five Fields* fixed-sign controller **completely broke** when controls flipped — flung into the arena wall and stuck for the full ~60-second period.
  - Once we gave the single continuous learner a fair upgrade (letting it continuously re-estimate which way its motors push online), it **smoothly adapted through flipped controls in 1.8 seconds** and beat every discrete mode-switcher by nearly 2× (0.190 vs. 0.354 return cost; 0.106 vs. 0.214 overall).
  - Even **drop-and-relearn (`Reset-only`) beat keeping a memory shelf** (0.251 vs. 0.354 return cost). Two reasons stood out:
    1. **The gust trap:** Because random 0.6-second gusts hit harder than mild wind shifts, setting the confusion threshold low enough to catch wind changes made it false-alarm on **~25 gusts**, and each false alarm kicked the agent off the circle for a 0.35-second test burst. Setting the threshold higher stopped gust false alarms, but then it missed mild wind changes. A smooth continuous learner has no hard on/off switch — it bends with a gust and bounces right back.
    2. **Relearning was too fast:** Identifying a 2D motor flip takes only ~2 seconds, so the time spent waiting for an alarm plus running a test burst cost more than the memory shelf saved.
  - **Three things that *did* hold up in Test 3:**
    - **Active poking beat passive memory again:** cutting flip recovery time in half (3.0 s vs. 5.9 s) and making archive recalls actually happen (18.0 vs. 0.6).
    - **The memory shelf cut rock collisions by 8×** (0.16% vs. 1.31%): the fast continuous learner forgot where the rocks were whenever it spent a minute in Wind, while saved Rocks models remembered them.
    - **Exploratory dynamical-systems test:** Replacing the engineered orthogonal test wiggle (`+x, -x, +y, -y`) with a **chaotic burst** worked just as well statistically (0.330 vs. 0.354 return cost; 2.6 s vs. 3.0 s flip recovery) — showing chaotic destabilization works as an excitation probe, even though discrete switching itself lost to continuous adaptation here.

---

## The bottom line for future researchers

Because the full five-step loop lost its pre-registered primary test against both a fair continuous learner and drop-and-relearn in **both** closed-loop worlds, we followed our pre-registered stop rule and stopped here rather than bolting on extra layers.

What these experiments leave behind is a crisp boundary map:

1. **Active probing works.** Whenever you *do* use a model archive, deliberately probing the world solves the passive-memory blindness from *Five Fields* — and chaotic bursts work about as well as engineered probes.
2. **Low-plasticity coasting works.** Freezing or slowing updates once a model settles protects good policies against noise and short blights (best overall foraging intake) and preserves obstacle memory (8× fewer rock crashes).
3. **Why hard mode-switching + archiving lost in 2D:** In low-dimensional worlds where a fair continuous adaptive learner can relearn from scratch in ~2 seconds and ride out gusts smoothly, the overhead of a discrete alarm threshold and open-loop probe burst outweighs recall savings.
4. **Where this idea is actually worth revisiting next:**
   - **Soft, continuous surprise modulation** (gradually dialing up curiosity/plasticity with accumulated confusion instead of a hard on/off kick).
   - **Worlds where relearning from scratch is genuinely slow or non-convex** (e.g., high-dimensional multi-joint locomotion where a broken limb requires a whole new gait, or large maps where re-exploration takes minutes rather than 2 visits).
   - **Safety-critical obstacle tasks** where crashing into rocks carries severe cost rather than a small penalty, making the 8× collision reduction of frozen specialist maps decisive on its own.
