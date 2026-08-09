#!/usr/bin/env node
/**
 * Experiment 11 — POST-HOC CONTROLS, revision 2.
 *
 * Revision 1 (2026-08-08) was reviewed by four adversarial personas and found
 * to contain three code defects that produced headline numbers. Revision 2
 * applies the registered fixes. The superseded behaviour is RECORDED, not
 * overwritten, wherever it produced a number that was quoted.
 *
 * Defects fixed, with the review's finding ids:
 *   F1  overlapYears was computed across ALL click counts and then applied
 *       per-subset, admitting 159 Hellenic 5-click codas from years with zero
 *       Balearic 5-click codas. Now computed per subset.
 *   F7  residualiseByYear subtracted a year mean POOLED ACROSS TYPES and then
 *       fed the residuals to a within-type contrast. Re-keyed to year x type,
 *       and a restriction-only rung is added so row-restriction and period
 *       adjustment are no longer confounded in one step.
 *   F9  leave-one-out recomputed only the observed statistic, never the null,
 *       so it could not see that dropping one of 114 repertoires moves the
 *       registered primary from p = 0.324 to p = 0.0085.
 *
 * New analyses the review required before a Result can be written:
 *   F2  leverage-weighted direction, repertoire bootstrap CI, LOO range
 *   F3  signed estimator, bootstrap CI, MDE, leverage-calibration slope
 *   F5  R^2 of type on duration; three pooling rules; rate/pause decomposition
 *   F8  cluster ladder including Hellenic social units
 *   F14 3-click arm and per-subset conditioning resolution
 *   F16 the corpus's own measurement floor (Balearic annotation eras)
 *   F18 negative control, reported WITH its leverage range
 *   F23 BH family-size sensitivity
 *
 * Everything here is POST-HOC and flagged as such.
 */

import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { createHash } from "node:crypto";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { permutationTest } from "../explorer/js/rhythm.js";

const HERE = dirname(fileURLToPath(import.meta.url));
const ROOT = join(HERE, "..");
const CSV = join(ROOT, "data", "med", "data_MedSpermWhales_AnalysedCodas.csv");
const OUT = join(ROOT, "experiments", "11-mediterranean-clan-rhythm", "artifacts");

const ITERATIONS = 10000;
const LOO_ITERATIONS = 1000;      // 114 repertoires x 2 arms; resolution 1/1001
const BOOTSTRAP = 2000;
const SEED = 1;
const LEVERAGE_FLOOR = 33.3;

// ---- infrastructure --------------------------------------------------------

function mulberry32(a) {
  return function () {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const raw = readFileSync(CSV);
const CSV_SHA = createHash("sha256").update(raw).digest("hex");

function loadCodas() {
  const lines = raw.toString("utf8").trim().split("\n");
  const head = lines[0].split(",").map((s) => s.trim());
  const idx = Object.fromEntries(head.map((h, i) => [h, i]));
  const out = [];
  let dropped = 0;
  for (let li = 1; li < lines.length; li++) {
    const f = lines[li].split(",");
    const nClicks = Number(f[idx.nclicks]);
    const ici = [];
    for (let k = 1; k <= nClicks - 1; k++) ici.push(Number(f[idx["ICI" + k]]));
    if (ici.some((v) => !(v > 0))) { dropped++; continue; }
    const sum = ici.reduce((s, v) => s + v, 0);
    // F16: Balearic annotation eras differ in numeric precision. A coda whose
    // every ICI is expressible in <=3 decimal places is "coarse".
    const coarse = ici.every((v) => Math.abs(v * 1000 - Math.round(v * 1000)) < 1e-9);
    out.push({
      unit: f[idx.grpvar], loc: f[idx.loc], dialect: f[idx.dialectname],
      type: f[idx.codatype], contam: f[idx.codacontam], year: f[idx.year],
      socunit: (f[idx.socunit] || "").trim(), codamax: Number(f[idx.codamax]),
      nClicks, ici, coarse,
      std: ici.map((v) => v / sum),
      logdur: Math.log(sum),
      lograte: Math.log(ici.slice(0, Math.max(1, ici.length - 1)).reduce((s, v) => s + v, 0)),
      logpause: Math.log(ici[ici.length - 1]),
    });
  }
  return { codas: out, dropped };
}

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
  const se = Math.sqrt((varAcc / df) / wsum);       // F11: no spurious d
  return se > 0 ? Math.sqrt(sq) / se : 0;
}

const val = (c, field) => (c["r_" + field] ?? c[field]);
const T_shape = (A, B) => studentised(A, B, (c) => c.rstd ?? c.std);
const T_tempo = (A, B) => studentised(A, B, (c) => [val(c, "logdur")]);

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
    const a = key ? g.A.size : g.nA, b = key ? g.B.size : g.nB;
    if (a >= 2 && b >= 2) w += 1 / (1 / a + 1 / b);
  }
  return w;
}
const repLev = (A, B) => leverage(A, B, (c) => c.unit);

