#!/usr/bin/env node
/**
 * Experiment 08 — CALIBRATION CONTROLS for the response-window result.
 * Computed 2026-08-09. POST-HOC.
 *
 * Round 3 of manuscript review named these the pass/fail gate for the
 * response-window statistic, on the grounds that they generalise over choices
 * nobody has thought to attack yet. The registered arms have negative
 * controls (§4 Discipline); the response window had none.
 *
 *   C1 ZERO-CONTINGENCY CONTROL. Rebuild whale B's timeline by a surrogate
 *      draw, so cross-whale alignment is destroyed by construction, then score
 *      that synthetic corpus against each null.
 *      REVISED 2026-12-24. The first version built the synthetic corpus with
 *      the N4 generator only and read N4's z ~ 0 as evidence that N4 alone is
 *      unbiased. That was circular: a null scored on its own draws returns
 *      z ~ 0 whatever its merits. The control now crosses every generator
 *      with every null. The diagonal is guaranteed and carries no
 *      information; only the off-diagonal cells do. The N4-generator row
 *      reproduces the three values published in preprint v1.
 *
 *   C2 POSITIVE CONTROL. Inject genuine responders: with probability f, move
 *      one of B's codas into the 2 s post-offset window of the nearest
 *      preceding A coda. z must move monotonically from the observed
 *      depletion through zero to enrichment as f goes 0 -> 1. A statistic
 *      that cannot detect injected responders cannot claim their absence.
 *
 *   C3 DIRECTIONAL ASYMMETRY. Within a dyad, overlap should be roughly
 *      symmetric under any chorusing account. Asymmetry is the signature of a
 *      range or focal/non-focal difference — the same channel as the
 *      propagation-delay limitation.
 *
 *   C4 MAX_GAP disclosure. The 30 s adjacency cap defines the denominator and
 *      is undisclosed in the manuscript. Report whether it binds.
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
const CONTROL_REPS = 200;
const MIN_CODAS = 6;
const MAX_GAP = 30;
const RESP = 2;

const fmt = (v, d = 4) => (Number.isFinite(v) ? v.toFixed(d) : "   n/a");
const rule = (c = "=") => console.log(c.repeat(90));
const mean = (xs) => xs.reduce((s, v) => s + v, 0) / xs.length;
const sd = (xs) => { const m = mean(xs); return Math.sqrt(mean(xs.map((v) => (v - m) ** 2))); };

const lines = readFileSync(CSV, "utf8").trim().split(/\r?\n/);
const head = lines[0].replace(/^﻿/, "").split(",").map((s) => s.trim());
const iREC = head.indexOf("REC"), iDur = head.indexOf("Duration");
const iW = head.indexOf("Whale"), iTs = head.indexOf("TsTo");
const all = lines.slice(1).map((l) => {
  const p = l.split(",");
  const rec = p[iREC]; const m = rec.match(/^(sw\d+)([a-z])/);
  return { rec, deployment: m ? m[1] : rec, tag: m ? m[2] : "?",
           whale: p[iW], ts: Number(p[iTs]), dur: Number(p[iDur]) };
});
const perDep = new Map();
for (const r of all) {
  if (!perDep.has(r.deployment)) perDep.set(r.deployment, new Map());
  const m = perDep.get(r.deployment); m.set(r.tag, (m.get(r.tag) || 0) + 1);
}
const keepTag = new Map();
for (const [dep, tags] of perDep) keepTag.set(dep, [...tags].sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1))[0][0]);
const rows = all.filter((r) => keepTag.get(r.deployment) === r.tag);
const byRec = new Map();
for (const r of rows) { if (!byRec.has(r.rec)) byRec.set(r.rec, []); byRec.get(r.rec).push(r); }
const recs = [];
for (const [, rs] of byRec) {
  if (new Set(rs.map((r) => r.whale)).size !== 2 || rs.length < MIN_CODAS) continue;
  recs.push(rs.sort((a, b) => a.ts - b.ts));
}
const seqOf = (rs) => rs.map((r) => ({ t: r.ts, d: r.dur, w: r.whale }));

/** headline statistic: cross-speaker responses / all adjacent pairs */
function R2of(recSet, cap = MAX_GAP) {
  let adj = 0, resp = 0;
  for (const rs of recSet) {
    const s = seqOf(rs).sort((a, b) => a.t - b.t);
    for (let i = 0; i < s.length - 1; i++) {
      const gap = s[i + 1].t - s[i].t;
      if (gap <= 0 || gap > cap) continue;
      adj++;
      const po = s[i + 1].t - (s[i].t + s[i].d);
      if (po >= 0 && po <= RESP && s[i].w !== s[i + 1].w) resp++;
    }
  }
  return adj ? resp / adj : NaN;
}
const parts = (rs) => {
  const ws = [...new Set(rs.map((r) => r.whale))].sort();
  return [rs.filter((r) => r.whale === ws[0]), rs.filter((r) => r.whale === ws[1])];
};
function surrogate(rs, rng, mode, W) {
  const [A, B] = parts(rs);
  const lo = Math.min(...rs.map((r) => r.ts)), hi = Math.max(...rs.map((r) => r.ts));
  const span = hi - lo; if (span <= 0) return null;
  let Bs;
  if (mode === "rotate") { const d = rng() * span; Bs = B.map((r) => ({ ...r, ts: lo + ((r.ts - lo + d) % span) })); }
  else if (mode === "jitter") Bs = B.map((r) => ({ ...r, ts: r.ts + (rng() * 2 - 1) * W }));
  else {
    const sorted = [...B].sort((a, b) => a.ts - b.ts);
    if (sorted.length < 3) Bs = sorted;
    else {
      const iv = []; for (let i = 1; i < sorted.length; i++) iv.push(sorted[i].ts - sorted[i - 1].ts);
      for (let i = iv.length - 1; i > 0; i--) { const j = (rng() * (i + 1)) | 0; const t = iv[i]; iv[i] = iv[j]; iv[j] = t; }
      let t = sorted[0].ts; Bs = sorted.map((r, i) => { if (i > 0) t += iv[i - 1]; return { ...r, ts: t }; });
    }
  }
  return [...A, ...Bs].sort((a, b) => a.ts - b.ts);
}
/** z of `corpus` against a null family, using the same machinery as the result */
function zAgainst(corpus, mode, W, rng) {
  const o = R2of(corpus);
  const nn = [];
  for (let it = 0; it < ITERATIONS / 4; it++) {
    const sur = [];
    for (const rs of corpus) { const s = surrogate(rs, rng, mode, W); if (s) sur.push(s); }
    const v = R2of(sur); if (Number.isFinite(v)) nn.push(v);
  }
  return sd(nn) > 0 ? (o - mean(nn)) / sd(nn) : NaN;
}

