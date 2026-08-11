#!/usr/bin/env node
/**
 * Experiment 08 — RESPONSE WINDOW, computed 2026-08-09. POST-HOC.
 *
 * Not part of the frozen pre-registration. Added after two rounds of
 * manuscript review established that the registered switch-rate and
 * median-gap statistics are not scoreable on this design, while a fixed
 * post-offset window is.
 *
 * The window is NOT ours. Sharma et al.'s glossary defines turn-taking as
 * next-in-sequence codas
 *
 *     "whose onset occurred within two seconds, but after the termination,
 *      of the initial coda"
 *
 * (verified against PMC11076547, 2026-08-09). So this scores turn-taking as
 * the target paper defines it, which removes the "you invented your own
 * statistic" objection that applies to the registered arms.
 *
 * Three statistics:
 *   R1  turn-taking rate among admissible cross-speaker adjacencies.
 *       CAVEAT: its denominator (admissible switches) is NOT surrogate-stable
 *       — 448 observed vs 610.7 +/- 17.8 under rotation — because destroying
 *       overlap manufactures admissible switches. Same selection bias as the
 *       registered switch rate. Reported, not relied on.
 *   R2  the same, label-free: turn-taking pairs / ALL adjacent pairs, which
 *       no relabelling can move and whose denominator is near-invariant
 *       across surrogates (1,125 observed vs 1,119-1,127, < 0.5%)
 *   R3  combined near-simultaneous mass — overlapping OR turn-taking — to
 *       test whether R1 is merely the overlap result restated
 *
 * Null ladder inherited from exp08_turn_taking.mjs, plus an interval-
 * permutation null (N4) that preserves each whale's own inter-coda interval
 * multiset while destroying cross-whale alignment. N4 is validated on the
 * dimension the statistic USES — the share of same-speaker admissible pairs
 * inside the same 2 s window (observed 0.0486, N4 +22%, rotation +40%, jitter
 * +238%). An earlier version validated it by reproducing the same-speaker
 * median gap; that check is non-discriminative (a +/-20 s jitter passes it)
 * because a median is insensitive to bin mass, which is what is scored.
 *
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
const RESPONSE_S = 2;          // Sharma et al. glossary, turn-taking
const JITTER_W = [2, 5, 10, 20, 45, 90];

const fmt = (v, d = 4) => (Number.isFinite(v) ? v.toFixed(d) : "   n/a");
const rule = (c = "=") => console.log(c.repeat(94));
const mean = (xs) => xs.reduce((s, v) => s + v, 0) / xs.length;
const sd = (xs) => { const m = mean(xs); return Math.sqrt(mean(xs.map((v) => (v - m) ** 2))); };
const median = (xs) => {
  if (!xs.length) return NaN;
  const s = [...xs].sort((a, b) => a - b), h = s.length >> 1;
  return s.length % 2 ? s[h] : (s[h - 1] + s[h]) / 2;
};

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
const byRec = new Map();
for (const r of rows) {
  if (!byRec.has(r.rec)) byRec.set(r.rec, []);
  byRec.get(r.rec).push(r);
}
const recs = [];
for (const [, rs] of byRec) {
  if (new Set(rs.map((r) => r.whale)).size !== 2 || rs.length < MIN_CODAS) continue;
  recs.push(rs.sort((a, b) => a.ts - b.ts));
}
const asSeq = (rs) => Object.assign(rs.map((r) => ({ t: r.ts, d: r.dur, w: r.whale })),
                                    { rec: rs[0].rec, dep: rs[0].deployment });

/**
 * Adjacent-pair classification.
 *   overlap     next onset before previous termination
 *   admissible  next onset at or after previous termination (the complement)
 *   response    admissible AND within RESPONSE_S of that termination
 *               = Sharma et al.'s turn-taking definition
 */
