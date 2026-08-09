#!/usr/bin/env node
/**
 * Experiment 12 — POST-HOC CONTROLS, revision 2.
 *
 * Revision 1 shipped a like-with-like defence that carried zero information:
 * it count-matched surrogates UP to the observed 400 pairs, which for N1
 * retained exactly 1 of 2,000 draws (p floor 0.5), selected on a variable that
 * tracks rho, and reported "p = 1.00" as though measured. Two families
 * retained zero draws. A four-persona adversarial review filed that as a
 * blocker along with eight others. This revision replaces it and adds the
 * tests the registered instrument could not perform.
 *
 *   C1  down-match BOTH sides to a common floor (replaces the biased up-match)
 *   C2  link-broken null — the actual test of registered prediction 2
 *   C3  what N1 does mechanically, since G1 was keyed to it
 *   C4  label-noise ladder: does degrading attribution raise or lower rho?
 *   C5  ceiling tightness on BOTH pair sets, plus a consecutiveness sweep
 *   C6  power: is "fails the gate" distinguishable from "underpowered"?
 *   C7  rho vs pair count across ALL families (rev 1 reported 1 of 8; wrong)
 *   C8  common CI-support restriction
 *
 * All post-hoc. Subsampling uses an RNG stream separate from surrogate
 * generation so a draw cannot perturb the ensemble it is drawn from.
 */

import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import { makeRng } from "../explorer/js/random.js";

const HERE = dirname(fileURLToPath(import.meta.url));
const CSV = join(HERE, "..", "data", "sperm-whale-dialogues.csv");
const ART = join(HERE, "..", "experiments", "12-coda-break-reconciliation", "artifacts");

const SEED = 812;
const SUBSEED = 9812;         // separate stream for subsampling (rev-1 defect)
const ITERATIONS = 2000;
const MIN_CODAS = 6;
const CONSECUTIVE_MAX = 7;
const JITTER_W = [2, 5, 10, 20, 45, 90];

const fmt = (v, d = 4) => (Number.isFinite(v) ? v.toFixed(d) : "   n/a");
const rule = (c = "=") => console.log(c.repeat(88));
const mean = (xs) => xs.reduce((s, v) => s + v, 0) / xs.length;
const sd = (xs) => { const m = mean(xs); return Math.sqrt(mean(xs.map((v) => (v - m) ** 2))); };
const median = (xs) => {
  if (!xs.length) return NaN;
  const s = [...xs].sort((a, b) => a - b), h = s.length >> 1;
  return s.length % 2 ? s[h] : (s[h - 1] + s[h]) / 2;
};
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
const shuffle = (arr, rng) => {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) { const j = (rng() * (i + 1)) | 0; const t = a[i]; a[i] = a[j]; a[j] = t; }
  return a;
};

// ---- corpus (identical loader / G0 to exp 08 and the registered run) -------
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
  const w = new Set(rs.map((r) => r.whale));
  if (w.size !== 2 || rs.length < MIN_CODAS) continue;
  recs.push(rs.sort((a, b) => a.ts - b.ts));
}
const recDep = new Map();
for (const [rec, rs] of byRec) recDep.set(rec, rs[0].deployment);

function pairsOf(seq, cap = CONSECUTIVE_MAX) {
  const out = [];
  for (let i = 0; i < seq.length - 1; i++) {
    const a = seq[i], b = seq[i + 1];
    if (a.w === b.w) continue;
    const cb = b.t - (a.t + a.d);
    if (!(cb <= cap)) continue;
    let next = null;
    for (let j = i + 1; j < seq.length; j++) if (seq[j].w === a.w) { next = seq[j]; break; }
    if (!next) continue;
    out.push({ cb, ci: next.t - a.t, d: a.d, overlap: cb < 0, rec: seq.rec });
  }
  return out;
}
const asSeq = (rs) => { const s = rs.map((r) => ({ t: r.ts, d: r.dur, w: r.whale })); s.rec = rs[0].rec; return s; };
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
  const out = [...A, ...Bs].sort((a, b) => a.ts - b.ts);
  out.rec = rs[0].rec;
  return out;
}
function shuffleLabels(rs, rng, frac = 1) {
  if (frac >= 1) {
    const labs = shuffle(rs.map((r) => r.whale), rng);
    return Object.assign(rs.map((r, i) => ({ ...r, whale: labs[i] })), { rec: rs[0].rec });
  }
  const ws = [...new Set(rs.map((r) => r.whale))];
  return Object.assign(rs.map((r) => (rng() < frac
    ? { ...r, whale: ws[(ws.indexOf(r.whale) + 1) % ws.length] } : { ...r })), { rec: rs[0].rec });
}

