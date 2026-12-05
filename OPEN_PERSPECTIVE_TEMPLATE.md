# The Open Perspective, interactive: a template

*How to make an Open Perspective as one interactive web page with live simulations, written in plain language. This is the format of [Five Fields in 2D](https://corellialab.github.io/five_fields/). It replaces the paper-first format of [slugbot's PERSPECTIVE_TEMPLATE.md](https://github.com/CorelliaLab/slugbot/blob/main/PERSPECTIVE_TEMPLATE.md) as the default. The honesty, credit, reference and licence rules from that template still apply. They are repeated below where they fit.*

**For agents: read this whole file before you start, and follow it.**

---

## 0. Carry this template forward (required)

Every new perspective must ship with this template, so the next one can be built the same way.

1. Copy **this file** (`OPEN_PERSPECTIVE_TEMPLATE.md`) into the root of the new perspective's repo, unchanged except for the "Changes to the template" log at the bottom.
2. Copy the **starter kit** in [`template/`](template/) into the new repo's root. It contains `site/index.html` (a page skeleton with every section), `site/style.css`, `site/lib/nb.js`, `site/lib/toc.js`, `site/lib/theme.js`, a demo sim (`site/sims/demo_model.js`, `site/sims/demo.js`), a demo runner (`tools/run_demo.js`), the text-version builder (`tools/page_to_md.py`), the plain-English summary skeleton (`PLAIN_SUMMARY.md`), the Pages workflow (`.github/workflows/pages.yml`), the text-version check (`.github/workflows/text-version.yml`) and the two licence files (update the copyright line). Replace the demo with your own sims, and keep the rest.
3. If you improve the format while building, change the template (this file and `template/`) in the new repo too, and add a line to "Changes to the template" at the bottom. Then the next perspective inherits the improvement.
4. The page footer links to the template file in its repo.

---

## 1. What it is

An **Open Perspective** shares an early research idea as a runnable package that the next person, or their AI agent, can pick up. It is not a preprint and makes no claim of novelty.

The **interactive** form puts the argument and the evidence on one web page that reads like a paper, but:

- **Each section can be read on its own.** A reader can jump in, take what they want, and leave, without sitting through the whole thing.
- **The simulations are the point.** Each claim sits next to a live sim with sliders, so readers can check it with their own eyes.
- **Plain language first.** Clarity matters more than anything else. Use short sentences and everyday words. Define each technical term the first time it matters, and give the technical name in brackets after the plain words: "keep learning while they work (online learning, or plasticity)".
- **Honest results.** The rules for success and failure are written down before the code. Negative results are reported as plainly as positive ones.
- **Minimal UI effort.** Use plain HTML, CSS and JavaScript with no build step and no framework. Spend the effort on the sims and the writing.

---

## 2. Page structure, in order

The skeleton in `template/site/index.html` has every one of these sections with `TODO` placeholders.

1. **Title block** (`<header class="title" id="top">`)
   - A short, catchy **title**.
   - A **subtitle that is a question** telling a stranger why to care, in plain words. Example: "How do robots keep learning after they ship?"
   - A small grey line: "An interactive paper with live simulations".
   - A byline with the authors, the full date, a code link and the issues link (see section 6).
   - A **status badge**, one line, updated after every verdict.
   - The browser tab title is the title plus the question.
2. **In short.** Four to six plain sentences: the idea, where it comes from, how it was tested, what came out, and the lead. Put technical terms here, in brackets after the plain words. End by telling readers that every section stands alone and how to use the ☰ menu.
3. **Key takeaways.** A short bullet list, news-article style, right after "In short". Each bullet starts with a bold one-line finding, followed by one or two plain sentences and a link to the stage that shows it. Include the negative results. End with a link down to "What we learned".
4. **The design at a glance.** A block diagram of the system near the top (see section 4).
5. **Words used on this page.** A glossary. Always include *whiff*, *kill* and *seed*, plus every term a newcomer would trip on. If a word could be misread (readers have misread "kill" as "skill"), say it the correct way first, then say you will use a rewording for clarity.
6. **The short answer.** The verdict in one line, a few bullets, and a table with one row per stage: question, answer (Pass / Kill / Not run), and a link.
7. **The idea being tested.** The idea in plain words. Use at most one equation, with every symbol explained in a note under it.
8. **How we tested it.** Pre-registration, seeds, the tuning budget, and what a toy world can and cannot show.
9. **The tests.** One `h3` per stage (see section 3).
10. **What we learned.** A plain-language discussion at the bottom: what we set out to test, what held up, what did not, why, what it suggests, and how far to trust it. It is a discussion, not a final verdict, and should say so.
11. **What would come next.** Numbered open questions, clearly marked as not run and not approved.
12. **The original plan** (optional). The plan as first written, folded into a `<details>` box, so readers can see what changed.
13. **References.** Numbered, each with a DOI or URL and a tag for how it was read (see section 7).
14. **Footer.** Authors and AI credit, the full date, the licences, and a link to this template.

---

## 3. Each stage (test)

Every stage follows the same pattern, so readers always know where to look:

1. **`h3` with a plain title**, e.g. "Stage 6 · Gusts, then rocks, then gusts again".
2. **"In one paragraph" box**: the question, then **Answer: Pass / Kill / pending** in bold, then two or three plain sentences on why. A reader who stops here should have the whole story.
3. **Why this test**, in a short paragraph of plain words.
4. **The live sim** (`<div class="sim" id="sim-...">`), followed by a caption: `<b>Sim N. Short title.</b>` and what each panel shows. The table of contents takes the sim's name from this caption.
5. **"Things to try"**: a numbered list. Each item is a bold instruction, then what the reader will see. Use this to walk the reader through the result in the sim itself.
6. **Details folded away**: `<details class="more">` boxes for what was written down in advance (whiff and kill rules) and for the numbers (tables with 95% ranges, the frozen commit, the runner and the data file).
7. **Verdict boxes**: `box-whiff` (green edge) for a pass and `box-kill` (red edge) for a kill. Each gives the rule, the number with its interval, and one plain sentence on what it means. Say plainly when a pass is not new: "Not new: the learning law is the classic one with a bump sensor added."

---

## 4. Figures and simulations

**Block diagram (Figure 0).** Draw it as inline SVG in the style of textbook diagrams (LSTM cell, Transformer, model-reference adaptive control):

- clean rounded boxes, colored by **role** (classes `slow`, `fast`, `mem`, `gate`, `world`);
- every arrow labeled with the **signal** it carries;
- summing and comparison junctions drawn as circles (⊕, ⊗);
- a dashed boundary around the agent;
- each block tagged with the stage that tests it;
- a key under the figure.

The caption says how to read it and how the design compares with the standard one in the field. On phones the diagram scrolls sideways inside its own box; the page itself never does.

**Every sim:**

- **A color key above the canvases, always.** Any color in a sim or chart must be named on screen (`NB.legend`). Strip charts draw a color swatch beside each line's label. Name lines directly at their ends where it helps.
- **Agent toggles.** When a sim shows several agents, give each a checkbox ("Agents shown"). Show only the main agent by default. The key, the lines and the readout follow what is shown. All agents keep running in the same world, so they stay comparable.
- **Sliders and selects** for the parameters a reader would want to try (`NB.slider`, `NB.select`, `NB.check`), plus **Reset** and **New seed** buttons. Offer a manual control where it helps, e.g. "Next world now".
- **A readout line** with the seed, the time and the key numbers.
- **Run only while visible** (`NB.whenVisible`), and size canvases to the screen (`NB.fit`).
- **Side by side when comparing.** When the point is "A beats B", put A and B in the same world with the same seed.
- **No hidden patterns.** If the world changes over time, offer a random schedule (random order and random timing) and use it for the results, so an agent cannot learn the schedule itself.

**Model files are shared.** Each sim has a `*_model.js` with no drawing code (UMD: `module.exports` in Node, `window.X` in the browser). The page view and the Node runner both load it, so every number on the page comes from the same code as the sliders. Use seeded random number generators, one stream per source of randomness, so different agents on the same seed meet the same world.

---

## 5. Pre-registration and honest reporting

- **Write the rules first.** Before any code for a stage, commit its question, arms, measures, tuned knobs, whiff (pass) rule and kill rule into the page. The commit message says so.
- **Seeds:** tuning seeds (e.g. 101–110) and evaluation seeds (e.g. 1–30) never overlap. Freeze the code and tuned values in a commit *before* running the evaluation seeds, and name that commit on the page.
- **Equal tuning budget:** every tuned arm gets the same number of values of one knob. Report when the best value is at the edge of the grid.
- **Strong baselines:** compare against the classic method, tuned as carefully as the new one. Include an "oracle" (told the hidden truth) to show the best any method could do.
- **Intervals:** report 95% ranges (t-intervals over seeds) and paired differences. A difference counts only if its range excludes zero.
- **Report every verdict** on the page, in the "In one paragraph" box, the short-answer table, the status badge and the key takeaways. Kills are written as plainly as passes.
- **Label exploratory numbers.** Anything measured after the run, or not pre-registered, is labeled "exploratory, not pre-registered".
- **Bounded stages.** Each new stage says in advance that it is one stage, and what happens next whether it passes or fails.
- **Every number** in the text comes from a runner in `tools/` that writes `site/data/*.json`. No hand-edited figures or numbers.
- **No invented facts.** Mark human-only information as `TODO(author)` until the author fills it in. Never invent names, affiliations or results.

---

## 6. Credit, contact and licences (from the slugbot template)

- **Byline:** `Von Simmons with Claude` (or the actual authors). Put the model, the effort setting and the AI's role in the footer, e.g. "Claude Opus 5.5 (Anthropic), AI collaborator: simulations, sweeps, drafting and site, at low reasoning effort".
- **Contact:** if the author is an independent researcher, say so, and make the repo's **issues page** the contact point. Make sure issues are enabled.
- **Who did what:** the human brings the idea, the direction, the judgments and the decisions. The AI brings the implementation and drafting. Say this in plain words, consistently in the README and on the page.
- **Commits** can carry `Co-Authored-By` trailers.
- **Licences:** code MIT (`LICENSE`); text, figures and media CC BY 4.0 (`LICENSE-DOCS.md`). Confirm the idea is the author's to release. Credit third-party material, and prefer links and embeds over copies.
- **Dates:** the full release date (month, day, year) appears in the byline and the footer.

---

## 7. References

- Number the references in a list at the bottom (`<li id="ref-key">`). Cite them in the text as `<sup class="cite"><a href="#ref-key">[n]</a></sup>`, and keep the numbers in order of the list.
- Give each a DOI or URL, plus a small tag for how it was read: `[full]`, `[partial]`, `[abstract]`, `[survey]` (taken from an earlier survey) or `[memory]` (recalled, not re-read).
- Every reference must exist. Check DOIs against the doi.org handle registry when the network allows. If a companion paper has a `refs.bib` and `check_refs.py`, run the checker.
- Link a companion paper (if any) from the byline and the reference list, and keep its source in the repo.

---

## 8. The text version for agents (`PERSPECTIVE.md`, required)

The page is built for people, and an agent reads it poorly: the sims are code, the numbers sit in fold-out boxes, and the diagram is a picture. So every perspective also ships **`PERSPECTIVE.md`** at the repo root: the whole perspective as plain markdown. An agent can fetch this one file by its link without cloning the repo.

- **Generate it from the page; never write it by hand.** Run `python3 tools/page_to_md.py` after every change to `site/index.html`, and commit both together. The script uses only the Python standard library. It converts every section, table, folded-away box, verdict and reference. For each sim it writes a link to the live page and to the sim's source files.
- **Mark up the page so the conversion is complete:**
  - `<meta name="op:site">` and `<meta name="op:repo">` in `<head>` (the live URL and the repo URL);
  - `data-src="sims/x.js sims/x_model.js"` on each `<div class="sim">`, naming its source files;
  - a `<div class="md-only">` next to every figure, describing it in words (every block and every labeled arrow). It is hidden on the page and kept in the text version.
- **CI checks it.** `.github/workflows/text-version.yml` runs `python3 tools/page_to_md.py --check` on every push and fails if `PERSPECTIVE.md` is out of date. It does not block the Pages deploy.
- Link it from the page footer ("Text version for agents and readers without a browser") and as the first row of the README's file table ("Agents: start here").

### Plain-English summary (`PLAIN_SUMMARY.md`, required)

`PERSPECTIVE.md` is complete and exact, but dense. Alongside it, ship **`PLAIN_SUMMARY.md`** at the repo root (copied from `template/PLAIN_SUMMARY.md` and filled in at wrap-up): a short, jargon-free explanation of what you set out to test, what happened in each test, and the bottom line for future researchers—written so a newcomer can understand the whole outcome in two minutes without decoding statistical shorthand or algorithm names. Link it near the top of `README.md` right next to `PERSPECTIVE.md`.

## 9. Navigation and layout

- **☰ menu, top right**, fixed and reachable from anywhere (`lib/toc.js`). Its first entry is **"In short"**, which scrolls to the very top of the page. Headings are numbered, and every simulation is listed and marked **▶** so readers can jump straight to it. The menu closes on a click, a click outside, or Escape.
- **Light/dark toggle** fixed right under the ☰ button (`lib/theme.js`, loaded in `<head>`), with a pixel-art moon or sun icon showing the mode a click switches to. It defaults to the system setting and remembers the reader's choice in their browser. Draw every sim, legend and diagram with the colour tokens (`var(--ink)`, `--c1`, `--b-fast`, ...), never fixed colours, so both modes read well; sims read the tokens each frame, so they switch live.
- **Side contents column** on wide screens (1180 px and up), with the section in view highlighted.
- **Notebook feel:** prose, grey "cells" for boxed content, `details.more` for anything long, and figures with captions. Serif body text and sans-serif UI, a calm palette, and dark mode through the colour tokens in `style.css`.
- **Phone check:** no sideways scrolling of the page at 390 px. Sims stack into one column.

---

## 10. Repo layout

```
<project>/
├── OPEN_PERSPECTIVE_TEMPLATE.md   # this file (copied forward, required)
├── template/                      # the starter kit (copied forward, required)
├── PERSPECTIVE.md                 # the text version for agents, generated from site/index.html (required)
├── PLAIN_SUMMARY.md               # jargon-free human overview of what was tested and learned (required)
├── README.md                      # one screen: what it is, live link, file table, credits
├── LICENSE, LICENSE-DOCS.md
├── site/                          # deployed to GitHub Pages as is
│   ├── index.html                 # the interactive perspective
│   ├── style.css
│   ├── lib/nb.js, lib/toc.js      # controls, legend, strip chart, seeded RNG; contents + ☰ menu
│   ├── lib/theme.js               # light/dark toggle under the ☰ button
│   ├── sims/<name>_model.js       # pure models, shared with the runners
│   ├── sims/<name>.js             # one view per sim
│   └── data/*.json                # results written by the runners
├── tools/stageN.js                # one runner per stage: tune, then evaluate
├── tools/page_to_md.py            # builds PERSPECTIVE.md from the page
├── paper/ or survey/              # companion paper, if any (source, bib, PDF, checker)
└── .github/workflows/             # pages.yml deploys site/ on every push to main; text-version.yml checks PERSPECTIVE.md
```

---

## 11. Workflow (one human with an AI collaborator)

| Step | What the agent does | What the human does |
| --- | --- | --- |
| 1. Pitch | Reads the idea and proposes a staged plan with whiff and kill rules | Brings the idea, approves the plan |
| 2. Skeleton | Copies `template/`, fills the title block, In short, glossary and diagram | Checks the framing |
| 3. Each stage | Pre-registers, builds the model and sim, tunes, freezes, evaluates, writes it up | Plays with the sim, asks questions, steers |
| 4. Wrap-up | Writes the key takeaways, "What we learned", and `PLAIN_SUMMARY.md`, and updates the status and short answer | Decides when to stop |
| 5. Release | Checks phones and dark mode, checks the deploy, fills credits | Names, affiliations, release |

Run `python3 tools/page_to_md.py` before every push so `PERSPECTIVE.md` matches the page. Push to `main` whenever a stage is ready, if the author allows it; the Pages deploy is the check. After each push, confirm that the Actions run for that commit succeeded.

---

## 12. Release checklist

- [ ] `OPEN_PERSPECTIVE_TEMPLATE.md` and `template/` are in the repo
- [ ] `PERSPECTIVE.md` is regenerated from the final page (`python3 tools/page_to_md.py --check` passes) and linked from the footer and README; every sim has `data-src` and every figure has an `md-only` description
- [ ] `PLAIN_SUMMARY.md` is filled in using plain layman's terms (no jargon walls) and linked from `README.md`
- [ ] Title is catchy and its subtitle is a plain question; tab title matches
- [ ] In short, key takeaways, glossary, diagram, short answer and "What we learned" are present and agree with each other
- [ ] Every stage has its "In one paragraph" box with an answer, a sim, things to try, folded details and a verdict box
- [ ] Every coloured sim or chart has a visible key; multi-agent sims have toggles with the main agent shown by default
- [ ] Every number comes from a runner and a data file; evaluation ran after a frozen commit
- [ ] The ☰ menu works from anywhere; "In short" goes to the very top; sims are marked ▶
- [ ] No sideways page scroll at 390 px; no console errors; the light/dark toggle works and every sim, key and diagram reads well in both modes
- [ ] References have DOIs or URLs and read-status tags; no invented entries
- [ ] AI credit, date, licences and the issues link are in the footer and README
- [ ] The Pages deploy for the last commit succeeded

---

## Changes to the template

- 2026-12-04: First version, from *Five Fields in 2D* (Von Simmons with Claude Opus 5.5).
- 2026-12-04: Added the light/dark toggle with a pixel-art icon under the ☰ button (`lib/theme.js`).
- 2026-12-04: Added the required text version for agents, `PERSPECTIVE.md`, generated by `tools/page_to_md.py` and checked in CI.
- 2026-12-05: Added the required jargon-free human summary, `PLAIN_SUMMARY.md` (and starter `template/PLAIN_SUMMARY.md`), from *Mode Switch in 2D* (Von Simmons with Gemini).

*Template derived from Five Fields in 2D and Slugbot (Von Simmons and Claude Opus 5.5, 2026). CC BY 4.0.*
