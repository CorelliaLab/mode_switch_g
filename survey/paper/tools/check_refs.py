#!/usr/bin/env python3
"""Deterministic reference checker (adapted from five_fields / slugbot, MIT).

Offline checks (always run, no network, same result every time):
  - every \\cite key in paper/*.tex exists in refs.bib
  - no duplicate keys in refs.bib
  - every entry has the required fields for its type
  - every entry has a DOI or a URL; DOIs are well-formed (10.xxxx/...), no "https://doi.org/" prefix
  - warns about bib entries that are never cited
  - every entry has readstatus = full | partial | abstract | memory (what was actually read)
  - prints a read-status summary, and lists entries carrying a verifynote

Online checks (--online):
  - resolve each DOI via https://doi.org/api/handles/ AND verify title overlap via doi.org CSL-JSON
  - resolve each URL-only entry with an HTTP request

Exit code 0 = clean, 1 = errors. Standard library only.
"""
import json
import pathlib
import re
import sys
import urllib.error
import urllib.parse
import urllib.request

HERE = pathlib.Path(__file__).resolve().parent
PAPER = HERE.parent
BIB = PAPER / "refs.bib"

REQUIRED = {
    "article": ["author", "title", "journal", "year"],
    "inproceedings": ["author", "title", "booktitle", "year"],
    "book": ["author", "title", "publisher", "year"],
    "misc": ["author", "title", "year"],
    "incollection": ["author", "title", "booktitle", "year"],
    "techreport": ["author", "title", "institution", "year"],
}
DOI_RE = re.compile(r"^10\.\d{4,9}/\S+$")
READSTATUS = {"full", "partial", "abstract", "memory"}


def parse_bib(text):
    entries, errors = {}, []
    for m in re.finditer(r"@(\w+)\s*\{\s*([^,\s]+)\s*,", text):
        etype, key = m.group(1).lower(), m.group(2)
        depth, i = 1, m.end()
        while i < len(text) and depth:
            depth += {"{": 1, "}": -1}.get(text[i], 0)
            i += 1
        body = text[m.end(): i - 1]
        fields = {}
        for fm in re.finditer(r"(\w+)\s*=\s*\{((?:[^{}]|\{[^{}]*\})*)\}", body):
            fields[fm.group(1).lower()] = fm.group(2).strip()
        if key in entries:
            errors.append(f"duplicate key: {key}")
        entries[key] = (etype, fields)
    return entries, errors


def cited_keys():
    keys = {}
    for tex in sorted(PAPER.glob("*.tex")):
        for m in re.finditer(r"\\cite[pt]?\*?(?:\[[^\]]*\])?\{([^}]*)\}", tex.read_text()):
            for k in m.group(1).split(","):
                k = k.strip()
                if k:
                    keys.setdefault(k, tex.name)
    return keys


def norm_words(s):
    s = re.sub(r"[{}\\]", "", s.lower())
    return {w for w in re.findall(r"[a-z0-9]+", s) if len(w) > 2}


def doi_check(doi, expected_title):
    """Check DOI handle registration and CSL-JSON title match."""
    handle_url = f"https://doi.org/api/handles/{urllib.parse.quote(doi)}"
    req = urllib.request.Request(handle_url, headers={"User-Agent": "refcheck/1.0"})
    try:
        with urllib.request.urlopen(req, timeout=20) as r:
            if json.load(r).get("responseCode") != 1:
                return False, "not registered"
    except urllib.error.HTTPError as e:
        return (False, f"HTTP {e.code}") if e.code == 404 else (None, f"HTTP {e.code}")
    except Exception as e:
        return None, e.__class__.__name__

    csl_url = f"https://doi.org/{urllib.parse.quote(doi)}"
    csl_req = urllib.request.Request(
        csl_url,
        headers={
            "Accept": "application/vnd.citationstyles.csl+json",
            "User-Agent": "refcheck/1.0",
        },
    )
    try:
        with urllib.request.urlopen(csl_req, timeout=20) as r:
            meta = json.load(r)
        got_title = meta.get("title", "")
        if got_title and expected_title:
            w_exp = norm_words(expected_title)
            w_got = norm_words(got_title)
            overlap = len(w_exp & w_got) / max(1, min(len(w_exp), len(w_got)))
            if overlap < 0.5:
                return False, f"title mismatch (got: {got_title[:60]!r})"
        return True, "DOI registered + title verified"
    except Exception:
        return True, "DOI registered (CSL-JSON unavailable)"


def check_online(entries):
    errors = []
    for key, (_, f) in sorted(entries.items()):
        if "doi" in f:
            ok, msg = doi_check(f["doi"], f.get("title", ""))
            if ok is True:
                print(f"  ok  {key} -> {msg}")
            elif ok is False:
                errors.append(f"{key}: DOI {f['doi']} failed: {msg}")
            else:
                errors.append(f"{key}: could not query doi.org for {f['doi']} ({msg})")
            continue
        target = f.get("url")
        if not target:
            continue
        req = urllib.request.Request(target, method="HEAD", headers={"User-Agent": "refcheck/1.0"})
        try:
            with urllib.request.urlopen(req, timeout=20) as r:
                code = r.status
        except urllib.error.HTTPError as e:
            code = e.code
        except Exception as e:
            errors.append(f"{key}: could not reach {target} ({e.__class__.__name__})")
            continue
        if code >= 400 and code not in (403, 405, 418, 429):
            errors.append(f"{key}: {target} returned HTTP {code}")
        else:
            print(f"  ok  {key} -> HTTP {code}")
    return errors


def main():
    online = "--online" in sys.argv
    entries, errors = parse_bib(BIB.read_text())
    warnings = []
    for key, (etype, f) in sorted(entries.items()):
        for field in REQUIRED.get(etype, ["author", "title", "year"]):
            if not f.get(field):
                errors.append(f"{key}: missing field '{field}'")
        if not f.get("doi") and not f.get("url"):
            errors.append(f"{key}: needs a doi or url")
        if f.get("doi") and not DOI_RE.match(f["doi"]):
            errors.append(f"{key}: malformed doi '{f['doi']}' (use the bare 10.xxxx/... form)")
        if f.get("readstatus") not in READSTATUS:
            errors.append(f"{key}: readstatus must be one of {sorted(READSTATUS)}")
        if f.get("year") and not re.fullmatch(r"\d{4}", f["year"]):
            errors.append(f"{key}: year should be four digits")
    cited = cited_keys()
    for k, src in sorted(cited.items()):
        if k not in entries:
            errors.append(f"{src}: \\cite{{{k}}} has no entry in refs.bib")
    for k in sorted(set(entries) - set(cited)):
        warnings.append(f"{k}: in refs.bib but never cited")
    if online:
        print("Resolving DOIs and URLs...")
        errors += check_online(entries)
    counts = {}
    for _, f in entries.values():
        counts[f.get("readstatus", "?")] = counts.get(f.get("readstatus", "?"), 0) + 1
    print("read status:", ", ".join(f"{k}={v}" for k, v in sorted(counts.items())))
    for key, (_, f) in sorted(entries.items()):
        if f.get("verifynote"):
            print(f"note: {key}: {f['verifynote']}")
    for w in warnings:
        print("warning:", w)
    for e in errors:
        print("ERROR:", e)
    print(f"{len(entries)} entries, {len(cited)} cited keys, {len(errors)} errors, {len(warnings)} warnings")
    sys.exit(1 if errors else 0)


if __name__ == "__main__":
    main()
