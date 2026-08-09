#!/usr/bin/env node
/**
 * Experiment 11 — Mediterranean within-type clan-rhythm test.
 *
 * Pre-registration: experiments/11-mediterranean-clan-rhythm/README.md
 * Every parameter below was fixed in that file before this script was run.
 *
 * Two registered statistics, because experiment 04's inherited statistic
 * standardises intervals by their sum and is therefore TEMPO-BLIND, while the
 * published Mediterranean dialect difference is a TEMPO difference:
 *
 *   T_shape  studentised within-type contrast on sum-standardised intervals
 *   T_tempo  the same contrast on log total coda duration
 *
 * Labels are permuted across whole repertoires (grpvar), never across codas
 * (pseudoreplication) and never across days (day-for-unit substitution is
 * anti-conservative in this corpus family: 101/126, p = 5e-12).
 */

import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { permutationTest } from "../explorer/js/rhythm.js";

const HERE = dirname(fileURLToPath(import.meta.url));
const ROOT = join(HERE, "..");
const CSV = join(ROOT, "data", "med", "data_MedSpermWhales_AnalysedCodas.csv");
const OUT = join(ROOT, "experiments", "11-mediterranean-clan-rhythm", "artifacts");

// ---- registered parameters -------------------------------------------------
const ITERATIONS = 10000;
const SEED = 1;
const LEVERAGE_FLOOR = 33.3;   // Dominica's value; exp 01 called it undeterminable
const MIN_CLUSTERS_PER_SIDE = 8;
const P_RESOLUTION_MAX = 0.01;

// ---- corpus ----------------------------------------------------------------

function loadCodas() {
  const text = readFileSync(CSV, "utf8").trim();
  const lines = text.split("\n");
  const head = lines[0].split(",").map((s) => s.trim());
  const idx = Object.fromEntries(head.map((h, i) => [h, i]));
  const out = [];
  for (let li = 1; li < lines.length; li++) {
    const f = lines[li].split(",");
    const nClicks = Number(f[idx.nclicks]);
    const ici = [];
    for (let k = 1; k <= nClicks - 1; k++) ici.push(Number(f[idx["ICI" + k]]));
    if (ici.some((v) => !(v > 0))) continue;          // zero/absent intervals
    const sum = ici.reduce((s, v) => s + v, 0);
    out.push({
      unit: f[idx.grpvar],                             // repertoire = cluster
      loc: f[idx.loc],
      dialect: f[idx.dialectname],
      type: f[idx.codatype],
      contam: f[idx.codacontam],
      nClicks,
      std: ici.map((v) => v / sum),                    // shape; tempo removed
      logdur: Math.log(sum),                           // tempo
    });
  }
  return out;
}

// ---- statistics ------------------------------------------------------------

/**
 * Studentised, inverse-variance-pooled within-type contrast.
 * Replicates explorer/js/claims.js studentisedContrast exactly, generalised
 * from a hardcoded d = 4 to the length of whatever vector `get` returns.
 * Permutation p-values are invariant to the constant scaling, so this stays
 * comparable to experiments 01 and 04.
 */
function studentised(A, B, get) {
  const d = get(A[0] ?? B[0]).length;
  const byType = new Map();
  for (const [g, arr] of [["A", A], ["B", B]]) {
    for (const c of arr) {
      if (!byType.has(c.type)) byType.set(c.type, { A: [], B: [] });
      byType.get(c.type)[g].push(get(c));
    }
  }
  const num = new Float64Array(d);
  let wsum = 0, varAcc = 0, df = 0;
  for (const [, g] of byType) {
    const nA = g.A.length, nB = g.B.length;
    if (nA < 2 || nB < 2) continue;
    const mA = new Float64Array(d), mB = new Float64Array(d);
    for (const v of g.A) for (let i = 0; i < d; i++) mA[i] += v[i] / nA;
    for (const v of g.B) for (let i = 0; i < d; i++) mB[i] += v[i] / nB;
    const h = 1 / (1 / nA + 1 / nB);
    for (let i = 0; i < d; i++) num[i] += h * (mA[i] - mB[i]);
    wsum += h;
    for (const [arr, m, n] of [[g.A, mA, nA], [g.B, mB, nB]]) {
      for (const v of arr) for (let i = 0; i < d; i++) varAcc += (v[i] - m[i]) ** 2;
      df += n - 1;
    }
  }
  if (!wsum || df <= 0) return 0;
  let sq = 0;
  for (let i = 0; i < d; i++) sq += (num[i] / wsum) ** 2;
  // F11 (adversarial review 2026-08-08): the inherited claims.js:84 multiplies
  // by d a second time. varAcc/df is ALREADY the trace of the pooled
  // covariance — df accumulates n-1, not d(n-1) — so the extra factor divides
  // T by sqrt(d) and makes T incomparable across click counts. Removed here.
  // No permutation p changes (d is constant within an arm); only cross-d
  // comparisons were affected, which is exactly what registered prediction 5
  // compared. The bug is inherited, so exps 01/04 carry it too — harmless
  // there because d is fixed at 4.
  const se = Math.sqrt((varAcc / df) / wsum);
  return se > 0 ? Math.sqrt(sq) / se : 0;
}