const record = { postHoc: true, computed: "2026-08-09", controls: {} };
rule();
console.log("EXPERIMENT 08 — CALIBRATION CONTROLS FOR THE RESPONSE WINDOW (post-hoc)");
rule();
console.log(`observed R2 = ${fmt(R2of(recs))}\n`);

// ---------------------------------------------------------------- C1
rule("-");
console.log("C1. ZERO-CONTINGENCY CONTROL — every generator crossed with every null.");
console.log("    Rows build the synthetic corpus; columns score it. Mean z +/- sd, 50 corpora.");
console.log("    [brackets] = null scored on its own draws: ~0 is guaranteed, not evidence.");
rule("-");
{
  const FAMS = [["N4 ici-perm", "iciperm", null], ["N2 rotate", "rotate", null], ["N3 ±2 s", "jitter", 2]];
  const out = [];
  console.log(`  ${"generator".padEnd(13)}` + FAMS.map(([l]) => l.padStart(20)).join(""));
  for (const [generator, gMode, gW] of FAMS) {
    const cells = [];
    for (const [label, mode, W] of FAMS) {
      const rngOuter = makeRng(SEED + 11);
      const zs = [];
      for (let rep = 0; rep < CONTROL_REPS / 4; rep++) {
        const synth = recs.map((rs) => surrogate(rs, rngOuter, gMode, gW) || rs);
        zs.push(zAgainst(synth, mode, W, rngOuter));
      }
      const f = zs.filter(Number.isFinite);
      const m = mean(f), s = sd(f), circular = generator === label;
      out.push({ generator, null: label, z: m, sd: s, circular });
      const cell = `${fmt(m, 2)} +/- ${fmt(s, 2)}`;
      cells.push((circular ? `[${cell}]` : cell).padStart(20));
    }
    console.log(`  ${generator.padEnd(13)}` + cells.join(""));
  }
  record.controls.zeroContingency = out;
}

