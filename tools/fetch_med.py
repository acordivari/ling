#!/usr/bin/env python3
"""Fetch the Hersh et al. Mediterranean sperm whale coda deposit.

    python3 tools/fetch_med.py

Downloads to gitignored `data/med/`. Nothing is committed.

The article (Hersh, Alexiadou, Brotons, Cerda, Pirotta, Frantzis & Rendell,
Proc R Soc B 293:20260165, 2026, doi:10.1098/rspb.2026.0165) is CC BY 4.0, and
its data accessibility statement names an OSF deposit. This repo fetches on
demand and does not redistribute, matching the policy in tools/fetch_corpus.py.

Note for anyone re-deriving this: the figshare collection cited alongside the
OSF deposit (10.6084/m9.figshare.c.8509653) contains a single PDF supplement
and NO data. The per-coda inter-click intervals live only in the OSF
registration below. Checking figshare alone produces the false conclusion that
the data are unavailable.

Standard library only.
"""
import hashlib
import json
import os
import sys
import subprocess
import urllib.request

# OSF registration named in the paper's data accessibility statement.
OSF_ID = "w39rm"          # doi:10.17605/OSF.IO/W39RM
# Registrations are NOT served by /v2/nodes/ — that returns "Not found".
OSF_API = f"https://api.osf.io/v2/registrations/{OSF_ID}/files/osfstorage/"

WANTED = {
    "data_MedSpermWhales_AnalysedCodas.csv",   # 5,291 codas, ICI1-9, types, dialects
    "data_MedSpermWhales_RawCodas.csv",
    "data_MedSpermWhales_MedCarib_AnalysedCodas.csv",
    "data_MedSpermWhales_PastPapers.csv",
    "README_MedSpermWhales.docx",
}

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT_DIR = os.path.join(ROOT, "data", "med")

# Expected shape of the primary file, measured 2026-08-08. If these change,
# upstream changed, and that is worth noticing rather than silently absorbing.
EXPECTED_ROWS = 5291
EXPECTED_HEADER_PREFIX = "grpvar,file,codanum,loc,nclicks,duration,ICI1"

# Exact fingerprint of the file experiment 11 was run against.
#
# This lives here, in a tracked file, on purpose. `experiments/**/artifacts/`
# is gitignored as regenerable, so the sha256 the tools record at runtime is
# never committed — leaving nothing in version control to say WHICH version of
# an externally-hosted deposit produced a published number. A deposit can be
# revised in place; a registration can be superseded. Pinning it here is the
# only part of that chain this repository controls.
EXPECTED_SHA256 = "67148f6eed6d8373755eabe9409941e4fc033d34c365949d3a77897f5ebe2d71"


def get(url):
    """urllib, falling back to curl — stock macOS python3 often lacks a CA bundle."""
    try:
        with urllib.request.urlopen(url, timeout=60) as r:
            return r.read()
    except Exception as e:
        print(f"  urllib failed ({type(e).__name__}); falling back to curl")
        return subprocess.run(
            ["curl", "-sSL", "--fail", url], check=True, capture_output=True
        ).stdout


def walk(url, found, depth=0):
    """Recurse the OSF file tree.

    A registration does not expose its files at the storage root: they sit
    inside an auto-created 'Archive of OSF Storage' folder, so a flat listing
    of the root returns one folder and no data files.
    """
    if depth > 4:
        return
    listing = json.loads(get(url))
    for entry in listing.get("data", []):
        attrs = entry.get("attributes", {})
        name, kind = attrs.get("name"), attrs.get("kind")
        if kind == "folder":
            rel = entry.get("relationships", {}).get("files", {}).get("links", {}).get("related")
            href = rel.get("href") if isinstance(rel, dict) else rel
            if href:
                walk(href, found, depth + 1)
        elif name in WANTED:
            found[name] = (attrs.get("size"), entry["links"]["download"])
    nxt = listing.get("links", {}).get("next")
    if nxt:
        walk(nxt, found, depth)


def main():
    os.makedirs(OUT_DIR, exist_ok=True)
    print(f"listing OSF registration {OSF_ID} ...")
    found = {}
    walk(OSF_API, found)

    missing = WANTED - set(found)
    if missing:
        print(f"  note: not present in listing: {', '.join(sorted(missing))}")

    for name, (size, url) in sorted(found.items()):
        dest = os.path.join(OUT_DIR, name)
        if os.path.exists(dest) and os.path.getsize(dest) == size:
            print(f"  have {name} ({size:,} B)")
            continue
        print(f"  fetching {name} ({size:,} B) ...")
        with open(dest, "wb") as fh:
            fh.write(get(url))

    primary = os.path.join(OUT_DIR, "data_MedSpermWhales_AnalysedCodas.csv")
    if not os.path.exists(primary):
        sys.exit("FAILED: primary file not fetched")

    with open(primary, "rb") as fh:
        blob = fh.read()
    sha = hashlib.sha256(blob).hexdigest()
    lines = blob.decode("utf-8").strip().split("\n")
    rows = len(lines) - 1
    ok_head = lines[0].startswith(EXPECTED_HEADER_PREFIX)
    ok_sha = sha == EXPECTED_SHA256
    print(f"\n{primary}")
    print(f"  rows   {rows:,} (expected {EXPECTED_ROWS:,}) {'ok' if rows == EXPECTED_ROWS else 'CHANGED'}")
    print(f"  header {'ok' if ok_head else 'CHANGED — column order differs from what the tools assume'}")
    print(f"  sha256 {sha}")
    print(f"         {'matches the file experiment 11 was run against' if ok_sha else 'DIFFERS from the pinned fingerprint'}")
    if rows != EXPECTED_ROWS or not ok_head or not ok_sha:
        sys.exit("upstream file differs from what experiment 11 was run against — "
                 "re-verify before trusting any statistic")
    print("\nready: node tools/med_clan_check.mjs")


if __name__ == "__main__":
    main()