const T_shape = (A, B) => studentised(A, B, (c) => c.std);
const T_tempo = (A, B) => studentised(A, B, (c) => [c.logdur]);

/**
 * Effective units carrying within-type information (harmonic mass).
 * `key` selects the level: codas by default, or repertoires.
 *
 * F15 (review): leverage was read at CODA level while the null resolves
 * REPERTOIRES, so the coda figure overstates what the permutation can see.
 * Both are now reported on every arm.
 */
function leverage(A, B, key = null) {
  const byType = new Map();
  for (const [g, arr] of [["A", A], ["B", B]]) {
    for (const c of arr) {
      if (!byType.has(c.type)) byType.set(c.type, { A: new Set(), B: new Set(), nA: 0, nB: 0 });
      const e = byType.get(c.type);
      if (g === "A") e.nA++; else e.nB++;
      if (key) e[g].add(key(c));
    }
  }
  let w = 0;
  for (const [, g] of byType) {
    const a = key ? g.A.size : g.nA;
    const b = key ? g.B.size : g.nB;
    if (a >= 2 && b >= 2) w += 1 / (1 / a + 1 / b);
  }
  return w;
}
const codaLeverage = (A, B) => leverage(A, B);
const repLeverage = (A, B) => leverage(A, B, (c) => c.unit);

/** Pooled WITHIN-type mean log-duration difference (signed, A - B). */
function withinTypeLogDiff(A, B) {
  const byType = new Map();
  for (const [g, arr] of [["A", A], ["B", B]]) {
    for (const c of arr) {
      if (!byType.has(c.type)) byType.set(c.type, { A: [], B: [] });
      byType.get(c.type)[g].push(c.logdur);
    }
  }
  let num = 0, wsum = 0;
  for (const [, g] of byType) {
    if (g.A.length < 2 || g.B.length < 2) continue;
    const mean = (xs) => xs.reduce((s, v) => s + v, 0) / xs.length;
    const h = 1 / (1 / g.A.length + 1 / g.B.length);
    num += h * (mean(g.A) - mean(g.B));
    wsum += h;
  }
  return wsum ? num / wsum : NaN;
}

/** Raw, type-IGNORING mean log-duration difference (signed, A - B). */
function rawLogDiff(A, B) {
  const mean = (xs) => xs.reduce((s, v) => s + v, 0) / xs.length;
  return mean(A.map((c) => c.logdur)) - mean(B.map((c) => c.logdur));
}

// ---- runner ----------------------------------------------------------------

function runArm({ name, A, B, statistic, statName }) {
  const items = A.concat(B);
  const labels = items.map((_, i) => (i < A.length ? "A" : "B"));
  const clusters = items.map((c) => c.unit);
  const res = permutationTest({
    items, labels, clusters, statistic, iterations: ITERATIONS, seed: SEED,
  });
  return {
    arm: name, stat: statName,
    nA: A.length, nB: B.length,
    clustersA: new Set(A.map((c) => c.unit)).size,
    clustersB: new Set(B.map((c) => c.unit)).size,
    leverage: codaLeverage(A, B),
    leverageRepertoire: repLeverage(A, B),
    observed: res.observed,
    nullMean: res.nullMean,
    z: res.z,
    p: res.p,
    // F21: rhythm.js censors p at the Monte-Carlo floor (ge+1)/(iters+1) and
    // reports pResolutionLimit as the COMBINATORIAL floor (~1e-32), which made
    // G2's "p-resolution < 0.01" clause vacuous for every sampled arm. The
    // achievable floor is the sampling one.
    pAtFloor: res.p <= 1 / (ITERATIONS + 1) + 1e-12,
    pResolutionLimit: Math.max(res.pResolutionLimit, 1 / (ITERATIONS + 1)),
    pResolutionCombinatorial: res.pResolutionLimit,
    clusterCount: res.clusterCount,
  };
}