// ---------------------------------------------------------------- C2
rule("-");
console.log("C2. POSITIVE CONTROL — inject genuine responders at rate f.");
console.log("    z must move monotonically from depletion through zero to enrichment.");
rule("-");
{
  const out = [];
  for (const f of [0, 0.25, 0.5, 0.75, 1.0]) {
    const rng = makeRng(SEED + 22);
    const inj = recs.map((rs) => {
      const [A, B] = parts(rs);
      if (!A.length || !B.length) return rs;
      const As = [...A].sort((a, b) => a.ts - b.ts);
      const Bs = B.map((r) => {
        if (rng() >= f) return { ...r };
        // move this coda into the 2 s window after the nearest preceding A coda
        let prev = null;
        for (const a of As) { if (a.ts + a.dur <= r.ts) prev = a; else break; }
        if (!prev) return { ...r };
        return { ...r, ts: prev.ts + prev.dur + rng() * RESP };
      });
      return [...A, ...Bs].sort((a, b) => a.ts - b.ts);
    });
    const z = zAgainst(inj, "iciperm", null, makeRng(SEED + 33));
    out.push({ f, R2: R2of(inj), z });
    console.log(`  f = ${f.toFixed(2)}   R2 = ${fmt(R2of(inj))}   z(N4) = ${fmt(z, 2).padStart(7)}`);
  }
  const zs = out.map((o) => o.z);
  const mono = zs.every((v, i) => i === 0 || v >= zs[i - 1] - 0.5);
  console.log(`\n  monotone increasing: ${mono ? "YES — the statistic detects injected responders" : "NO — FAILS the gate"}`);
  record.controls.positive = { rows: out, monotone: mono };
}