const rhoOf = (ps) => spearman(ps.map((p) => p.ci), ps.map((p) => p.cb));
const nonOf = (set) => set.flatMap((s) => pairsOf(asSeq(s))).filter((p) => !p.overlap);

const obsAllPairs = recs.flatMap((rs) => pairsOf(asSeq(rs)));
const obsNon = obsAllPairs.filter((p) => !p.overlap);
const N_OBS = obsNon.length;
const RHO_OBS = rhoOf(obsNon);

const rec2 = { postHoc: true, revision: 2, nObs: N_OBS, rhoObs: RHO_OBS, controls: {} };

rule();
console.log("EXPERIMENT 12 — POST-HOC CONTROLS, revision 2 (after adversarial review)");
rule();
console.log(`observed: ${N_OBS} non-overlapping pairs, rho ${fmt(RHO_OBS)}`);

// ================================================================ C6 power
rule("-");
console.log("C6. POWER — is 'fails the gate' distinguishable from 'underpowered'?");
rule("-");
{
  const z = 0.5 * Math.log((1 + RHO_OBS) / (1 - RHO_OBS)) * Math.sqrt(N_OBS - 3);
  const seZ = 1 / Math.sqrt(N_OBS - 3);
  const zr = 0.5 * Math.log((1 + RHO_OBS) / (1 - RHO_OBS));
  const lo = Math.tanh(zr - 1.96 * seZ), hi = Math.tanh(zr + 1.96 * seZ);
  const mde = Math.tanh((1.645 + 0.8416) * seZ);
  // deployment-clustered bootstrap — 13 deployments is the real unit
  const rngB = makeRng(SUBSEED);
  const deps = [...new Set(recs.map((rs) => rs[0].deployment))];
  const byDep = new Map();
  for (const rs of recs) {
    const d = rs[0].deployment;
    if (!byDep.has(d)) byDep.set(d, []);
    byDep.get(d).push(rs);
  }
  const draws = [];
  for (let b = 0; b < 2000; b++) {
    const pick = [];
    for (let i = 0; i < deps.length; i++) pick.push(...byDep.get(deps[(rngB() * deps.length) | 0]));
    const ps = nonOf(pick);
    if (ps.length > 20) draws.push(rhoOf(ps));
  }
  draws.sort((a, b) => a - b);
  const q = (f) => draws[Math.min(draws.length - 1, Math.floor(f * draws.length))];
  console.log(`  Fisher Z vs zero: ${fmt(z, 2)}   (p ${z > 6 ? "< 1e-9" : "see Z"})`);
  console.log(`  iid 95% CI:                 [${fmt(lo, 3)}, ${fmt(hi, 3)}]`);
  console.log(`  deployment-clustered 95% CI: [${fmt(q(0.025), 3)}, ${fmt(q(0.975), 3)}]   ` +
              `(${deps.length} deployments — the real unit)`);
  console.log(`  MDE at 80% power, one-sided: ${fmt(mde, 3)}   observed ${fmt(RHO_OBS, 3)}`);
  console.log(`  => the correlation is PRESENT and well-powered. Whatever G1 failed to show,`);
  console.log(`     it is not that rho is absent.`);
  rec2.controls.power = { fisherZ: z, ciLo: lo, ciHi: hi, mde,
                          clusteredLo: q(0.025), clusteredHi: q(0.975), deployments: deps.length };
}