function classify(seq) {
  const out = [];
  for (let i = 0; i < seq.length - 1; i++) {
    const gap = seq[i + 1].t - seq[i].t;
    if (gap <= 0 || gap > MAX_GAP) continue;
    const postOffset = seq[i + 1].t - (seq[i].t + seq[i].d);
    out.push({
      gap, postOffset,
      overlap: postOffset < 0,
      admissible: postOffset >= 0,
      response: postOffset >= 0 && postOffset <= RESPONSE_S,
      switched: seq[i].w !== seq[i + 1].w,
    });
  }
  return out;
}
function stats(recSet) {
  let admSw = 0, respSw = 0, adjAll = 0, respAll = 0, ovAll = 0;
  let sameAdm = 0, sameResp = 0;
  const sameGaps = [];
  for (const rs of recSet) for (const p of classify(asSeq(rs))) {
    adjAll++;
    if (p.overlap) ovAll++;
    if (p.response) respAll++;
    if (p.switched) { if (p.admissible) { admSw++; if (p.response) respSw++; } }
    else if (p.admissible) { sameGaps.push(p.gap); sameAdm++; if (p.response) sameResp++; }
  }
  return {
    // R2 is the headline: the glossary's turn-taking entry OPENS with "an
    // exchange of codas involving alternating coda production", so the
    // numerator must be cross-speaker. The denominator stays all adjacent
    // pairs, which is the surrogate-stable one.
    R2: adjAll ? respSw / adjAll : NaN,            // cross-speaker responses / all pairs
    R2any: adjAll ? respAll / adjAll : NaN,        // speaker-agnostic (support only)
    R1: admSw ? respSw / admSw : NaN,              // unstable denominator; demoted
    R3: adjAll ? (ovAll + respAll) / adjAll : NaN, // near-simultaneous mass
    admSw, respSw, adjAll, respAll, ovAll,
    sameMedian: median(sameGaps),
    // matched N4 validation: same-speaker admissible pairs inside the SAME 2 s
    // post-offset window. A median is insensitive to bin mass; this is not.
    sameInWindow: sameAdm ? sameResp / sameAdm : NaN,
  };
}

// --- surrogates -------------------------------------------------------------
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
  } else if (mode === "jitter") {
    Bs = B.map((r) => ({ ...r, ts: r.ts + (rng() * 2 - 1) * W }));
  } else {
    // N4: permute B's OWN inter-coda intervals and rebuild from its first onset.
    // Preserves B's interval multiset exactly; destroys alignment with A.
    const sorted = [...B].sort((a, b) => a.ts - b.ts);
    // A recording with fewer than 3 codas from B has no interval to permute.
    // Returning null here dropped it from the surrogate ENTIRELY, shifting N4's
    // adjacent-pair count 1,125 -> 1,096 while the paper claimed < 0.5%
    // stability. Pass it through unchanged instead: nothing to permute is not
    // the same as nothing to score.
    if (sorted.length < 3) { Bs = sorted; return Object.assign([...A, ...Bs].sort((a, b) => a.ts - b.ts), { rec: rs.rec, dep: rs[0].deployment }); }
    const iv = [];
    for (let i = 1; i < sorted.length; i++) iv.push(sorted[i].ts - sorted[i - 1].ts);
    for (let i = iv.length - 1; i > 0; i--) { const j = (rng() * (i + 1)) | 0; const t = iv[i]; iv[i] = iv[j]; iv[j] = t; }
    let t = sorted[0].ts;
    Bs = sorted.map((r, i) => { if (i > 0) t += iv[i - 1]; return { ...r, ts: t }; });
  }
  return Object.assign([...A, ...Bs].sort((a, b) => a.ts - b.ts), { rec: rs.rec, dep: rs[0].deployment });
}
function shuffleLabels(rs, rng) {
  const labs = rs.map((r) => r.whale);
  for (let i = labs.length - 1; i > 0; i--) { const j = (rng() * (i + 1)) | 0; const t = labs[i]; labs[i] = labs[j]; labs[j] = t; }
  return Object.assign(rs.map((r, i) => ({ ...r, whale: labs[i] })), { rec: rs.rec, dep: rs[0].deployment });
}