const mean = (xs) => xs.reduce((s, v) => s + v, 0) / xs.length;

/**
 * Signed, pooled within-type difference on `field` (A - B), under a choice of
 * per-type weight. F5: the retained fraction is weighting-dependent, so the
 * rule is a parameter rather than a hidden default.
 */
function withinTypeDiff(A, B, field = "logdur", weight = "harmonic") {
  const byType = new Map();
  for (const [g, arr] of [["A", A], ["B", B]]) {
    for (const c of arr) {
      if (!byType.has(c.type)) byType.set(c.type, { A: [], B: [] });
      byType.get(c.type)[g].push(val(c, field));
    }
  }
  let num = 0, wsum = 0;
  for (const [, g] of byType) {
    const nA = g.A.length, nB = g.B.length;
    if (nA < 2 || nB < 2) continue;
    const w = weight === "harmonic" ? 1 / (1 / nA + 1 / nB)
            : weight === "n" ? nA + nB
            : 1;
    num += w * (mean(g.A) - mean(g.B));
    wsum += w;
  }
  return wsum ? num / wsum : NaN;
}
const rawDiff = (A, B, field = "logdur") =>
  mean(A.map((c) => val(c, field))) - mean(B.map((c) => val(c, field)));

function run(A, B, statistic, iterations = ITERATIONS) {
  const items = A.concat(B);
  return permutationTest({
    items, labels: items.map((_, i) => (i < A.length ? "A" : "B")),
    clusters: items.map((c) => c.unit), statistic, iterations, seed: SEED,
  });
}

const fmt = (v, n = 4) => (Number.isFinite(v) ? v.toFixed(n) : "  n/a");
const pStr = (p, iters = ITERATIONS) =>
  (p <= 1 / (iters + 1) + 1e-12 ? `<${(1 / (iters + 1)).toExponential(0)}` : fmt(p));
const rule = (c = "=") => console.log(c.repeat(96));

const { codas, dropped } = loadCodas();
const clean = codas.filter((c) => c.contam === "clean");
const record = { postHoc: true, revision: 2, csvSha256: CSV_SHA, droppedRows: dropped,
                 params: { ITERATIONS, LOO_ITERATIONS, BOOTSTRAP, SEED, LEVERAGE_FLOOR }, controls: {} };

const sub = (n) => clean.filter((c) => c.nClicks === n);
const BAL = (c) => c.loc === "BAL", HEL = (c) => c.loc === "HEL";

rule();
console.log("EXPERIMENT 11 — POST-HOC CONTROLS (revision 2, after adversarial review)");
rule();
console.log(`csv sha256 ${CSV_SHA.slice(0, 16)}...   rows dropped for non-positive ICI: ${dropped}`);

// ============================================================ E. the estimator
rule();
console.log("E. SIGNED ESTIMATOR, BOOTSTRAP CI, DETECTION FLOOR  (F3 — the registered");
console.log("   statistic is two-sided and leverage-dependent; these bound what it can see)");
rule();