// ============================================== C2 link-broken null (prediction 2)
rule("-");
console.log("C2. LINK-BROKEN NULL — the actual test of registered prediction 2");
rule("-");
console.log("    Permute CB against CI within the observed pairs, keeping BOTH marginals and");
console.log("    enforcing the bound CB < CI - d. Zero cross-whale coupling by construction.");
{
  const rngL = makeRng(SUBSEED + 1);
  const draws = [], kept = [];
  for (let it = 0; it < ITERATIONS; it++) {
    const cbs = shuffle(obsNon.map((p) => p.cb), rngL);
    const ps = [];
    for (let i = 0; i < obsNon.length; i++) {
      const o = obsNon[i];
      if (cbs[i] < o.ci - o.d) ps.push({ ci: o.ci, cb: cbs[i] });
    }
    if (ps.length > 20) { draws.push(rhoOf(ps)); kept.push(ps.length); }
  }
  const m = mean(draws), s = sd(draws);
  const p = (draws.filter((v) => v >= RHO_OBS).length + 1) / (draws.length + 1);
  console.log(`  link-broken rho: ${fmt(m, 3)} +/- ${fmt(s, 3)}   (retained ${mean(kept).toFixed(1)} of ${N_OBS} pairs)`);
  console.log(`  observed:        ${fmt(RHO_OBS, 3)}   => ${fmt((RHO_OBS - m) / s, 2)} SD above a ZERO-coupling baseline`);
  console.log(`  one-sided p ${fmt(p)}`);
  console.log(`  READING: ${fmt(100 * m / RHO_OBS, 1)}% of the observed correlation is the algebraic`);
  console.log(`  bound alone. Registered prediction 2 — "a large share of the raw correlation is`);
  console.log(`  the algebraic bound" — is CONFIRMED, by this test, not by S2.`);
  rec2.controls.linkBroken = { nullMean: m, nullSd: s, observed: RHO_OBS, p,
                               shareOfObserved: m / RHO_OBS, keptMean: mean(kept) };
}

// ============================================ C3 what N1 does mechanically
rule("-");
console.log("C3. WHAT N1 DOES — G1 was keyed to it, and exp 08 disqualified it");
rule("-");
{
  const rngM = makeRng(SUBSEED + 2);
  let selfOv = 0, adjSame = 0, hop = [], ciObs = [], ciNull = [];
  for (const rs of recs) {
    const seq = asSeq(rs);
    for (let i = 0; i < seq.length - 1; i++) {
      if (seq[i].w === seq[i + 1].w) continue;
      for (let j = i + 1; j < seq.length; j++) if (seq[j].w === seq[i].w) { ciObs.push(seq[j].t - seq[i].t); break; }
    }
  }
  for (let it = 0; it < 200; it++) {
    for (const rs of recs) {
      const s = shuffleLabels(rs, rngM);
      const seq = asSeq(s);
      for (let i = 0; i < seq.length - 1; i++) {
        if (seq[i].w === seq[i + 1].w) {
          adjSame++;
          if (seq[i + 1].t < seq[i].t + seq[i].d) selfOv++;   // a whale overlapping ITSELF
          continue;
        }
        for (let j = i + 1; j < seq.length; j++) {
          if (seq[j].w === seq[i].w) { ciNull.push(seq[j].t - seq[i].t); hop.push(j - i); break; }
        }
      }
    }
  }
  console.log(`  under N1, a whale overlaps ITSELF in ${selfOv}/${adjSame} = ` +
              `${fmt(100 * selfOv / adjSame, 2)}% of adjacent same-label pairs`);
  console.log(`  (exp 08 calls this anatomically impossible; it designates N2 primary and says`);
  console.log(`   N1 is "included only to show what it inflates". Exp 12's registration names N3.)`);
  console.log(`  median CI: observed ${fmt(median(ciObs), 3)} s -> N1 ${fmt(median(ciNull), 3)} s   ` +
              `mean hop to same whale ${fmt(mean(hop), 3)}`);
  console.log(`  Wider CI support mechanically raises a ceiling-dominated correlation.`);
  rec2.controls.n1Mechanism = { selfOverlapRate: selfOv / adjSame, medianCiObs: median(ciObs),
                                medianCiNull: median(ciNull), meanHop: mean(hop) };
}

// ================================================ C4 label-noise ladder
rule("-");
console.log("C4. LABEL-NOISE LADDER — does worse attribution explain the gate failure?");
rule("-");
{
  const out = [];
  for (const f of [0, 0.05, 0.10, 0.20, 0.30, 0.50]) {
    const rngN = makeRng(SUBSEED + 3);
    const rs2 = [];
    for (let it = 0; it < 50; it++) {
      const sur = recs.map((rs) => shuffleLabels(rs, rngN, f));
      const ps = nonOf(sur);
      if (ps.length > 20) rs2.push(rhoOf(ps));
    }
    out.push({ f, rho: mean(rs2) });
    console.log(`  ${(f * 100).toFixed(0).padStart(3)}% of labels flipped -> rho ${fmt(mean(rs2), 4)}`);
  }
  console.log(`  Degrading attribution RAISES rho, converging on the N1 value. So "the public`);
  console.log(`  corpus has noisier speaker labels" cannot explain the gate failure in the`);
  console.log(`  attenuating direction: the TRUE labels give a WEAKER CI-CB association than`);
  console.log(`  random ones do.`);
  rec2.controls.labelNoise = out;
}