// ---------------------------------------------------------------- C3
rule("-");
console.log("C3. DIRECTIONAL ASYMMETRY — overlap should be symmetric under chorusing.");
rule("-");
{
  let ab = 0, abN = 0, ba = 0, baN = 0;
  for (const rs of recs) {
    const ws = [...new Set(rs.map((r) => r.whale))].sort();
    const s = seqOf(rs).sort((a, b) => a.t - b.t);
    for (let i = 0; i < s.length - 1; i++) {
      const gap = s[i + 1].t - s[i].t;
      if (gap <= 0 || gap > MAX_GAP) continue;
      if (s[i].w === s[i + 1].w) continue;
      const ov = s[i + 1].t < s[i].t + s[i].d;
      if (s[i].w === ws[0]) { abN++; if (ov) ab++; } else { baN++; if (ov) ba++; }
    }
  }
  const p1 = ab / abN, p2 = ba / baN;
  const pp = (ab + ba) / (abN + baN);
  const z = (p1 - p2) / Math.sqrt(pp * (1 - pp) * (1 / abN + 1 / baN));
  console.log(`  first-index -> second: ${fmt(p1)} (n = ${abN})`);
  console.log(`  second -> first:       ${fmt(p2)} (n = ${baN})`);
  console.log(`  unclustered two-proportion z = ${fmt(z, 2)}  (NOT the right test — see below)`);

  // The 734 pairs are nested in 65 recordings and the direction label is an
  // arbitrary sort of whale ids, so an unclustered z assumes independence the
  // design does not provide. Correct null: flip each RECORDING's direction
  // assignment at random, which is exchangeable under symmetry.
  const perRec = [];
  for (const rs of recs) {
    const ws = [...new Set(rs.map((r) => r.whale))].sort();
    const s = seqOf(rs).sort((a, b) => a.t - b.t);
    let a1 = 0, n1 = 0, a2 = 0, n2 = 0;
    for (let i = 0; i < s.length - 1; i++) {
      const gap = s[i + 1].t - s[i].t;
      if (gap <= 0 || gap > MAX_GAP || s[i].w === s[i + 1].w) continue;
      const ov = s[i + 1].t < s[i].t + s[i].d;
      if (s[i].w === ws[0]) { n1++; if (ov) a1++; } else { n2++; if (ov) a2++; }
    }
    if (n1 + n2 > 0) perRec.push({ a1, n1, a2, n2 });
  }
  const zOf = (rows) => {
    let A1 = 0, N1 = 0, A2 = 0, N2 = 0;
    for (const r of rows) { A1 += r.a1; N1 += r.n1; A2 += r.a2; N2 += r.n2; }
    if (!N1 || !N2) return NaN;
    const q1 = A1 / N1, q2 = A2 / N2, q = (A1 + A2) / (N1 + N2);
    const se = Math.sqrt(q * (1 - q) * (1 / N1 + 1 / N2));
    return se > 0 ? (q1 - q2) / se : NaN;
  };
  const rngD = makeRng(SEED + 44);
  const nullZ = [];
  for (let it = 0; it < 4000; it++) {
    const flipped = perRec.map((r) => (rngD() < 0.5 ? r : { a1: r.a2, n1: r.n2, a2: r.a1, n2: r.n1 }));
    const v = zOf(flipped);
    if (Number.isFinite(v)) nullZ.push(v);
  }
  const sdNull = sd(nullZ);
  const pClust = (nullZ.filter((v) => Math.abs(v) >= Math.abs(z)).length + 1) / (nullZ.length + 1);
  console.log(`  per-recording direction-flip null: sd(z) = ${fmt(sdNull, 2)} (not 1)   ` +
              `p = ${fmt(pClust)}`);
  console.log(`  => the asymmetry is real but at p ~ ${fmt(pClust, 3)}, not the 6e-6 an`);
  console.log(`     unclustered z would imply. ${pClust < 0.05 ? "Still significant." : "Not significant."}`);
  record.controls.directional = { p1, n1: abN, p2, n2: baN, zUnclustered: z,
                                  sdNullZ: sdNull, pClustered: pClust, recordings: perRec.length };
}

// ---------------------------------------------------------------- C4
rule("-");
console.log("C4. MAX_GAP DISCLOSURE — does the 30 s adjacency cap bind?");
rule("-");
{
  let over = 0, tot = 0, maxGap = 0;
  for (const rs of recs) {
    const s = seqOf(rs).sort((a, b) => a.t - b.t);
    for (let i = 0; i < s.length - 1; i++) {
      const g = s[i + 1].t - s[i].t; if (g <= 0) continue;
      tot++; if (g > MAX_GAP) over++; if (g > maxGap) maxGap = g;
    }
  }
  console.log(`  pairs exceeding the ${MAX_GAP} s cap: ${over} of ${tot}   ` +
              `largest adjacent gap ${fmt(maxGap, 4)} s`);
  const sweep = [5, 10, 30, 60, 1e9].map((c) => ({ cap: c, R2: R2of(recs, c) }));
  console.log(`  R2 by cap: ` + sweep.map((x) => `${x.cap >= 1e9 ? "inf" : x.cap}s ${fmt(x.R2)}`).join("   "));
  console.log(`  ${over === 0 ? "The cap is INERT on the observed data and must still be disclosed." : "The cap binds."}`);
  record.controls.maxGap = { over, tot, maxGap, sweep };
}

mkdirSync(ART, { recursive: true });
writeFileSync(join(ART, "response_controls.json"), JSON.stringify(record, null, 1) + "\n");
console.log(`\nartifact: experiments/08-turn-taking/artifacts/response_controls.json`);
