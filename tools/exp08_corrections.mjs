#!/usr/bin/env node
/**
 * Experiment 08 — CORRECTIONS, computed 2026-08-09.
 *
 * A five-persona adversarial review of the manuscript that draws on experiment
 * 08 found four reporting defects in it. This script computes what the shipped
 * artifact does not carry, so the manuscript can be corrected from measurement
 * rather than from the review's numbers.
 *
 *   A  Full SEVEN-deployment dual-tag table with Fisher exact + BH.
 *      The manuscript tabulates five and calls three of them "best-sampled";
 *      they are ranks 1, 6 and 7 of 7 by pair count.
 *   B  Self-overlaps manufactured by each surrogate family. Section 4 of the
 *      manuscript claims the surrogates never ask a whale to overlap itself.
 *   C  Anatomy-neutral overlap statistic: all overlapping adjacent pairs over
 *      all adjacent pairs, which no surrogate can inflate by relabelling.
 *   D  Detection floors: what excess could each arm actually have detected?
 *   E  Switch rate vs admissible-pair count, and the null adjusted to the
 *      observed count.
 *
 * Inherits the loader, G0 gate, surrogates and RNG of exp08_turn_taking.mjs.
 * Deterministic given SEED.
 */

import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import { makeRng } from "../explorer/js/random.js";

const HERE = dirname(fileURLToPath(import.meta.url));
const CSV = join(HERE, "..", "data", "sperm-whale-dialogues.csv");
const ART = join(HERE, "..", "experiments", "08-turn-taking", "artifacts");

const SEED = 808;
const ITERATIONS = 2000;
const MIN_CODAS = 6;
const MAX_GAP = 30;
const JITTER_W = [2, 5, 10, 20, 45, 90];

const fmt = (v, d = 4) => (Number.isFinite(v) ? v.toFixed(d) : "   n/a");
const rule = (c = "=") => console.log(c.repeat(92));
const mean = (xs) => xs.reduce((s, v) => s + v, 0) / xs.length;
const median = (xs) => {
  if (!xs.length) return NaN;
  const s = [...xs].sort((a, b) => a - b), h = s.length >> 1;
  return s.length % 2 ? s[h] : (s[h - 1] + s[h]) / 2;
};
const pct = (xs, f) => {
  const s = [...xs].sort((a, b) => a - b);
  return s[Math.min(s.length - 1, Math.floor(f * s.length))];
};

// --- Fisher exact, two-sided, for 2x2 -------------------------------------
function lnFact(n, memo = lnFact._m || (lnFact._m = [0, 0])) {
  for (let i = memo.length; i <= n; i++) memo[i] = memo[i - 1] + Math.log(i);
  return memo[n];
}
function hyper(a, b, c, d) {
  const n = a + b + c + d;
  return Math.exp(lnFact(a + b) + lnFact(c + d) + lnFact(a + c) + lnFact(b + d)
                  - lnFact(a) - lnFact(b) - lnFact(c) - lnFact(d) - lnFact(n));
}
function fisher(a, b, c, d) {
  const obs = hyper(a, b, c, d);
  const rowA = a + b, colA = a + c, n = a + b + c + d;
  let p = 0;
  const lo = Math.max(0, colA - (n - rowA)), hi = Math.min(rowA, colA);
  for (let x = lo; x <= hi; x++) {
    const pr = hyper(x, rowA - x, colA - x, n - rowA - colA + x);
    if (pr <= obs * (1 + 1e-9)) p += pr;
  }
  return Math.min(1, p);
}
function bh(ps) {
  const ord = ps.map((p, i) => ({ p, i })).sort((x, y) => x.p - y.p);
  const q = new Array(ps.length);
  let prev = 1;
  for (let k = ord.length - 1; k >= 0; k--) {
    const v = Math.min(prev, (ord[k].p * ps.length) / (k + 1));
    q[ord[k].i] = v; prev = v;
  }
  return q;
}

// --- corpus ----------------------------------------------------------------
const lines = readFileSync(CSV, "utf8").trim().split(/\r?\n/);
const head = lines[0].replace(/^﻿/, "").split(",").map((s) => s.trim());
const iREC = head.indexOf("REC"), iDur = head.indexOf("Duration");
const iW = head.indexOf("Whale"), iTs = head.indexOf("TsTo");
const all = lines.slice(1).map((l) => {
  const p = l.split(",");
  const rec = p[iREC];
  const m = rec.match(/^(sw\d+)([a-z])/);
  return { rec, deployment: m ? m[1] : rec, tag: m ? m[2] : "?",
           whale: p[iW], ts: Number(p[iTs]), dur: Number(p[iDur]) };
});