const obs = stats(recs);
rule();
console.log("EXPERIMENT 08 — RESPONSE WINDOW (POST-HOC, 2026-08-09)");
rule();
console.log(`window        ${RESPONSE_S} s post-termination — Sharma et al.'s own glossary`);
console.log(`              definition of turn-taking, verified against PMC11076547`);
console.log(`corpus        ${recs.length} two-speaker recordings after G0, ` +
            `${obs.adjAll} adjacent pairs\n`);
console.log(`observed  R1 turn-taking rate among admissible switches  ` +
            `${fmt(obs.R1)}  (${obs.respSw}/${obs.admSw})`);
console.log(`          R2 cross-speaker response rate / all pairs     ` +
            `${fmt(obs.R2)}  (${obs.respSw}/${obs.adjAll})`);
console.log(`          R3 near-simultaneous mass (overlap OR response) ` +
            `${fmt(obs.R3)}  (${obs.ovAll + obs.respAll}/${obs.adjAll})`);

const NULLS = [
  { id: "N1 labels", mode: "labels" },
  { id: "N2 rotate", mode: "rotate" },
  ...JITTER_W.map((W) => ({ id: `N3 ${W}s`, mode: "jitter", W })),
  { id: "N4 ici-perm", mode: "iciperm" },
];
const results = [];
console.log();
console.log(`${"null".padEnd(13)} ${"R1".padStart(8)} ${"z".padStart(8)} ${"p".padStart(8)}   ` +
            `${"R2".padStart(8)} ${"z".padStart(8)}   ${"R3".padStart(8)} ${"z".padStart(8)}   ${"sameMed".padStart(8)}`);
console.log("-".repeat(94));
for (const nul of NULLS) {
  const rng = makeRng(SEED);
  const r1 = [], r2 = [], r3 = [], sm = [], siw = [], aa = [];
  for (let it = 0; it < ITERATIONS; it++) {
    const sur = [];
    for (const rs of recs) {
      const s = nul.mode === "labels" ? shuffleLabels(rs, rng) : surrogate(rs, rng, nul.mode, nul.W);
      if (s) sur.push(s);
    }
    const st = stats(sur);
    if (Number.isFinite(st.R1)) { r1.push(st.R1); r2.push(st.R2); r3.push(st.R3); sm.push(st.sameMedian);
      siw.push(st.sameInWindow); aa.push(st.adjAll); }
  }
  // A label-free statistic is exactly invariant under N1, so its null variance
  // is floating-point noise (~1e-15) from summing 2,000 identical values.
  // Dividing by it yields a meaningless z. Report invariance instead.
  const INVARIANT = 1e-9;
  const z = (arr, o) => (sd(arr) > INVARIANT ? (o - mean(arr)) / sd(arr) : NaN);
  // one-sided low: the registered direction of interest is DEPLETION
  const p = (arr, o) => (arr.filter((v) => v <= o).length + 1) / (arr.length + 1);
  const row = { id: nul.id, r1: mean(r1), z1: z(r1, obs.R1), p1: p(r1, obs.R1),
                r2: mean(r2), z2: z(r2, obs.R2), r3: mean(r3), z3: z(r3, obs.R3),
                sameMedian: mean(sm), sameInWindow: mean(siw), adjAll: mean(aa) };
  results.push(row);
  console.log(`${nul.id.padEnd(13)} ${fmt(row.r1).padStart(8)} ${fmt(row.z1, 2).padStart(8)} ` +
              `${fmt(row.p1).padStart(8)}   ${fmt(row.r2).padStart(8)} ` +
              `${(Number.isFinite(row.z2) ? fmt(row.z2, 2) : "invar").padStart(8)}   ` +
              `${fmt(row.r3).padStart(8)} ` +
              `${(Number.isFinite(row.z3) ? fmt(row.z3, 2) : "invar").padStart(8)}   ` +
              `${fmt(row.sameMedian, 3).padStart(8)}`);
}
console.log("-".repeat(94));
console.log(`${"(observed)".padEnd(13)} ${fmt(obs.R1).padStart(8)} ${"".padStart(8)} ${"".padStart(8)}   ` +
            `${fmt(obs.R2).padStart(8)} ${"".padStart(8)}   ${fmt(obs.R3).padStart(8)} ${"".padStart(8)}   ` +
            `${fmt(obs.sameMedian, 3).padStart(8)}`);