function bootstrapCI(A, B, field = "logdur", weight = "harmonic") {
  const rng = mulberry32(SEED);
  const unitsA = [...new Set(A.map((c) => c.unit))];
  const unitsB = [...new Set(B.map((c) => c.unit))];
  const byUnit = new Map();
  for (const c of A.concat(B)) {
    if (!byUnit.has(c.unit)) byUnit.set(c.unit, []);
    byUnit.get(c.unit).push(c);
  }
  const draws = [];
  for (let b = 0; b < BOOTSTRAP; b++) {
    const a2 = [], b2 = [];
    for (let i = 0; i < unitsA.length; i++) a2.push(...byUnit.get(unitsA[Math.floor(rng() * unitsA.length)]));
    for (let i = 0; i < unitsB.length; i++) b2.push(...byUnit.get(unitsB[Math.floor(rng() * unitsB.length)]));
    const v = withinTypeDiff(a2, b2, field, weight);
    if (Number.isFinite(v)) draws.push(v);
  }
  draws.sort((x, y) => x - y);
  const q = (f) => draws[Math.min(draws.length - 1, Math.floor(f * draws.length))];
  const point = withinTypeDiff(A, B, field, weight);
  const sameSign = draws.filter((v) => Math.sign(v) === Math.sign(point)).length / draws.length;
  const se = Math.sqrt(mean(draws.map((v) => (v - mean(draws)) ** 2)));
  return { point, lo: q(0.025), hi: q(0.975), sameSign, se, n: draws.length };
}

/** Permutation p for the SIGNED estimator, same cluster null. */
function signedP(A, B, field = "logdur") {
  const r = run(A, B, (a, b) => Math.abs(withinTypeDiff(a, b, field)));
  return r;
}

const eRows = [];
for (const [label, n] of [["4-click (PRIMARY)", 4], ["5-click", 5], ["3-click (post-hoc, F14)", 3]]) {
  const pool = sub(n), A = pool.filter(BAL), B = pool.filter(HEL);
  if (A.length < 2 || B.length < 2) continue;
  const ci = bootstrapCI(A, B);
  const sp = signedP(A, B);
  const mde = 2.80 * ci.se;                       // 80% power, two-sided alpha .05
  const row = {
    subset: `${n}click`, label,
    pointLog: ci.point, ratio: Math.exp(ci.point),
    ciLo: Math.exp(ci.lo), ciHi: Math.exp(ci.hi), sameSignFrac: ci.sameSign,
    bootSE: ci.se, mdeLog: mde, mdePct: (Math.exp(mde) - 1) * 100,
    observedPct: (Math.exp(Math.abs(ci.point)) - 1) * 100,
    signedP: sp.p, levCoda: leverage(A, B), levRep: repLev(A, B),
  };
  eRows.push(row);
  console.log(`${label.padEnd(26)} within-type ratio ${row.ratio.toFixed(4)} ` +
              `(${(row.observedPct).toFixed(1)}%)  95% CI ${row.ciLo.toFixed(4)}-${row.ciHi.toFixed(4)}  ` +
              `${(ci.sameSign * 100).toFixed(1)}% same-signed`);
  console.log(`${"".padEnd(26)} signed permutation p ${pStr(sp.p)}   bootstrap SE ${ci.se.toFixed(4)}   ` +
              `MDE(80%) ${row.mdePct.toFixed(1)}%  vs observed ${row.observedPct.toFixed(1)}%` +
              `${row.observedPct < row.mdePct ? "  — BELOW DETECTION FLOOR" : ""}`);
  console.log(`${"".padEnd(26)} leverage coda ${row.levCoda.toFixed(1)}  repertoire ${row.levRep.toFixed(1)}` +
              `${row.levRep < LEVERAGE_FLOOR ? "  (repertoire-level BELOW floor)" : ""}`);
}
record.controls.estimator = eRows;