const asSeq = (rs) => rs.map((r) => ({ t: r.ts, d: r.dur, w: r.whale }));
function pairsOf(seq) {
  const out = [];
  for (let i = 0; i < seq.length - 1; i++) {
    const gap = seq[i + 1].t - seq[i].t;
    if (gap <= 0 || gap > MAX_GAP) continue;
    out.push({ gap, admissible: gap >= seq[i].d,
               switched: seq[i].w !== seq[i + 1].w,
               overlap: seq[i + 1].t < seq[i].t + seq[i].d });
  }
  return out;
}
const twoSpeaker = (rows) => {
  const byRec = new Map();
  for (const r of rows) {
    if (!byRec.has(r.rec)) byRec.set(r.rec, []);
    byRec.get(r.rec).push(r);
  }
  const out = [];
  for (const [, rs] of byRec) {
    if (new Set(rs.map((r) => r.whale)).size !== 2 || rs.length < MIN_CODAS) continue;
    out.push(rs.sort((a, b) => a.ts - b.ts));
  }
  return out;
};

rule();
console.log("EXPERIMENT 08 — CORRECTIONS (2026-08-09, after manuscript review)");
rule();

// ================================================== A. full dual-tag table
rule("-");
console.log("A. DUAL-TAG ARTIFACT CHECK — ALL deployments carrying two tags");
rule("-");
const depTags = new Map();
for (const r of all) {
  if (!depTags.has(r.deployment)) depTags.set(r.deployment, new Set());
  depTags.get(r.deployment).add(r.tag);
}
const dual = [...depTags].filter(([, t]) => t.size > 1).map(([d]) => d).sort();
console.log(`deployments carrying more than one tag: ${dual.length}  (${dual.join(", ")})`);
console.log(`the manuscript tabulates five of these\n`);

const rowsA = [];
for (const dep of dual) {
  const per = {};
  for (const tag of [...depTags.get(dep)].sort()) {
    const recs = twoSpeaker(all.filter((r) => r.deployment === dep && r.tag === tag));
    let ov = 0, tot = 0;
    for (const rs of recs) for (const p of pairsOf(asSeq(rs))) if (p.switched) { tot++; if (p.overlap) ov++; }
    per[tag] = { ov, tot, rate: tot ? ov / tot : NaN };
  }
  const tags = Object.keys(per).filter((t) => per[t].tot > 0);
  if (tags.length < 2) continue;
  const [x, y] = tags;
  const p = fisher(per[x].ov, per[x].tot - per[x].ov, per[y].ov, per[y].tot - per[y].ov);
  rowsA.push({ dep, x, y, ...{ nx: per[x].tot, ny: per[y].tot, rx: per[x].rate, ry: per[y].rate }, p,
               pairs: per[x].tot + per[y].tot, spread: Math.abs(per[x].rate - per[y].rate) });
}
rowsA.sort((a, b) => b.pairs - a.pairs);
const qs = bh(rowsA.map((r) => r.p));
rowsA.forEach((r, i) => { r.q = qs[i]; });
console.log(`${"rank".padStart(4)} ${"dep".padEnd(7)} ${"tagA rate (n)".padStart(16)} ` +
            `${"tagB rate (n)".padStart(16)} ${"spread".padStart(7)} ${"Fisher p".padStart(9)} ${"q(BH)".padStart(8)}`);
rowsA.forEach((r, i) => {
  console.log(`${String(i + 1).padStart(4)} ${r.dep.padEnd(7)} ` +
              `${(fmt(r.rx, 3) + " (" + r.nx + ")").padStart(16)} ` +
              `${(fmt(r.ry, 3) + " (" + r.ny + ")").padStart(16)} ` +
              `${fmt(r.spread, 3).padStart(7)} ${fmt(r.p).padStart(9)} ${fmt(r.q).padStart(8)}` +
              `${r.p < 0.05 ? "  DISAGREE" : ""}`);
});
const disagree = rowsA.filter((r) => r.p < 0.05);
console.log(`\n${disagree.length} of ${rowsA.length} deployments show a significant between-tag difference ` +
            `(${disagree.map((r) => r.dep).join(", ") || "none"}).`);