// ============================ C1 down-matching + C7 rho vs n across all families
rule("-");
console.log("C1/C7. DOWN-MATCH BOTH SIDES (replaces rev 1's up-match) + rho vs pair count");
rule("-");
const FAMS = [
  { id: "N1 labels", mode: "labels" },
  { id: "N2 rotate", mode: "rotate" },
  ...JITTER_W.map((W) => ({ id: `N3 jitter ${W}s`, mode: "jitter", W })),
];
const FLOORS = [300, 250, 200];
console.log(`${"null".padEnd(16)} ${"n mean".padStart(7)} ${"r(rho,n)".padStart(9)} ` +
            FLOORS.map((f) => `dm${f}`.padStart(9)).join(" ") + "   " +
            FLOORS.map((f) => `p${f}`.padStart(7)).join(" "));
const dmRows = [];
for (const fam of FAMS) {
  const rng = makeRng(SEED);
  const rngS = makeRng(SUBSEED + 4);
  const rhos = [], ns = [], dm = FLOORS.map(() => []), obsDm = FLOORS.map(() => []);
  for (let it = 0; it < ITERATIONS; it++) {
    const sur = [];
    for (const rs of recs) {
      const s = fam.mode === "labels" ? shuffleLabels(rs, rng) : surrogate(rs, rng, fam.mode, fam.W);
      if (s) sur.push(s);
    }
    const ps = nonOf(sur);
    if (ps.length < 10) continue;
    rhos.push(rhoOf(ps)); ns.push(ps.length);
    FLOORS.forEach((f, k) => {
      if (ps.length >= f) dm[k].push(rhoOf(shuffle(ps, rngS).slice(0, f)));
      if (N_OBS >= f) obsDm[k].push(rhoOf(shuffle(obsNon, rngS).slice(0, f)));
    });
  }
  const ps2 = FLOORS.map((f, k) => {
    if (!dm[k].length || !obsDm[k].length) return NaN;
    const o = mean(obsDm[k]);
    return (dm[k].filter((v) => v >= o).length + 1) / (dm[k].length + 1);
  });
  console.log(`${fam.id.padEnd(16)} ${mean(ns).toFixed(0).padStart(7)} ` +
              `${fmt(pearson(rhos, ns), 3).padStart(9)} ` +
              FLOORS.map((f, k) => fmt(mean(dm[k]), 3).padStart(9)).join(" ") + "   " +
              ps2.map((p) => fmt(p, 3).padStart(7)).join(" "));
  dmRows.push({ id: fam.id, nMean: mean(ns), rhoVsN: pearson(rhos, ns),
                downMatched: FLOORS.map((f, k) => ({ floor: f, rho: mean(dm[k]), p: ps2[k], iters: dm[k].length })) });
}
console.log(`  observed, down-matched:  ` +
            FLOORS.map((f) => {
              const rngO = makeRng(SUBSEED + 5);
              const v = [];
              for (let i = 0; i < 500; i++) v.push(rhoOf(shuffle(obsNon, rngO).slice(0, f)));
              return `${f}: ${fmt(mean(v), 3)}`;
            }).join("   "));
const strongN = dmRows.filter((r) => Math.abs(r.rhoVsN) > 0.05).length;
console.log(`  rho tracks pair count in ${strongN} of ${dmRows.length} families (|r| > 0.05) —`);
console.log(`  revision 1 reported "1 of 8" using a 0.2 threshold, which understated it.`);
rec2.controls.downMatch = dmRows;