function gateVerdict(r) {
  const fails = [];
  if (r.leverage < LEVERAGE_FLOOR) fails.push(`G1 leverage ${r.leverage.toFixed(1)} < ${LEVERAGE_FLOOR}`);
  if (Math.min(r.clustersA, r.clustersB) < MIN_CLUSTERS_PER_SIDE)
    fails.push(`G2 clusters ${r.clustersA}/${r.clustersB} < ${MIN_CLUSTERS_PER_SIDE}`);
  if (!(r.pResolutionLimit < P_RESOLUTION_MAX))
    fails.push(`G2 p-resolution ${r.pResolutionLimit.toExponential(2)} >= ${P_RESOLUTION_MAX}`);
  return fails;
}

const fmt = (v, n = 4) => (Number.isFinite(v) ? v.toFixed(n) : "  n/a");
const rule = () => console.log("=".repeat(96));

const codas = loadCodas();
rule();
console.log("EXPERIMENT 11 — MEDITERRANEAN WITHIN-TYPE CLAN RHYTHM");
rule();
console.log(`corpus     Hersh et al. 2026, Proc R Soc B 293:20260165 — OSF W39RM`);
console.log(`           ${codas.length.toLocaleString()} codas with usable intervals ` +
            `(of 5,291 rows), ${new Set(codas.map((c) => c.unit)).size} repertoires`);
console.log(`cluster    grpvar (repertoire) — socunit is empty for all Balearic rows`);
console.log(`null       group label permuted across whole repertoires, ${ITERATIONS} iters, seed ${SEED}`);
console.log(`gates      G1 coda-level leverage >= ${LEVERAGE_FLOOR} — the floor INHERITED from Dominica,`);
console.log(`           which sits exactly on it (the test is <, so 33.3 itself passes).`);
console.log(`           Repertoire-level leverage is reported beside it: the null resolves`);
console.log(`           repertoires, so the coda figure overstates what the permutation sees.`);
console.log(`           G2 >= ${MIN_CLUSTERS_PER_SIDE} clusters/side and p-resolution < ${P_RESOLUTION_MAX}`);
console.log(`\nCIRCULARITY: coda types are ICI-pattern-defined, so "the populations use`);
console.log(`different types" is true by construction and is NOT tested. Only within-`);
console.log(`shared-type timing is a real question. The published dialect contrast is`);
console.log(`partly carried by distinct type labels (slow 3+1 vs fast 3++1), so the raw`);
console.log(`type-ignoring difference is reported beside every within-type contrast.`);

const SUBSETS = [
  { key: "4click-clean", label: "4-click, clean (PRIMARY)", f: (c) => c.nClicks === 4 && c.contam === "clean" },
  { key: "5click-clean", label: "5-click, clean", f: (c) => c.nClicks === 5 && c.contam === "clean" },
  { key: "4click-all", label: "4-click, incl. contaminated (sensitivity)", f: (c) => c.nClicks === 4 },
];

const CONTRASTS = [
  { key: "C1", label: "C1 region  BAL vs HEL",
    pool: (cs) => cs, A: (c) => c.loc === "BAL", B: (c) => c.loc === "HEL" },
  { key: "C2", label: "C2 dialect slow vs fast",
    pool: (cs) => cs, A: (c) => c.dialect === "slow", B: (c) => c.dialect === "fast" },
  { key: "C3", label: "C3 within-HEL slow vs fast (exploratory)",
    pool: (cs) => cs.filter((c) => c.loc === "HEL"), A: (c) => c.dialect === "slow", B: (c) => c.dialect === "fast" },
];

const results = [];