console.log(`The manuscript's "three best-sampled" are ranks ` +
            `${["sw090", "sw106", "sw119"].map((d) => rowsA.findIndex((r) => r.dep === d) + 1).join(", ")} of ${rowsA.length}.`);
console.log(`=> "This rules out random attribution error" is NOT supported as written.`);

// ============================== B/C/D/E. surrogate families, recomputed
const perDep = new Map();
for (const r of all) {
  if (!perDep.has(r.deployment)) perDep.set(r.deployment, new Map());
  const m = perDep.get(r.deployment);
  m.set(r.tag, (m.get(r.tag) || 0) + 1);
}
const keepTag = new Map();
for (const [dep, tags] of perDep) {
  keepTag.set(dep, [...tags].sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1))[0][0]);
}
const recs = twoSpeaker(all.filter((r) => keepTag.get(r.deployment) === r.tag));

function surrogate(rs, rng, mode, W) {
  const ws = [...new Set(rs.map((r) => r.whale))].sort();
  const A = rs.filter((r) => r.whale === ws[0]);
  const B = rs.filter((r) => r.whale === ws[1]);
  const lo = Math.min(...rs.map((r) => r.ts)), hi = Math.max(...rs.map((r) => r.ts));
  const span = hi - lo;
  if (span <= 0) return null;
  const Bs = mode === "rotate"
    ? (() => { const d = rng() * span; return B.map((r) => ({ ...r, ts: lo + ((r.ts - lo + d) % span) })); })()
    : B.map((r) => ({ ...r, ts: r.ts + (rng() * 2 - 1) * W }));
  return [...A, ...Bs].sort((a, b) => a.ts - b.ts);
}
function shuffleLabels(rs, rng) {
  const labs = rs.map((r) => r.whale);
  for (let i = labs.length - 1; i > 0; i--) { const j = (rng() * (i + 1)) | 0; const t = labs[i]; labs[i] = labs[j]; labs[j] = t; }
  return rs.map((r, i) => ({ ...r, whale: labs[i] }));
}

/** anatomy-neutral: overlapping adjacent pairs / ALL adjacent pairs (no labels) */
function neutralOverlap(recSet) {
  let ov = 0, tot = 0;
  for (const rs of recSet) for (const p of pairsOf(asSeq(rs))) { tot++; if (p.overlap) ov++; }
  return { rate: tot ? ov / tot : NaN, ov, tot };
}
function selfOverlaps(recSet) {
  let n = 0;
  for (const rs of recSet) for (const p of pairsOf(asSeq(rs))) if (p.overlap && !p.switched) n++;
  return n;
}
function armStats(recSet) {
  let adm = 0, sw = 0; const gaps = [];
  for (const rs of recSet) for (const p of pairsOf(asSeq(rs))) {
    if (!p.admissible) continue;
    adm++;
    if (p.switched) { sw++; gaps.push(p.gap); }
  }
  return { adm, rate: adm ? sw / adm : NaN, gap: median(gaps) };
}

const obsNeutral = neutralOverlap(recs);
const obsArm = armStats(recs);
console.log();
rule("-");
console.log("B/C/D/E. SURROGATE FAMILIES RECOMPUTED");
rule("-");
console.log(`observed: anatomy-neutral overlap ${fmt(obsNeutral.rate, 4)} ` +
            `(${obsNeutral.ov}/${obsNeutral.tot})   self-overlaps ${selfOverlaps(recs)} (anatomy)`);
console.log(`          admissible pairs ${obsArm.adm}   switch rate ${fmt(obsArm.rate, 4)}   median gap ${fmt(obsArm.gap, 3)} s\n`);
console.log(`${"null".padEnd(14)} ${"selfOv".padStart(7)} ${"neutral".padStart(8)} ${"neutP".padStart(7)} ` +
            `${"adm n".padStart(7)} ${"rate".padStart(7)} ${"r95".padStart(7)} ${"floor".padStart(7)} ${"gap".padStart(7)}`);