// ==================================== C5 ceiling tightness, both sets + cap sweep
rule("-");
console.log("C5. CEILING TIGHTNESS — revision 1 promoted this; it reverses sign");
rule("-");
{
  const tight = (ps) => median(ps.filter((p) => p.ci - p.d > 0).map((p) => p.cb / (p.ci - p.d)));
  const rngT = makeRng(SUBSEED + 6);
  const rowsT = [];
  for (const fam of FAMS) {
    const rng = makeRng(SEED);
    const tAll = [], tNon = [], ovShare = [];
    for (let it = 0; it < 300; it++) {
      const sur = [];
      for (const rs of recs) {
        const s = fam.mode === "labels" ? shuffleLabels(rs, rng) : surrogate(rs, rng, fam.mode, fam.W);
        if (s) sur.push(s);
      }
      const ap = sur.flatMap((s) => pairsOf(asSeq(s)));
      if (ap.length < 20) continue;
      tAll.push(tight(ap)); tNon.push(tight(ap.filter((p) => !p.overlap)));
      ovShare.push(ap.filter((p) => p.overlap).length / ap.length);
    }
    rowsT.push({ id: fam.id, allPairs: mean(tAll), nonOverlap: mean(tNon), overlapShare: mean(ovShare) });
  }
  const obsOvShare = obsAllPairs.filter((p) => p.overlap).length / obsAllPairs.length;
  console.log(`  ${"set".padEnd(22)} ${"observed".padStart(9)} ${"surrogate range".padStart(20)}`);
  console.log(`  ${"ALL pairs".padEnd(22)} ${fmt(tight(obsAllPairs), 3).padStart(9)} ` +
              `${(fmt(Math.min(...rowsT.map((r) => r.allPairs)), 3) + " - " + fmt(Math.max(...rowsT.map((r) => r.allPairs)), 3)).padStart(20)}`);
  console.log(`  ${"non-overlapping only".padEnd(22)} ${fmt(tight(obsNon), 3).padStart(9)} ` +
              `${(fmt(Math.min(...rowsT.map((r) => r.nonOverlap)), 3) + " - " + fmt(Math.max(...rowsT.map((r) => r.nonOverlap)), 3)).padStart(20)}`);
  console.log(`  SIGN REVERSES: below every rung on all pairs, above every rung once the`);
  console.log(`  overlap filter is applied. Driver: observed overlap share ${fmt(100 * obsOvShare, 1)}% vs ` +
              `${fmt(100 * Math.min(...rowsT.map((r) => r.overlapShare)), 1)}-${fmt(100 * Math.max(...rowsT.map((r) => r.overlapShare)), 1)}%`);
  console.log(`  in surrogates — i.e. this is experiment 08's overlap excess (39.0%) seen`);
  console.log(`  through a selection filter, NOT a new phenomenon.`);
  rec2.controls.ceiling = { obsAll: tight(obsAllPairs), obsNon: tight(obsNon),
                            obsOverlapShare: obsOvShare, families: rowsT };

  // cap sweep
  const sweep = [];
  for (const cap of [2, 3, 4, 5, 7, 10, 15, 20, 30]) {
    const ap = recs.flatMap((rs) => pairsOf(asSeq(rs), cap));
    const non = ap.filter((p) => !p.overlap);
    sweep.push({ cap, n: non.length, rho: rhoOf(non), tight: tight(non) });
  }
  console.log(`\n  consecutiveness cap sweep (registered value 7 s):`);
  console.log(`  ${"cap".padStart(4)} ${"n".padStart(5)} ${"rho".padStart(8)} ${"tightness".padStart(10)}`);
  for (const s of sweep) {
    console.log(`  ${String(s.cap).padStart(4)} ${String(s.n).padStart(5)} ${fmt(s.rho, 3).padStart(8)} ${fmt(s.tight, 3).padStart(10)}`);
  }
  console.log(`  rho and tightness are BOTH cap-contingent; "63% of its ceiling" is a statement`);
  console.log(`  about an analysis constant as much as about whales.`);
  rec2.controls.capSweep = sweep;
}

// ======================================= C8 common CI-support restriction
rule("-");
console.log("C8. COMMON CI SUPPORT — restrict BOTH sides to the same CI window");
rule("-");
{
  for (const wmax of [6, 8, 12]) {
    const o = obsNon.filter((p) => p.ci <= wmax);
    const rng = makeRng(SEED);
    const nulls = [];
    for (let it = 0; it < 500; it++) {
      const sur = recs.map((rs) => shuffleLabels(rs, rng));
      const ps = nonOf(sur).filter((p) => p.ci <= wmax);
      if (ps.length > 20) nulls.push(rhoOf(ps));
    }
    const p = (nulls.filter((v) => v >= rhoOf(o)).length + 1) / (nulls.length + 1);
    console.log(`  CI <= ${String(wmax).padStart(2)} s:  observed ${fmt(rhoOf(o), 3)} (n ${o.length})   ` +
                `N1 ${fmt(mean(nulls), 3)}   p ${fmt(p)}` +
                `${mean(nulls) < rhoOf(o) ? "   <- comparison REVERSES" : ""}`);
  }
  console.log(`  N1's advantage comes substantially from the wider CI support random labels`);
  console.log(`  create, not from cross-whale coupling it destroys.`);
}

mkdirSync(ART, { recursive: true });
writeFileSync(join(ART, "coda_break_controls.json"), JSON.stringify(rec2, null, 1) + "\n");
console.log(`\nartifact: experiments/12-coda-break-reconciliation/artifacts/coda_break_controls.json`);