for (const sub of SUBSETS) {
  const pool0 = codas.filter(sub.f);
  rule();
  console.log(`SUBSET ${sub.label}   n = ${pool0.length.toLocaleString()}`);
  rule();
  console.log(`${"arm".padEnd(42)} ${"lever".padStart(7)} ${"clust".padStart(7)} ` +
              `${"T".padStart(8)} ${"nullT".padStart(8)} ${"z".padStart(7)} ${"p".padStart(9)}`);
  console.log("-".repeat(96));

  for (const con of CONTRASTS) {
    const pool = con.pool(pool0);
    const A = pool.filter(con.A), B = pool.filter(con.B);
    if (A.length < 2 || B.length < 2) {
      console.log(`${(con.label + " — insufficient data").padEnd(42)}`);
      continue;
    }
    const rawD = rawLogDiff(A, B);
    const winD = withinTypeLogDiff(A, B);

    for (const [stat, statName] of [[T_tempo, "T_tempo"], [T_shape, "T_shape"]]) {
      const r = runArm({ name: `${sub.key}/${con.key}`, A, B, statistic: stat, statName });
      r.subset = sub.key; r.contrast = con.key; r.label = con.label;
      r.rawLogDiff = rawD;
      r.withinTypeLogDiff = winD;
      r.rawTempoRatio = Math.exp(rawD);
      r.withinTypeTempoRatio = Math.exp(winD);
      r.retainedFraction = Math.abs(winD) / Math.abs(rawD);
      r.gateFailures = gateVerdict(r);
      results.push(r);
      const flag = r.gateFailures.length ? " GATE-FAIL" : (r.p < 0.05 ? " *" : "");
      console.log(`${(con.label + "  " + statName).padEnd(42)} ` +
                  `${r.leverage.toFixed(1).padStart(7)} ` +
                  `${r.leverageRepertoire.toFixed(1).padStart(6)} ` +
                  `${(r.clustersA + "/" + r.clustersB).padStart(7)} ` +
                  `${fmt(r.observed, 3).padStart(8)} ${fmt(r.nullMean, 3).padStart(8)} ` +
                  `${fmt(r.z, 2).padStart(7)} ${(r.pAtFloor ? "<1e-4" : fmt(r.p)).padStart(9)}${flag}`);
    }
    // F13: |within|/|raw| exceeds 1 on the 5-click subset (conditioning
    // AMPLIFIES rather than attenuates), which the old print reported as
    // "357.8% of raw retained" — a label that reads like attenuation and
    // mis-scored registered prediction 4. Sign is also no longer discarded.
    const retained = Math.abs(winD) / Math.abs(rawD);
    const sameSign = Math.sign(winD) === Math.sign(rawD);
    console.log(`${"".padEnd(42)} tempo ratio A/B — raw ${Math.exp(rawD).toFixed(3)}` +
                `   within-type ${Math.exp(winD).toFixed(3)}   ` +
                (retained > 1
                  ? `AMPLIFICATION — within-type effect is ${retained.toFixed(2)}x raw`
                  : `${(retained * 100).toFixed(1)}% of raw retained`) +
                (sameSign ? "" : "   SIGN FLIP vs raw"));
    console.log("-".repeat(96));
  }
}

// ---- gate summary ----------------------------------------------------------
rule();
console.log("GATE SUMMARY");
rule();
for (const r of results) {
  const v = r.gateFailures.length ? `FAIL — ${r.gateFailures.join("; ")}` : "pass";
  console.log(`${(r.subset + "/" + r.contrast + " " + r.stat).padEnd(34)} ${v}`);
}
console.log(`\nNOTE (F21): G2's p-resolution clause did no gating work — rhythm.js reports the`);
console.log(`combinatorial floor (~1e-32), so the clause passed vacuously for every arm. The`);
console.log(`achievable floor is the sampling floor 1/(iters+1) = ${(1/(ITERATIONS+1)).toExponential(1)}.`);
console.log(`\ncoarsest p-resolution limit across arms: ` +
            `${Math.max(...results.map((r) => r.pResolutionLimit)).toExponential(2)}  ` +
            `(Dominica exp 01: 1.52e-2)`);

mkdirSync(OUT, { recursive: true });
writeFileSync(join(OUT, "med_clan.json"), JSON.stringify({
  generated: "deterministic — no timestamp recorded by design",
  source: { paper: "Hersh et al. 2026, Proc R Soc B 293:20260165", deposit: "OSF W39RM" },
  preregistered: { ITERATIONS, SEED, LEVERAGE_FLOOR, MIN_CLUSTERS_PER_SIDE, P_RESOLUTION_MAX },
  corpus: { codasUsable: codas.length, repertoires: new Set(codas.map((c) => c.unit)).size },
  results,
}, null, 1) + "\n");
console.log(`\nartifact: experiments/11-mediterranean-clan-rhythm/artifacts/med_clan.json`);