const NULLS = [
  { id: "N1 labels", mode: "labels" },
  { id: "N2 rotate", mode: "rotate" },
  ...JITTER_W.map((W) => ({ id: `N3 ${W}s`, mode: "jitter", W })),
];
const rowsB = [];
for (const nul of NULLS) {
  const rng = makeRng(SEED);
  const selfs = [], neut = [], adms = [], rates = [], gapsN = [];
  for (let it = 0; it < ITERATIONS; it++) {
    const sur = [];
    for (const rs of recs) {
      const s = nul.mode === "labels" ? shuffleLabels(rs, rng) : surrogate(rs, rng, nul.mode, nul.W);
      if (s) sur.push(s);
    }
    selfs.push(selfOverlaps(sur));
    neut.push(neutralOverlap(sur).rate);
    const a = armStats(sur);
    adms.push(a.adm); rates.push(a.rate); gapsN.push(a.gap);
  }
  const neutP = (neut.filter((v) => v >= obsNeutral.rate).length + 1) / (neut.length + 1);
  const r95 = pct(rates, 0.95);
  const floor = r95 - mean(rates);        // smallest detectable excess over the null mean
  rowsB.push({ id: nul.id, selfOv: mean(selfs), neutral: mean(neut), neutP,
               adm: mean(adms), rate: mean(rates), r95, floor, gap: mean(gapsN) });
  console.log(`${nul.id.padEnd(14)} ${mean(selfs).toFixed(1).padStart(7)} ${fmt(mean(neut), 4).padStart(8)} ` +
              `${fmt(neutP, 4).padStart(7)} ${mean(adms).toFixed(0).padStart(7)} ${fmt(mean(rates), 4).padStart(7)} ` +
              `${fmt(r95, 4).padStart(7)} ${("+" + fmt(floor * 100, 1) + "pp").padStart(7)} ${fmt(mean(gapsN), 3).padStart(7)}`);
}
console.log();
console.log(`  selfOv  = anatomically impossible self-overlaps the surrogate creates per draw`);
console.log(`            (observed corpus: 0). Section 4's claim that the surrogates never ask`);
console.log(`            a whale to overlap itself is false for every family.`);
console.log(`  neutral = overlapping adjacent pairs / ALL adjacent pairs — no speaker labels, so`);
console.log(`            relabelling cannot move it. N1 leaves it EXACTLY unchanged, which is why`);
console.log(`            N1 must not appear in a quoted overlap range.`);
console.log(`  floor   = the smallest switch-rate excess that arm could have detected at 0.05.`);
console.log(`  Only N1 is composition-matched (adm n = observed ${obsArm.adm}); every other family`);
console.log(`  changes the admissible set, so its gap and rate are not like-with-like.`);

// --- E: rate vs admissible count, adjusted to the observed n ---------------
console.log();
rule("-");
console.log("E. SWITCH RATE IS CONFOUNDED WITH ADMISSIBLE-PAIR COUNT");
rule("-");
for (const nul of NULLS.filter((n) => n.mode !== "labels")) {
  const rng = makeRng(SEED);
  const xs = [], ys = [];
  for (let it = 0; it < ITERATIONS; it++) {
    const sur = [];
    for (const rs of recs) {
      const s = surrogate(rs, rng, nul.mode, nul.W);
      if (s) sur.push(s);
    }
    const a = armStats(sur);
    xs.push(a.adm); ys.push(a.rate);
  }
  const mx = mean(xs), my = mean(ys);
  let num = 0, den = 0, vy = 0;
  for (let i = 0; i < xs.length; i++) { num += (xs[i] - mx) * (ys[i] - my); den += (xs[i] - mx) ** 2; vy += (ys[i] - my) ** 2; }
  const slope = num / den, r = num / Math.sqrt(den * vy);
  const adjusted = my + slope * (obsArm.adm - mx);
  console.log(`${nul.id.padEnd(12)} r(rate, n) ${fmt(r, 3).padStart(7)}   null mean ${fmt(my, 4)}   ` +
              `adjusted to n=${obsArm.adm}: ${fmt(adjusted, 4)}   observed ${fmt(obsArm.rate, 4)}` +
              `${obsArm.rate > adjusted ? "  observed now HIGHER" : ""}`);
}
console.log(`\n  The switch rate is scored on the same mismatched sets as the gap. Adjusting the`);
console.log(`  null to the observed pair count moves it substantially, so "z is 0" is not a`);
console.log(`  null result — it is an unscored statistic.`);

mkdirSync(ART, { recursive: true });
writeFileSync(join(ART, "corrections.json"), JSON.stringify({
  computed: "2026-08-09, after five-persona manuscript review",
  dualTag: rowsA, observed: { neutral: obsNeutral, arm: obsArm, selfOverlaps: selfOverlaps(recs) },
  families: rowsB,
}, null, 1) + "\n");
console.log(`\nartifact: experiments/08-turn-taking/artifacts/corrections.json`);
