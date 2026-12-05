# Survey: Confusion-Driven Mode Switching, Active Probing, and Non-Destructive Memory

This folder holds the survey paper, bibliography, deterministic reference checker, reference audit, and one-page summary produced as the grounding step after [`CorelliaLab/five_fields`](https://github.com/CorelliaLab/five_fields).

## Contents

- [`paper/confusion_loop_survey.pdf`](paper/confusion_loop_survey.pdf) — compiled survey paper (LaTeX source: [`paper/confusion_loop_survey.tex`](paper/confusion_loop_survey.tex)).
- [`paper/refs.bib`](paper/refs.bib) — 61 verified BibTeX entries, each tagged with `readstatus = {full | partial | abstract | memory}` and `verifynote` where relevant.
- [`paper/tools/check_refs.py`](paper/tools/check_refs.py) — deterministic offline + online reference checker (checks keys, required fields, `readstatus`, DOI registration via `doi.org/api/handles/`, and title overlap via `doi.org` CSL-JSON).
- [`REFERENCES_AUDIT.md`](REFERENCES_AUDIT.md) — per-source read ledger, claims supported, online verification log, search waves, and backward/forward citation-chasing trail.
- [`SUMMARY.md`](SUMMARY.md) — one-page summary of closest prior work, remaining gaps, connection to `five_fields` Stage 6, and go/no-go verdict with kill criteria.

## Rebuilding and Checking

```bash
# Offline reference check (deterministic, no network)
python3 survey/paper/tools/check_refs.py

# Online DOI handle + CSL-JSON title verification
python3 survey/paper/tools/check_refs.py --online

# Compile PDF (requires TeX Live)
cd survey/paper
pdflatex confusion_loop_survey.tex
bibtex confusion_loop_survey
pdflatex confusion_loop_survey.tex
pdflatex confusion_loop_survey.tex
```

## Licenses

- Code (`paper/tools/check_refs.py`): MIT ([`LICENSE`](LICENSE)).
- Paper, tables, audit, and summary: CC BY 4.0 ([`LICENSE-DOCS.md`](LICENSE-DOCS.md)).
