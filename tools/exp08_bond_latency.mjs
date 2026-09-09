#!/usr/bin/env node
/**
 * Experiment 08 — BOND (2026) LATENCY RECONCILIATION, computed 2026-09-08.
 * Post-hoc; not part of the exp 08 pre-registration.
 *
 * Bond, A. H. (bioRxiv 10.64898/2026.03.11.711226, v1 2026-03-13) reports on
 * sperm-whale-dialogues.csv that cross-whale "response latency" (mean 2.25 s,
 * n = 2,225) is about half same-whale "continuation latency" (mean 4.68 s,
 * n = 1,379), KS D = 0.560, and reads this as active turn-taking. His script
 * (eris-ketos, notebooks/cetacean_geometric_analysis.py §9.6) sorts by
 * (REC, TsTo), takes onset-to-onset gaps between consecutive rows within a
 * REC, keeps 0 < gap <= 30 s, and bins by whether the Whale label matches.
 * No surrogate is applied.
 *
 * This script (A) reproduces his statistic exactly as coded, and (B)
 * decomposes the cross-whale bin by whether the second coda begins before
 * the first has ended (TsTo as onset, Duration as extent — the exp 08
 * reading). A whale cannot overlap itself, so the same-whale bin has no such
 * members by anatomy. Deterministic; no RNG.
 */

import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const HERE = dirname(fileURLToPath(import.meta.url));
const CSV = join(HERE, "..", "data", "sperm-whale-dialogues.csv");
const ART = join(HERE, "..", "experiments", "08-turn-taking", "artifacts");

const lines = readFileSync(CSV, "utf8").trim().split(/\r?\n/);
const head = lines[0].replace(/^﻿/, "").split(",").map((s) => s.trim());
const iREC = head.indexOf("REC"), iDur = head.indexOf("Duration");
const iW = head.indexOf("Whale"), iTs = head.indexOf("TsTo");
const all = lines.slice(1).map((l) => {
  const p = l.split(",");
  return { rec: p[iREC], whale: p[iW], ts: Number(p[iTs]), dur: Number(p[iDur]) };
});
// Stable sort by (REC, TsTo), as pandas sort_values does for ties.
const rows = all.map((r, i) => ({ ...r, i }))
  .sort((a, b) => (a.rec < b.rec ? -1 : a.rec > b.rec ? 1 : a.ts - b.ts || a.i - b.i));

const CAP = 30;
const same = [], cross = [], crossOverlap = [], crossClear = [];
for (let k = 1; k < rows.length; k++) {
  const p = rows[k - 1], c = rows[k];
  if (p.rec !== c.rec) continue;
  const gap = c.ts - p.ts;
  if (gap <= 0 || gap > CAP) continue;
  if (p.whale === c.whale) { same.push(gap); continue; }
  cross.push(gap);
  (c.ts < p.ts + p.dur ? crossOverlap : crossClear).push(gap);
}

const mean = (x) => x.reduce((a, b) => a + b, 0) / x.length;
const median = (x) => { const s = [...x].sort((a, b) => a - b); const n = s.length;
  return n % 2 ? s[(n - 1) / 2] : (s[n / 2 - 1] + s[n / 2]) / 2; };
function ksD(a, b) {
  const A = [...a].sort((x, y) => x - y), B = [...b].sort((x, y) => x - y);
  let i = 0, j = 0, d = 0;
  while (i < A.length && j < B.length) {
    const v = Math.min(A[i], B[j]);
    while (i < A.length && A[i] <= v) i++;
    while (j < B.length && B[j] <= v) j++;
    d = Math.max(d, Math.abs(i / A.length - j / B.length));
  }
  return d;
}
const summ = (x) => ({ n: x.length, mean: +mean(x).toFixed(4), median: +median(x).toFixed(4) });

const out = {
  computed: "2026-09-08", cap_s: CAP, rows: all.length,
  bond_reported: { same: { n: 1379, mean: 4.68 }, cross: { n: 2225, mean: 2.25 }, ratio: 2.08, ks_D: 0.560 },
  reproduced: { same: summ(same), cross: summ(cross),
                ratio: +(mean(same) / mean(cross)).toFixed(4), ks_D: +ksD(same, cross).toFixed(4) },
  decomposition: {
    cross_overlapping: { ...summ(crossOverlap), share: +(crossOverlap.length / cross.length).toFixed(4) },
    cross_clear: summ(crossClear),
    ratio_same_over_cross_clear: +(mean(same) / mean(crossClear)).toFixed(4),
    ks_D_same_vs_cross_clear: +ksD(same, crossClear).toFixed(4),
    same_min_gap: +Math.min(...same).toFixed(4),
    mean_coda_duration: +mean(all.map((r) => r.dur)).toFixed(4),
  },
};

const line = (s) => console.log(s);
line("EXPERIMENT 08 — Bond (2026) latency statistic, reproduced and decomposed");
line(`  rows ${all.length}   cap ${CAP} s   onset-to-onset, consecutive within REC`);
line(`  A  same-whale   n=${out.reproduced.same.n}  mean ${out.reproduced.same.mean} s   (Bond: n=1379, 4.68 s)`);
line(`     cross-whale  n=${out.reproduced.cross.n}  mean ${out.reproduced.cross.mean} s   (Bond: n=2225, 2.25 s)`);
line(`     ratio ${out.reproduced.ratio}  KS D ${out.reproduced.ks_D}   (Bond: 2.08, 0.560)`);
line(`  B  cross-whale pairs where coda 2 begins before coda 1 ends: ` +
     `${crossOverlap.length}/${cross.length} = ${(100 * out.decomposition.cross_overlapping.share).toFixed(1)}%  mean gap ${out.decomposition.cross_overlapping.mean} s`);
line(`     cross-whale, coda 1 finished: n=${crossClear.length}  mean ${out.decomposition.cross_clear.mean} s`);
line(`     same-whale / cross-clear ratio ${out.decomposition.ratio_same_over_cross_clear}  KS D ${out.decomposition.ks_D_same_vs_cross_clear}`);
line(`     same-whale pairs overlapping: 0 (anatomy); min same-whale gap ${out.decomposition.same_min_gap} s; mean coda duration ${out.decomposition.mean_coda_duration} s`);

mkdirSync(ART, { recursive: true });
writeFileSync(join(ART, "bond_latency.json"), JSON.stringify(out, null, 2) + "\n");
line(`  wrote ${join("experiments", "08-turn-taking", "artifacts", "bond_latency.json")}`);