// ------------------------------------------- calibration slope + neg control
console.log("\n  calibration of the registered statistic (F3/F18): true-null splits WITHIN Balearic");
const rngC = mulberry32(SEED + 7);
const pool4 = sub(4).filter(BAL);
const balUnits = [...new Set(pool4.map((c) => c.unit))];
const calib = [];
let reject = 0, ncal = 0;
for (let draw = 0; draw < 60; draw++) {
  const frac = 0.25 + 0.75 * (draw % 4) / 3;                 // vary leverage
  const keep = balUnits.filter(() => rngC() < frac);
  if (keep.length < 6) continue;
  // Fisher-Yates. The first revision used [...].sort(() => rng() - 0.5), a
  // biased shuffle that produced 0/60 rejections against a nominal 5% — a
  // broken negative control reads as a reassuring one, which is the failure
  // mode this control exists to prevent.
  const shuffled = [...keep];
  for (let i = shuffled.length - 1; i > 0; i--) {
    const j = Math.floor(rngC() * (i + 1));
    [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
  }
  const half = new Set(shuffled.slice(0, Math.floor(shuffled.length / 2)));
  const keepSet = new Set(keep);
  const P = pool4.filter((c) => keepSet.has(c.unit));
  const A = P.filter((c) => half.has(c.unit)), B = P.filter((c) => !half.has(c.unit));
  if (A.length < 20 || B.length < 20) continue;
  const lev = leverage(A, B);
  if (!(lev > 0)) continue;
  const T = studentised(A, B, (c) => [c.logdur]);
  calib.push({ lev, T });
  const r = run(A, B, T_tempo, 500);
  ncal++; if (r.p < 0.05) reject++;
}
const lx = calib.map((c) => Math.log(c.lev)), ly = calib.map((c) => Math.log(Math.max(c.T, 1e-9)));
const mx = mean(lx), my = mean(ly);
const slope = lx.reduce((s, v, i) => s + (v - mx) * (ly[i] - my), 0) /
              lx.reduce((s, v) => s + (v - mx) ** 2, 0);
console.log(`    log-log slope of T vs leverage: ${slope.toFixed(3)}  ` +
            `(Dominica 0.31, Pacific 0.115 — higher means T is more leverage-dependent)`);
console.log(`    leverage range spanned: ${Math.min(...calib.map((c) => c.lev)).toFixed(0)}-` +
            `${Math.max(...calib.map((c) => c.lev)).toFixed(0)}  ` +
            `(the tested split sits at ${leverage(sub(4).filter(BAL), sub(4).filter(HEL)).toFixed(0)})`);
console.log(`    negative control: ${reject}/${ncal} true-null splits reject at 0.05 ` +
            `(nominal 5%) — MUST be read with the leverage range above`);
record.controls.calibration = { slope, reject, ncal, levMin: Math.min(...calib.map((c) => c.lev)),
                                levMax: Math.max(...calib.map((c) => c.lev)) };

// =========================================================== A. attenuation
rule();
console.log("A. ATTENUATION ROBUSTNESS  (F5 — how much of '95% removed' is definitional?)");
rule();

function r2TypeOn(pool, field) {
  const byType = new Map();
  for (const c of pool) {
    if (!byType.has(c.type)) byType.set(c.type, []);
    byType.get(c.type).push(val(c, field));
  }
  const all = pool.map((c) => val(c, field));
  const gm = mean(all);
  let sst = 0, sse = 0;
  for (const v of all) sst += (v - gm) ** 2;
  for (const [, arr] of byType) { const m = mean(arr); for (const v of arr) sse += (v - m) ** 2; }
  return 1 - sse / sst;
}

const aRows = [];
for (const n of [4, 5, 3]) {
  const pool = sub(n), A = pool.filter(BAL), B = pool.filter(HEL);
  if (A.length < 2 || B.length < 2) continue;
  const r2 = r2TypeOn(pool, "logdur");
  const line = { subset: `${n}click`, r2TypeOnDuration: r2, weightings: {}, measures: {} };
  console.log(`${n}-click:  R^2 of codatype on log-duration = ${r2.toFixed(4)}` +
              `  — the ceiling on how much conditioning COULD remove`);
  for (const w of ["harmonic", "n", "equal"]) {
    const rawD = rawDiff(A, B), winD = withinTypeDiff(A, B, "logdur", w);
    line.weightings[w] = { withinRatio: Math.exp(winD), retained: Math.abs(winD) / Math.abs(rawD) };
    console.log(`   weight ${w.padEnd(9)} within ratio ${Math.exp(winD).toFixed(4)}  ` +
                `retained ${(Math.abs(winD) / Math.abs(rawD) * 100).toFixed(1)}%` +
                `${Math.sign(winD) !== Math.sign(rawD) ? "  SIGN FLIP vs raw" : ""}`);
  }
  for (const [f, lbl] of [["logdur", "duration"], ["lograte", "click rate (leading ICIs)"], ["logpause", "terminal pause"]]) {
    const rawD = rawDiff(A, B, f), winD = withinTypeDiff(A, B, f);
    line.measures[f] = { rawRatio: Math.exp(rawD), withinRatio: Math.exp(winD), retained: Math.abs(winD) / Math.abs(rawD) };
    console.log(`   measure ${lbl.padEnd(25)} raw ${Math.exp(rawD).toFixed(3)} -> within ${Math.exp(winD).toFixed(3)}  ` +
                `(${(Math.abs(winD) / Math.abs(rawD) * 100).toFixed(1)}% retained)`);
  }
  aRows.push(line);
}
record.controls.attenuation = aRows;

// ====================================================== M. measurement floor
rule();
console.log("M. MEASUREMENT FLOOR  (F16 — Balearic annotation eras, no biology involved)");
rule();
for (const n of [4, 5]) {
  const b = sub(n).filter(BAL);
  const eraA = b.filter((c) => c.coarse), eraB = b.filter((c) => !c.coarse);
  const hCoarse = sub(n).filter(HEL).filter((c) => c.coarse).length;
  console.log(`${n}-click Balearic: coarse(<=3dp) ${eraA.length}/${b.length} = ` +
              `${(eraA.length / b.length * 100).toFixed(1)}%   Hellenic coarse ` +
              `${hCoarse}/${sub(n).filter(HEL).length}`);
  if (eraA.length >= 20 && eraB.length >= 20) {
    const d = withinTypeDiff(eraA, eraB);
    console.log(`   pipeline-only within-type ratio, coarse vs fine INSIDE Balearic: ` +
                `${Math.exp(d).toFixed(4)}  (leverage ${leverage(eraA, eraB).toFixed(1)})`);
  }
  // residual restricted to the fine-precision Balearic side
  const A = eraB, B = sub(n).filter(HEL);
  if (A.length >= 20 && B.length >= 20) {
    const ci = bootstrapCI(A, B);
    console.log(`   residual with Balearic restricted to fine-precision era: ratio ` +
                `${Math.exp(ci.point).toFixed(4)}  CI ${Math.exp(ci.lo).toFixed(4)}-${Math.exp(ci.hi).toFixed(4)}  ` +
                `${(ci.sameSign * 100).toFixed(1)}% same-signed  leverage ${leverage(A, B).toFixed(1)}`);
    record.controls.measurementFloor = record.controls.measurementFloor || {};
    record.controls.measurementFloor[`${n}click`] = {
      coarseFrac: eraA.length / b.length,
      fineOnlyRatio: Math.exp(ci.point), ciLo: Math.exp(ci.lo), ciHi: Math.exp(ci.hi),
      sameSign: ci.sameSign, leverage: leverage(A, B),
    };
  }
}

// ================================================================ D. direction
rule();
console.log("D. DIRECTION  (F2 — leverage-weighted, not an unweighted type count)");
rule();
const dRows = [];
for (const n of [4, 5]) {
  const pool = sub(n), A = pool.filter(BAL), B = pool.filter(HEL);
  const byType = new Map();
  for (const c of pool) {
    if (!byType.has(c.type)) byType.set(c.type, { BAL: [], HEL: [] });
    byType.get(c.type)[c.loc].push(c.logdur);
  }
  let levPos = 0, levTot = 0, nPos = 0, nTot = 0;
  const per = [];
  for (const [t, g] of [...byType].sort()) {
    if (g.BAL.length < 2 || g.HEL.length < 2) continue;
    const h = 1 / (1 / g.BAL.length + 1 / g.HEL.length);
    const d = mean(g.BAL) - mean(g.HEL);
    per.push({ type: t, nB: g.BAL.length, nH: g.HEL.length, logdiff: d, lev: h });
    levTot += h; nTot++;
    if (d > 0) { levPos += h; nPos++; }
  }
  const ci = bootstrapCI(A, B);
  console.log(`${n}-click: unweighted ${nPos}/${nTot} types BAL-longer  BUT ` +
              `leverage-weighted ${(levPos / levTot * 100).toFixed(1)}% of leverage is BAL-longer`);
  console.log(`   pooled ratio ${Math.exp(ci.point).toFixed(4)}  bootstrap 95% CI ` +
              `${Math.exp(ci.lo).toFixed(4)}-${Math.exp(ci.hi).toFixed(4)}  ` +
              `${(ci.sameSign * 100).toFixed(1)}% of draws same-signed`);
  for (const x of per) {
    console.log(`     type ${x.type.padStart(3)} nBAL ${String(x.nB).padStart(4)} nHEL ${String(x.nH).padStart(4)} ` +
                `lev ${x.lev.toFixed(1).padStart(5)}  logdiff ${x.logdiff >= 0 ? "+" : ""}${x.logdiff.toFixed(3)}`);
  }
  dRows.push({ subset: `${n}click`, unweightedBalLonger: `${nPos}/${nTot}`,
               leverageWeightedBalLongerFrac: levPos / levTot, per });
}
record.controls.direction = dRows;

// ================================================================= Y. year
rule();
console.log("Y. YEAR CONTROL  (F1 per-subset overlap years; F7 year x type keying;");
console.log("   restriction and adjustment separated into their own rungs)");
rule();
const yRows = [];
for (const n of [4, 5]) {
  const pool0 = sub(n);
  const yB = new Set(pool0.filter(BAL).map((c) => c.year));
  const yH = new Set(pool0.filter(HEL).map((c) => c.year));
  const overlap = [...yB].filter((y) => yH.has(y)).sort();
  console.log(`\n${n}-click overlap years (BOTH regions present at THIS click count): ${overlap.join(", ")}`);

  const restricted = pool0.filter((c) => overlap.includes(c.year));
  const rungs = [
    ["restriction only (no adjustment)", (p) => p.map((c) => ({ ...c }))],
    ["+ residualise within YEAR (superseded, F7)", (p) => resid(p, (c) => c.year)],
    ["+ residualise within YEAR x TYPE (corrected)", (p) => resid(p, (c) => c.year + "|" + c.type)],
  ];
  for (const [label, prep] of rungs) {
    const P = prep(restricted);
    const A = P.filter(BAL), B = P.filter(HEL);
    if (A.length < 2 || B.length < 2) continue;
    const lev = leverage(A, B), lr = repLev(A, B);
    const rt = run(A, B, T_tempo), rs = run(A, B, T_shape);
    const below = lev < LEVERAGE_FLOOR;
    const row = { subset: `${n}click`, rung: label, nA: A.length, nB: B.length,
                  leverage: lev, leverageRep: lr, belowFloor: below,
                  pTempo: rt.p, pShape: rs.p, tTempo: rt.observed, tShape: rs.observed,
                  nullMeanTempo: rt.nullMean,
                  withinRatio: Math.exp(withinTypeDiff(A, B)) };
    yRows.push(row);
    console.log(`  ${label.padEnd(44)} n ${A.length}/${B.length}  lev ${lev.toFixed(1)}` +
                `  ratio ${row.withinRatio.toFixed(4)}  p_tempo ${pStr(rt.p)}  p_shape ${pStr(rs.p)}` +
                `${below ? "   G1 FAIL — UNDETERMINABLE, p NOT INTERPRETED" : ""}`);
  }
}
function resid(pool, keyf) {
  const copy = pool.map((c) => ({ ...c }));
  const byKey = new Map();
  for (const c of copy) {
    const k = keyf(c);
    if (!byKey.has(k)) byKey.set(k, []);
    byKey.get(k).push(c);
  }
  for (const [, arr] of byKey) {
    const d = arr[0].std.length;
    const m = new Float64Array(d);
    let ml = 0;
    for (const c of arr) {
      for (let i = 0; i < d; i++) m[i] += c.std[i] / arr.length;
      ml += c.logdur / arr.length;
    }
    for (const c of arr) {
      c.rstd = c.std.map((v, i) => v - m[i]);
      c.r_logdur = c.logdur - ml;
    }
  }
  return copy;
}
record.controls.year = yRows;

// ============================================================ K. cluster ladder
rule();
console.log("K. CLUSTER LADDER  (F8 — grpvar is one recording DAY for 115 of 116 repertoires,");
console.log("   which the pre-registration explicitly prohibited; Hellenic social units exist)");
rule();
{
  const dates = new Map();
  for (const c of codas) {
    if (!dates.has(c.unit)) dates.set(c.unit, new Set());
  }
  const helWithUnit = clean.filter(HEL).filter((c) => c.socunit).length;
  console.log(`Hellenic rows carrying socunit: ${helWithUnit}/${clean.filter(HEL).length}` +
              `   Balearic: ${clean.filter(BAL).filter((c) => c.socunit).length}/${clean.filter(BAL).length}`);
  const kRows = [];
  for (const n of [4, 5]) {
    const pool = sub(n).map((c) => ({ ...c }));
    for (const c of pool) c.unit = c.loc === "HEL" && c.socunit ? "S:" + c.socunit : "G:" + c.unit;
    const A = pool.filter(BAL), B = pool.filter(HEL);
    if (A.length < 2 || B.length < 2) continue;
    const rt = run(A, B, T_tempo), rs = run(A, B, T_shape);
    const nc = new Set(pool.map((c) => c.unit)).size;
    kRows.push({ subset: `${n}click`, clusters: nc, pTempo: rt.p, pShape: rs.p });
    console.log(`  ${n}-click, Hellenic clustered by SOCIAL UNIT: ${nc} clusters  ` +
                `p_tempo ${pStr(rt.p)}  p_shape ${pStr(rs.p)}`);
  }
  record.controls.clusterLadder = kRows;
}

// ================================================================ L. LOO+null
rule();
console.log(`L. LEAVE-ONE-REPERTOIRE-OUT WITH THE NULL RE-RUN  (F9 — ${LOO_ITERATIONS} iters/fit)`);
rule();
const lRows = [];
for (const [stat, sname] of [[T_tempo, "T_tempo"], [T_shape, "T_shape"]]) {
  const pool = sub(4);
  const A0 = pool.filter(BAL), B0 = pool.filter(HEL);
  const units = [...new Set(pool.map((c) => c.unit))];
  const fits = [];
  for (const u of units) {
    const A = A0.filter((c) => c.unit !== u), B = B0.filter((c) => c.unit !== u);
    if (A.length < 20 || B.length < 20) continue;
    const r = run(A, B, stat, LOO_ITERATIONS);
    fits.push({ unit: u, T: r.observed, p: r.p, nullMean: r.nullMean });
  }
  fits.sort((a, b) => a.p - b.p);
  const below = fits.filter((f) => f.p < 0.05);
  const row = { arm: `4click/C1/${sname}`, nFits: fits.length, belowP05: below.length,
                worst: fits[0], best: fits[fits.length - 1],
                flippers: below.map((f) => ({ unit: f.unit, p: f.p })) };
  lRows.push(row);
  console.log(`${row.arm.padEnd(22)} ${fits.length} fits   p range ${pStr(fits[0].p, LOO_ITERATIONS)} .. ` +
              `${fmt(fits[fits.length - 1].p)}   ${below.length} of ${fits.length} fall below 0.05`);
  if (below.length) {
    console.log(`   dropping any one of: ${below.map((f) => `${f.unit} (p ${fmt(f.p)})`).join(", ")}`);
  }
}
record.controls.leaveOneOut = lRows;

// =================================================================== F. FDR
rule();
console.log("F. MULTIPLICITY  (F23 — family-size sensitivity)");
rule();
const reg = JSON.parse(readFileSync(join(OUT, "med_clan.json"), "utf8"));
const passing = reg.results.filter((r) => r.gateFailures.length === 0);
const bh = (ps, m) => {
  const order = ps.map((p, i) => ({ p, i })).sort((a, b) => a.p - b.p);
  let prev = 1; const q = new Array(ps.length);
  for (let k = order.length - 1; k >= 0; k--) {
    const v = Math.min(prev, (order[k].p * m) / (k + 1));
    q[order[k].i] = v; prev = v;
  }
  return q;
};
const ps = passing.map((r) => r.p);
for (const m of [12, 18, 20, 26]) {
  const q = bh(ps, m);
  const surv = passing.filter((_, i) => q[i] < 0.05).length;
  console.log(`  family m=${String(m).padStart(2)}: ${surv} of ${passing.length} arms survive q<0.05   ` +
              `max q among 5-click arms ${Math.max(...passing.map((r, i) => r.subset === "5click-clean" ? q[i] : 0)).toFixed(4)}`);
}
console.log(`  note: C1/C2 and 4click-clean/4click-all are near-duplicate data — 12 arms is`);
console.log(`  roughly 4-5 independent questions, so these q's are conservative in m and`);
console.log(`  anti-conservative in independence.`);
record.controls.fdrSensitivity = [12, 18, 20, 26].map((m) => ({ m, q: bh(ps, m) }));

mkdirSync(OUT, { recursive: true });
writeFileSync(join(OUT, "med_clan_controls.json"), JSON.stringify(record, null, 1) + "\n");
console.log(`\nartifact: experiments/11-mediterranean-clan-rhythm/artifacts/med_clan_controls.json`);