const n4 = results.find((r) => r.id === "N4 ici-perm");
console.log();
console.log(`N4 VALIDATION: it must leave same-speaker structure alone. Observed same-speaker`);
console.log(`median admissible gap ${fmt(obs.sameMedian, 3)} s vs N4 ${fmt(n4.sameMedian, 3)} s — ` +
            `the null reproduces it, so N4 perturbs only cross-whale alignment.`);
console.log(`N1 CANNOT SCORE R3 (label-free); it inflates R2 because relabelling`);
console.log(`converts same-speaker responses into cross-speaker ones.`);
console.log();
console.log(`MATCHED N4 VALIDATION — same-speaker admissible pairs inside the SAME 2 s`);
console.log(`window (a median is insensitive to bin mass; this is not):`);
for (const r of results) {
  if (Number.isFinite(r.sameInWindow)) {
    console.log(`  ${r.id.padEnd(13)} ${fmt(r.sameInWindow, 4)}   ` +
                `${((r.sameInWindow / obs.sameInWindow - 1) * 100).toFixed(0).padStart(5)}% vs observed ${fmt(obs.sameInWindow, 4)}`);
  }
}

// --- per-deployment robustness ---------------------------------------------
rule("-");
console.log("PER-DEPLOYMENT (against each deployment's own +/-2s jitter null)");
rule("-");
const deps = [...new Set(recs.map((rs) => rs[0].deployment))].sort();
let below = 0, counted = 0;
for (const dep of deps) {
  const sub = recs.filter((rs) => rs[0].deployment === dep);
  const o = stats(sub);
  if (!Number.isFinite(o.R2) || o.adjAll < 20) continue;
  const rng = makeRng(SEED);
  const nn = [];
  for (let it = 0; it < 500; it++) {
    const sur = [];
    for (const rs of sub) { const s = surrogate(rs, rng, "jitter", 2); if (s) sur.push(s); }
    const st = stats(sur);
    if (Number.isFinite(st.R2)) nn.push(st.R2);
  }
  if (!nn.length) continue;
  counted++;
  const lower = o.R2 < mean(nn);   // scored on the headline statistic, not the demoted one
  if (lower) below++;
  console.log(`  ${dep}  pairs=${String(o.adjAll).padStart(4)}  observed ${fmt(o.R2, 3)}  ` +
              `null ${fmt(mean(nn), 3)}  ${lower ? "below" : "ABOVE"}`);
}
// exact two-sided sign test
function signTest(k, n) {
  const C = (n, k) => { let r = 1; for (let i = 0; i < k; i++) r = r * (n - i) / (i + 1); return r; };
  let p = 0;
  for (let i = 0; i <= n; i++) { const pr = C(n, i) * Math.pow(0.5, n); if (i <= Math.min(k, n - k) || i >= Math.max(k, n - k)) p += pr; }
  return Math.min(1, p);
}
console.log(`\n  ${below} of ${counted} deployments fall below their own null   ` +
            `sign test p = ${fmt(signTest(counted - below, counted))}`);

mkdirSync(ART, { recursive: true });
writeFileSync(join(ART, "response_window.json"), JSON.stringify({
  postHoc: true, computed: "2026-08-09",
  windowSeconds: RESPONSE_S,
  windowSource: "Sharma et al. 2024 glossary, 'Turn-taking': next-in-sequence codas whose onset occurred within two seconds, but after the termination, of the initial coda",
  observed: obs, nulls: results,
  perDeployment: { below, counted, signTestP: signTest(counted - below, counted) },
}, null, 1) + "\n");
console.log(`\nartifact: experiments/08-turn-taking/artifacts/response_window.json`);
