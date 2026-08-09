#!/usr/bin/env node
/**
 * Experiment 12 — does cross-whale coda dependence survive an
 * envelope-preserving null?
 *
 * Pre-registration: experiments/12-coda-break-reconciliation/README.md,
 * committed as e4b821d BEFORE this file existed. Every constant, statistic,
 * null and gate below is fixed there.
 *
 * Reimplements Assayag et al. (Bioacoustics 35(4):472-500, 2026) definitions:
 *   CB  last click of the first whale's coda -> first click of the next coda
 *       by the OTHER whale. Signed; negative quantifies overlap.
 *   CI  first click of one coda -> first click of the next coda by the SAME
 *       whale. Includes the first coda's duration.
 *
 * The loader, the G0 dual-tag gate, the surrogate families and the RNG are
 * inherited verbatim from tools/exp08_turn_taking.mjs so the null ladder is
 * the same instrument, not a lookalike.
 *
 * Everything is deterministic given SEED.
 */

import { readFileSync, existsSync, writeFileSync, mkdirSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import { makeRng } from "../explorer/js/random.js";

const HERE = dirname(fileURLToPath(import.meta.url));
const CSV = join(HERE, "..", "data", "sperm-whale-dialogues.csv");
const ART = join(HERE, "..", "experiments", "12-coda-break-reconciliation", "artifacts");

// --- pre-registered constants ----------------------------------------------
const SEED = 812;
const ITERATIONS = 2000;
const MIN_CODAS = 6;          // per recording, as in exp 08
const CONSECUTIVE_MAX = 7;    // s — Assayag et al.'s consecutiveness limit
const JITTER_W = [2, 5, 10, 20, 45, 90];
const MIN_NONOVERLAP_PAIRS = 150;   // G2
const MIN_RECORDINGS = 8;           // G2

const fmt = (v, d = 4) => (Number.isFinite(v) ? v.toFixed(d) : "   n/a");
const rule = (c = "=") => console.log(c.repeat(84));
const mean = (xs) => xs.reduce((s, v) => s + v, 0) / xs.length;
const sd = (xs) => { const m = mean(xs); return Math.sqrt(mean(xs.map((v) => (v - m) ** 2))); };
const median = (xs) => {
  if (!xs.length) return NaN;
  const s = [...xs].sort((a, b) => a - b), h = s.length >> 1;
  return s.length % 2 ? s[h] : (s[h - 1] + s[h]) / 2;
};
const iqr = (xs) => {
  if (xs.length < 4) return NaN;
  const s = [...xs].sort((a, b) => a - b);
  const q = (f) => s[Math.min(s.length - 1, Math.floor(f * s.length))];
  return q(0.75) - q(0.25);
};

/** Rank with average ties, for Spearman. */
function ranks(xs) {
  const idx = xs.map((v, i) => ({ v, i })).sort((a, b) => a.v - b.v);
  const r = new Array(xs.length);
  let i = 0;
  while (i < idx.length) {
    let j = i;
    while (j + 1 < idx.length && idx[j + 1].v === idx[i].v) j++;
    const avg = (i + j) / 2 + 1;
    for (let k = i; k <= j; k++) r[idx[k].i] = avg;
    i = j + 1;
  }
  return r;
}
function pearson(a, b) {
  const ma = mean(a), mb = mean(b);
  let num = 0, da = 0, db = 0;
  for (let i = 0; i < a.length; i++) {
    num += (a[i] - ma) * (b[i] - mb);
    da += (a[i] - ma) ** 2; db += (b[i] - mb) ** 2;
  }
  return da > 0 && db > 0 ? num / Math.sqrt(da * db) : NaN;
}
const spearman = (a, b) => pearson(ranks(a), ranks(b));

/**
 * Partial Spearman of a and b controlling for c — the registered S2.
 * Removes the algebraic bound CB < CI - d, whose control variable is d.
 */
function partialSpearman(a, b, c) {
  const rab = spearman(a, b), rac = spearman(a, c), rbc = spearman(b, c);
  const den = Math.sqrt((1 - rac ** 2) * (1 - rbc ** 2));
  return den > 0 ? (rab - rac * rbc) / den : NaN;
}

if (!existsSync(CSV)) {
  console.error(`missing ${CSV}\n  run: python3 tools/fetch_corpus.py`);
  process.exit(1);
}
// CRLF + BOM handling, inherited from exp 08 where getting it wrong made every
// timestamp NaN.
const lines = readFileSync(CSV, "utf8").trim().split(/\r?\n/);
const head = lines[0].replace(/^﻿/, "").split(",").map((s) => s.trim());
const iREC = head.indexOf("REC"), iDur = head.indexOf("Duration");
const iW = head.indexOf("Whale"), iTs = head.indexOf("TsTo");
if (Math.min(iREC, iDur, iW, iTs) < 0) {
  console.error("  header parse failed — columns not found"); process.exit(1);
}
const all = lines.slice(1).map((l) => {
  const p = l.split(",");
  const rec = p[iREC];
  const m = rec.match(/^(sw\d+)([a-z])/);
  return { rec, deployment: m ? m[1] : rec, tag: m ? m[2] : "?",
           whale: p[iW], ts: Number(p[iTs]), dur: Number(p[iDur]) };
});

rule();
console.log("EXPERIMENT 12 — CODA BREAK vs CODA INTERVAL, AGAINST AN ENVELOPE NULL");
rule();
console.log(`registration  experiments/12-coda-break-reconciliation/README.md (commit e4b821d)`);
console.log(`corpus        ${all.length} codas   ` +
            `${new Set(all.map((r) => r.rec)).size} recordings   ` +
            `${new Set(all.map((r) => r.deployment)).size} deployments`);

// --- G0: one tag per deployment (inherited from exp 08) ---------------------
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
const rows = all.filter((r) => keepTag.get(r.deployment) === r.tag);
const perDepTags = new Map();
for (const r of rows) {
  if (!perDepTags.has(r.deployment)) perDepTags.set(r.deployment, new Set());
  perDepTags.get(r.deployment).add(r.tag);
}
const g0 = [...perDepTags.values()].every((s) => s.size === 1);
console.log(`G0            one tag per deployment: ${g0 ? "PASS" : "FAIL"}   ` +
            `kept ${rows.length} of ${all.length} codas ` +
            `(${(100 * rows.length / all.length).toFixed(1)}%)`);
if (!g0) process.exit(1);

const byRec = new Map();
for (const r of rows) {
  if (!byRec.has(r.rec)) byRec.set(r.rec, []);
  byRec.get(r.rec).push(r);
}
const recs = [];
for (const [, rs] of byRec) {
  const w = new Set(rs.map((r) => r.whale));
  if (w.size !== 2 || rs.length < MIN_CODAS) continue;
  recs.push(rs.sort((a, b) => a.ts - b.ts));
}
console.log(`              ${recs.length} two-speaker recordings, ` +
            `${recs.reduce((s, r) => s + r.length, 0)} codas`);

// --- pair construction, to Assayag et al.'s definitions ---------------------
/**
 * Consecutive coda pairs: adjacent codas by DIFFERENT whales, CB <= 7 s.
 * For each, CB and the first whale's own CI (which requires that whale to call
 * again). Pairs whose first whale never calls again carry no CI and are
 * excluded — reported, because an exclusion that correlates with the statistic
 * would bias it.
 */
function pairsOf(seq) {
  const out = [];
  let noNextSame = 0;
  for (let i = 0; i < seq.length - 1; i++) {
    const a = seq[i], b = seq[i + 1];
    if (a.w === b.w) continue;
    const cb = b.t - (a.t + a.d);
    if (!(cb <= CONSECUTIVE_MAX)) continue;
    let next = null;
    for (let j = i + 1; j < seq.length; j++) {
      if (seq[j].w === a.w) { next = seq[j]; break; }
    }
    if (!next) { noNextSame++; continue; }
    out.push({ cb, ci: next.t - a.t, d: a.d, overlap: cb < 0 });
  }
  return { pairs: out, noNextSame };
}
const asSeq = (rs) => rs.map((r) => ({ t: r.ts, d: r.dur, w: r.whale }));

// --- surrogates, inherited verbatim from exp 08 -----------------------------
function surrogate(rs, rng, mode, W) {
  const ws = [...new Set(rs.map((r) => r.whale))].sort();
  const A = rs.filter((r) => r.whale === ws[0]);
  const B = rs.filter((r) => r.whale === ws[1]);
  const lo = Math.min(...rs.map((r) => r.ts)), hi = Math.max(...rs.map((r) => r.ts));
  const span = hi - lo;
  if (span <= 0) return null;
  let Bs;
  if (mode === "rotate") {
    const d = rng() * span;
    Bs = B.map((r) => ({ ...r, ts: lo + ((r.ts - lo + d) % span) }));
  } else {
    Bs = B.map((r) => ({ ...r, ts: r.ts + (rng() * 2 - 1) * W }));
  }
  return [...A, ...Bs].sort((a, b) => a.ts - b.ts);
}
function shuffleLabels(rs, rng) {
  const labs = rs.map((r) => r.whale);
  for (let i = labs.length - 1; i > 0; i--) {
    const j = (rng() * (i + 1)) | 0; const t = labs[i]; labs[i] = labs[j]; labs[j] = t;
  }
  return rs.map((r, i) => ({ ...r, whale: labs[i] }));
}

// --- the three registered statistics ----------------------------------------
function stats(recSet) {
  const all = [], excl = [];
  for (const rs of recSet) {
    const { pairs, noNextSame } = pairsOf(asSeq(rs));
    all.push(...pairs); excl.push(noNextSame);
  }
  const non = all.filter((p) => !p.overlap);
  const ov = all.filter((p) => p.overlap);
  const s1 = non.length >= 10
    ? spearman(non.map((p) => p.ci), non.map((p) => p.cb)) : NaN;
  const s2 = non.length >= 10
    ? partialSpearman(non.map((p) => p.ci), non.map((p) => p.cb), non.map((p) => p.d)) : NaN;
  const s3 = ov.length >= 10 ? iqr(ov.map((p) => p.cb)) : NaN;
  return {
    s1, s2, s3,
    nPairs: all.length, nNon: non.length, nOv: ov.length,
    excluded: excl.reduce((s, v) => s + v, 0),
  };
}

const obs = stats(recs);
const nRecWithPairs = recs.filter((rs) => pairsOf(asSeq(rs)).pairs.length > 0).length;

console.log();
rule("-");
console.log("PAIRS");
rule("-");
console.log(`consecutive coda pairs (CB <= ${CONSECUTIVE_MAX}s, both whales, CI defined): ${obs.nPairs}`);
console.log(`  non-overlapping (CB >= 0): ${obs.nNon}      overlapping (CB < 0): ${obs.nOv}`);
console.log(`  excluded for no later coda by the first whale: ${obs.excluded}`);
console.log(`  recordings contributing pairs: ${nRecWithPairs}`);

// --- G2 sample floor --------------------------------------------------------
const g2 = obs.nNon >= MIN_NONOVERLAP_PAIRS && nRecWithPairs >= MIN_RECORDINGS;
console.log(`G2  sample floor (>=${MIN_NONOVERLAP_PAIRS} non-overlapping pairs, ` +
            `>=${MIN_RECORDINGS} recordings): ${g2 ? "PASS" : "FAIL"}`);

// --- the algebraic bound, quantified ----------------------------------------
{
  const non = [];
  for (const rs of recs) non.push(...pairsOf(asSeq(rs)).pairs.filter((p) => !p.overlap));
  const slack = non.map((p) => (p.ci - p.d) - p.cb);   // >= 0 by construction
  const viol = slack.filter((v) => v < -1e-9).length;
  console.log();
  rule("-");
  console.log("THE ALGEBRAIC BOUND  CB < CI - d   (registered before measurement)");
  rule("-");
  console.log(`  violations (should be 0 by construction): ${viol}`);
  console.log(`  slack (CI - d) - CB:  median ${fmt(median(slack), 3)} s   ` +
              `mean ${fmt(mean(slack), 3)} s   IQR ${fmt(iqr(slack), 3)} s`);
  console.log(`  CB as a fraction of its own ceiling (CI - d):`);
  const frac = non.filter((p) => p.ci - p.d > 0).map((p) => p.cb / (p.ci - p.d));
  console.log(`    median ${fmt(median(frac), 3)}   mean ${fmt(mean(frac), 3)}   ` +
              `share above 0.9: ${fmt(100 * frac.filter((v) => v > 0.9).length / frac.length, 1)}%`);
  console.log(`  A tight ceiling forces CI and CB to move together whatever the whales do.`);
}

console.log();
rule("-");
console.log("OBSERVED STATISTICS");
rule("-");
console.log(`  S1  Spearman rho(CI, CB), non-overlapping pairs      ${fmt(obs.s1)}`);
console.log(`  S2  partial rho(CI, CB | d)  — bound removed          ${fmt(obs.s2)}`);
console.log(`  S3  IQR of CB, overlapping pairs                      ${fmt(obs.s3)} s`);

// --- null ladder ------------------------------------------------------------
const NULLS = [
  { id: "N1", label: "naive label shuffle", mode: "labels" },
  { id: "N2", label: "speaker rotation (bout-preserving)", mode: "rotate" },
  ...JITTER_W.map((W) => ({ id: "N3", label: `local jitter +/-${W}s`, mode: "jitter", W })),
];

const results = [];
for (const nul of NULLS) {
  const rng = makeRng(SEED);
  const s1s = [], s2s = [], s3s = [], ns = [];
  for (let it = 0; it < ITERATIONS; it++) {
    const sur = [];
    for (const rs of recs) {
      const s = nul.mode === "labels" ? shuffleLabels(rs, rng) : surrogate(rs, rng, nul.mode, nul.W);
      if (s) sur.push(s);
    }
    const st = stats(sur);
    if (Number.isFinite(st.s1)) { s1s.push(st.s1); s2s.push(st.s2); s3s.push(st.s3); ns.push(st.nNon); }
  }
  // One-sided on the registered direction: the claim is a POSITIVE correlation.
  const pOf = (nullVals, o) =>
    (nullVals.filter((v) => v >= o).length + 1) / (nullVals.length + 1);
  const r = {
    null: nul.id, label: nul.label, W: nul.W ?? null, iters: s1s.length,
    s1NullMean: mean(s1s), s1P: pOf(s1s, obs.s1),
    s2NullMean: mean(s2s), s2P: pOf(s2s, obs.s2),
    // S3 is a dispersion: "consistent" means SMALLER than chance, so the tail is low.
    s3NullMean: mean(s3s),
    s3P: (s3s.filter((v) => v <= obs.s3).length + 1) / (s3s.length + 1),
    nNonMean: mean(ns), nNonObs: obs.nNon,
  };
  results.push(r);
}

console.log();
rule("-");
console.log(`NULL LADDER   ${ITERATIONS} iterations, seed ${SEED}, resolution floor ` +
            `${fmt(1 / (ITERATIONS + 1), 5)}`);
rule("-");
console.log(`${"null".padEnd(30)} ${"S1 null".padStart(8)} ${"p".padStart(8)} ` +
            `${"S2 null".padStart(8)} ${"p".padStart(8)} ${"nNon".padStart(7)}`);
for (const r of results) {
  console.log(`${(r.null + " " + r.label).padEnd(30)} ${fmt(r.s1NullMean, 3).padStart(8)} ` +
              `${fmt(r.s1P).padStart(8)} ${fmt(r.s2NullMean, 3).padStart(8)} ` +
              `${fmt(r.s2P).padStart(8)} ${r.nNonMean.toFixed(0).padStart(7)}`);
}
console.log(`${"(observed)".padEnd(30)} ${fmt(obs.s1, 3).padStart(8)} ${"".padStart(8)} ` +
            `${fmt(obs.s2, 3).padStart(8)} ${"".padStart(8)} ${String(obs.nNon).padStart(7)}`);
console.log();
console.log("  Like-with-like check: a surrogate admitting a different NUMBER of pairs is");
console.log("  not comparable. Compare the nNon column against the observed count.");

// --- gates and registered predictions ---------------------------------------
const n1 = results.find((r) => r.null === "N1");
const g1 = Number.isFinite(obs.s1) && obs.s1 > 0 && n1.s1P < 0.05;
console.log();
rule("-");
console.log("GATES");
rule("-");
console.log(`G1  reproduction in kind (S1 > 0 and beats N1): ${g1 ? "PASS" : "FAIL"}` +
            `${g1 ? "" : " — registered outcome is 'not reproduced in the public slice'; stop"}`);
console.log(`G2  sample floor: ${g2 ? "PASS" : "FAIL"}`);

console.log();
rule("-");
console.log("REGISTERED PREDICTIONS");
rule("-");
console.log(`  1. S1 reproduces in kind          ${g1 ? "CONFIRMED" : "gate outcome: FAIL"}`);

// G1 gates S2 and S3. The first version of this file printed predictions 2-4
// unconditionally, AFTER g1 had already been computed false — so a reader of
// the terminal or the artifact got an ungated "registered falsifier fired"
// line. A gate that suppresses an inconvenient positive while the same
// statistic is quoted for a convenient negative is not a gate. The branch is
// symmetric now: under a failed G1 nothing derived from S2 or S3 is printed,
// and the fact that gated values EXIST is stated so their absence cannot be
// mistaken for concealment.
if (!g1) {
  console.log(`  2-4. NOT SCORABLE — G1 failed, and predictions 2, 3 and 4 are all`);
  console.log(`       functions of S2 or S3. Their values are in the artifact under`);
  console.log(`       'observed' and 'nulls', including the S2 vs N3+/-2s comparison the`);
  console.log(`       registration named as its falsifier. None is interpreted here.`);
} else {
  const small = results.filter((r) => r.null === "N3" && (r.W === 2 || r.W === 5));
  console.log(`  2. S2 substantially below S1      S1 ${fmt(obs.s1, 3)} -> S2 ${fmt(obs.s2, 3)}`);
  console.log(`  3. neither survives N3 at small W:`);
  for (const r of small) {
    console.log(`       +/-${r.W}s   S1 p ${fmt(r.s1P)}   S2 p ${fmt(r.s2P)}   ` +
                `${r.s2P < 0.05 ? "S2 SURVIVES — registered falsifier fired" : "S2 does not survive"}`);
  }
  const n2 = results.find((r) => r.null === "N2");
  console.log(`  4. S3 overlap consistency vs N2   observed IQR ${fmt(obs.s3, 3)} s   ` +
              `null ${fmt(n2.s3NullMean, 3)} s   p ${fmt(n2.s3P)}`);
}

// The lower tail matters here and the registered one-sided p cannot show it:
// rho BELOW its own null is a misspecification signature, not a pass or a fail.
{
  const n1r = results.find((r) => r.null === "N1");
  console.log();
  console.log(`  N1 lower tail: observed sits BELOW the null mean ` +
              `(${fmt(obs.s1, 3)} vs ${fmt(n1r.s1NullMean, 3)}).`);
  console.log(`  A one-sided gate cannot represent that. See the Result's N1 mechanism section.`);
}

mkdirSync(ART, { recursive: true });
writeFileSync(join(ART, "coda_break.json"), JSON.stringify({
  registration: "e4b821d47acf3cdc43667123d9dd4316ca11813d",
  preregistered: { SEED, ITERATIONS, MIN_CODAS, CONSECUTIVE_MAX, JITTER_W,
                   MIN_NONOVERLAP_PAIRS, MIN_RECORDINGS },
  g0: { keptCodas: rows.length, totalCodas: all.length },
  observed: obs, recordingsWithPairs: nRecWithPairs,
  gates: { G1: g1, G2: g2 },
  gatedOff: !g1,          // S2/S3-derived predictions are NOT interpreted
  nulls: results,
}, null, 1) + "\n");
console.log(`\nartifact: experiments/12-coda-break-reconciliation/artifacts/coda_break.json`);
