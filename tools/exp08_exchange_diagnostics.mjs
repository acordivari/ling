#!/usr/bin/env node
/**
 * Experiment 08 — EXCHANGE DIAGNOSTICS. Written 2026-12-24. POST-HOC.
 *
 * Preprint v1 quotes several numbers that no released tool computed, and its
 * two exchange results (overlap excess, response-window depletion) were never
 * shown on one axis. This tool supplies both.
 *
 *   D1 PROPAGATION DELAY. Add a constant tau to every whale-B timestamp and
 *      re-score both statistics against nulls rebuilt on the shifted corpus.
 *      The deposit does not say which whale carried the tag, so B is the
 *      second speaker index, as in the surrogates.
 *   D2 ONSET-LAG PROFILE. Where in onset-to-onset lag do adjacent
 *      cross-speaker codas sit relative to chance? Includes the statistic of
 *      Schulz et al. 2008 (next coda within 2 s of the previous one), which
 *      is ONSET-based, unlike the post-TERMINATION response window.
 *   D3 LEAVE DEPLOYMENTS OUT. sw061 and sw085 hold about half of all pairs.
 *   D4 HOW MUCH N4 MOVES. N4 anchors whale B's first coda and preserves its
 *      total span, so some codas never move. It is a conservative null.
 *   D5 GAP STATISTICS quoted in preprint v1 without a tool: switch share by
 *      gap octile, median switch gap under N4, admissible-count spread.
 *
 * Loader, G0 gate and surrogates match exp08_response_controls.mjs.
 * Deterministic given SEED. DRAWS=<n> overrides the draw count.
 */

import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import { makeRng } from "../explorer/js/random.js";

const HERE = dirname(fileURLToPath(import.meta.url));
const CSV = join(HERE, "..", "data", "sperm-whale-dialogues.csv");
const ART = join(HERE, "..", "experiments", "08-turn-taking", "artifacts");

const SEED = 808;
const DRAWS = Number(process.env.DRAWS || 2000);
const MIN_CODAS = 6;
const MAX_GAP = 30;
const RESP = 2;
const TAUS = [-1, -0.5, -0.25, 0, 0.25, 0.5, 1];
const EDGES = [0, 0.25, 0.5, 1, 1.5, 2, 3, 4, 6, 30];

const fmt = (v, d = 4) => (Number.isFinite(v) ? v.toFixed(d) : "n/a");
const rule = (c = "-") => console.log(c.repeat(96));
const mean = (xs) => xs.reduce((s, v) => s + v, 0) / xs.length;
const sd = (xs) => { const m = mean(xs); return Math.sqrt(mean(xs.map((v) => (v - m) ** 2))); };
const median = (xs) => { const s = [...xs].sort((a, b) => a - b), h = s.length >> 1; return s.length % 2 ? s[h] : (s[h - 1] + s[h]) / 2; };
const score = (obs, xs) => ({ obs, nullMean: mean(xs), z: sd(xs) > 1e-9 ? (obs - mean(xs)) / sd(xs) : NaN });

// --- corpus (G0: one tag per deployment) -------------------------------------
const lines = readFileSync(CSV, "utf8").trim().split(/\r?\n/);
const head = lines[0].replace(/^\uFEFF/, "").split(",").map((s) => s.trim());
const [iREC, iDur, iW, iTs] = ["REC", "Duration", "Whale", "TsTo"].map((h) => head.indexOf(h));
const all = lines.slice(1).map((l) => {
  const p = l.split(","), rec = p[iREC], m = rec.match(/^(sw\d+)([a-z])/);
  return { rec, deployment: m ? m[1] : rec, tag: m ? m[2] : "?", whale: p[iW], ts: Number(p[iTs]), dur: Number(p[iDur]) };
});
const perDep = new Map();
for (const r of all) {
  if (!perDep.has(r.deployment)) perDep.set(r.deployment, new Map());
  const m = perDep.get(r.deployment); m.set(r.tag, (m.get(r.tag) || 0) + 1);
}
const keepTag = new Map([...perDep].map(([dep, tags]) =>
  [dep, [...tags].sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1))[0][0]]));
const byRec = new Map();
for (const r of all) {
  if (keepTag.get(r.deployment) !== r.tag) continue;
  if (!byRec.has(r.rec)) byRec.set(r.rec, []);
  byRec.get(r.rec).push(r);
}
const byTime = (a, b) => a.ts - b.ts;
/** a recording is { dep, A, B }: the two whales' codas, each in time order */
const recs = [];
for (const rs of byRec.values()) {
  const ws = [...new Set(rs.map((r) => r.whale))].sort();
  if (ws.length !== 2 || rs.length < MIN_CODAS) continue;
  rs.sort(byTime);
  recs.push({ dep: rs[0].deployment, A: rs.filter((r) => r.whale === ws[0]), B: rs.filter((r) => r.whale === ws[1]) });
}
const merged = ({ A, B }) => [...A, ...B].sort(byTime);

// --- surrogates: only whale B moves ------------------------------------------
function surrogate(rec, rng, mode, W) {
  const { A, B } = rec;
  let next;
  if (mode === "rotate") {
    const ts = [...A, ...B].map((r) => r.ts);
    const lo = Math.min(...ts), span = Math.max(...ts) - lo, d = rng() * span;
    next = B.map((r) => ({ ...r, ts: lo + ((r.ts - lo + d) % span) }));
  } else if (mode === "jitter") {
    next = B.map((r) => ({ ...r, ts: r.ts + (rng() * 2 - 1) * W }));
  } else if (B.length < 3) {
    next = B;                       // no interval to permute; keep it in the corpus
  } else {
    const iv = B.slice(1).map((r, i) => r.ts - B[i].ts);
    for (let i = iv.length - 1; i > 0; i--) { const j = (rng() * (i + 1)) | 0; [iv[i], iv[j]] = [iv[j], iv[i]]; }
    let t = B[0].ts;
    next = B.map((r, i) => { if (i > 0) t += iv[i - 1]; return { ...r, ts: t }; });
  }
  return { ...rec, B: next };
}
const NULLS = [["N4 ici-perm", "iciperm"], ["N2 rotate", "rotate"], ["N3 ±2 s", "jitter", 2]];

/** every statistic this tool scores, from one pass over adjacent pairs */
function stats(recSet) {
  let adj = 0, resp = 0, ov = 0, cross = 0, near = 0, nearCross = 0, adm = 0;
  const h = new Array(EDGES.length - 1).fill(0), swGaps = [];
  for (const rec of recSet) {
    const s = merged(rec);
    for (let i = 0; i < s.length - 1; i++) {
      const gap = s[i + 1].ts - s[i].ts;
      if (gap <= 0 || gap > MAX_GAP) continue;
      const po = s[i + 1].ts - (s[i].ts + s[i].dur), sw = s[i].whale !== s[i + 1].whale;
      adj++;
      if (po < 0) ov++; else { adm++; if (sw) { swGaps.push(gap); if (po <= RESP) resp++; } }
      if (gap <= 2) { near++; if (sw) nearCross++; }
      if (sw) { cross++; h[EDGES.findIndex((e, b) => gap > e && gap <= EDGES[b + 1])]++; }
    }
  }
  return { adj, adm, turn: resp / adj, overlap: ov / adj, near: near / adj, nearCross: nearCross / adj,
           crossShare: cross / adj, lag: h.map((c) => c / adj), swGap: median(swGaps) };
}
function nullDraws(recSet, mode, W, draws = DRAWS) {
  const rng = makeRng(SEED + 5), out = [];
  for (let d = 0; d < draws; d++) out.push(stats(recSet.map((r) => surrogate(r, rng, mode, W))));
  return out;
}

const obs = stats(recs);
const record = { postHoc: true, written: "2026-12-24", draws: DRAWS, observed: obs };
rule("=");
console.log(`EXPERIMENT 08 — EXCHANGE DIAGNOSTICS (post-hoc)   ${recs.length} recordings, ${obs.adj} adjacent pairs, ${DRAWS} draws`);
rule("=");
const base = Object.fromEntries(NULLS.map(([l, m, W]) => [l, nullDraws(recs, m, W)]));
const cell = (r) => `${fmt(r.nullMean)} (${fmt(r.z, 2)})`.padStart(18);

// ------------------------------------------------------------------------- D1
console.log("D1. PROPAGATION DELAY — tau added to every whale-B timestamp; null mean (z)");
rule();
console.log(`${"tau (s)".padEnd(9)}${"turn-taking".padStart(12)}${"N4".padStart(18)}${"N2 rotate".padStart(18)}${"overlap".padStart(10)}${"N4".padStart(18)}${"N2 rotate".padStart(18)}`);
record.delay = TAUS.map((tau) => {
  const shifted = recs.map((r) => ({ ...r, B: r.B.map((c) => ({ ...c, ts: c.ts + tau })) }));
  const o = stats(shifted), row = { tau, adj: o.adj };
  for (const [l, m] of NULLS.slice(0, 2)) {
    const dr = tau === 0 ? base[l] : nullDraws(shifted, m, undefined, DRAWS / 4);
    row[l] = { turn: score(o.turn, dr.map((d) => d.turn)), overlap: score(o.overlap, dr.map((d) => d.overlap)) };
  }
  const [n4, n2] = [row["N4 ici-perm"], row["N2 rotate"]];
  console.log(`${fmt(tau, 2).padEnd(9)}${fmt(o.turn).padStart(12)}${cell(n4.turn)}${cell(n2.turn)}${fmt(o.overlap).padStart(10)}${cell(n4.overlap)}${cell(n2.overlap)}`);
  return row;
});

// ------------------------------------------------------------------------- D2
rule();
console.log("D2. ONSET-LAG PROFILE — adjacent pairs as a share of ALL adjacent pairs; null mean (z)");
rule();
console.log(`${"".padEnd(30)}${"observed".padStart(10)}` + NULLS.map(([l]) => l.padStart(18)).join(""));
const profileRow = (label, get) => {
  const row = { label, obs: get(obs) };
  for (const [l] of NULLS) row[l] = score(get(obs), base[l].map(get));
  console.log(`${label.padEnd(30)}${fmt(row.obs).padStart(10)}` + NULLS.map(([l]) => cell(row[l])).join(""));
  return row;
};
record.lagProfile = [
  profileRow("onset within 2 s, any speaker", (s) => s.near),
  profileRow("onset within 2 s, other whale", (s) => s.nearCross),
  ...EDGES.slice(0, -1).map((e, b) => profileRow(`  other whale, ${e}-${EDGES[b + 1]} s`, (s) => s.lag[b])),
];

// ------------------------------------------------------------------------- D3
rule();
console.log("D3. LEAVE DEPLOYMENTS OUT — null mean (z)");
rule();
const pairs = [...new Set(recs.map((r) => r.dep))]
  .map((dep) => [dep, stats(recs.filter((r) => r.dep === dep)).adj]).sort((a, b) => b[1] - a[1]);
const top = pairs.map(([d]) => d);
console.log(`${"left out".padEnd(16)}${"pairs".padStart(6)}${"turn-taking".padStart(12)}${"N4".padStart(18)}${"N2 rotate".padStart(18)}${"overlap".padStart(9)}${"N4".padStart(18)}${"N2 rotate".padStart(18)}`);
record.leaveOut = [...top.slice(0, 5).map((d) => [d]), top.slice(0, 2), top.slice(0, 4)].map((drop) => {
  const sub = recs.filter((r) => !drop.includes(r.dep)), o = stats(sub), row = { drop, adj: o.adj };
  for (const [l, m] of NULLS.slice(0, 2)) {
    const dr = nullDraws(sub, m, undefined, DRAWS / 4);
    row[l] = { turn: score(o.turn, dr.map((d) => d.turn)), overlap: score(o.overlap, dr.map((d) => d.overlap)) };
  }
  const [n4, n2] = [row["N4 ici-perm"], row["N2 rotate"]];
  console.log(`${(drop.length > 2 ? `top ${drop.length}` : drop.join("+")).padEnd(16)}${String(o.adj).padStart(6)}${fmt(o.turn).padStart(12)}${cell(n4.turn)}${cell(n2.turn)}${fmt(o.overlap).padStart(9)}${cell(n4.overlap)}${cell(n2.overlap)}`);
  return row;
});

// ------------------------------------------------------------------------- D4
rule();
console.log("D4. HOW MUCH N4 MOVES — share of whale-B codas left near their observed time");
rule();
{
  const rng = makeRng(SEED + 5), nB = recs.reduce((s, r) => s + r.B.length, 0), LIM = [1e-6, 0.25, 1, 2], hit = [0, 0, 0, 0], D = 500;
  for (let d = 0; d < D; d++) for (const r of recs) {
    const s = surrogate(r, rng, "iciperm").B;
    // intervals are positive, so B's order is kept and codas match by index
    r.B.forEach((c, i) => LIM.forEach((L, k) => { if (Math.abs(s[i].ts - c.ts) <= L) hit[k]++; }));
  }
  // First and last onsets are fixed by construction; with <3 codas nothing moves.
  const pinned = recs.reduce((s, r) => s + Math.min(r.B.length, 2), 0);
  record.n4 = { whaleBCodas: nB, pinnedByConstruction: pinned, pinnedShare: pinned / nB,
                within: Object.fromEntries(LIM.map((L, k) => [L, hit[k] / (D * nB)])) };
  console.log(`  fixed by construction (first and last onset): ${pinned} of ${nB} (${fmt(100 * pinned / nB, 1)}%)`);
  console.log(`  left within 0.25 s of its observed time: ${fmt(100 * hit[1] / (D * nB), 1)}%   1 s: ${fmt(100 * hit[2] / (D * nB), 1)}%   2 s: ${fmt(100 * hit[3] / (D * nB), 1)}%`);
  console.log("  => N4 keeps much of the observed alignment, so its |z| is a conservative reading.");
}

// ------------------------------------------------------------------------- D5
rule();
console.log("D5. GAP STATISTICS QUOTED IN PREPRINT V1");
rule();
{
  const gaps = [];
  for (const rec of recs) {
    const s = merged(rec);
    for (let i = 0; i < s.length - 1; i++) {
      const g = s[i + 1].ts - s[i].ts;
      if (g > 0 && g <= MAX_GAP && g >= s[i].dur) gaps.push([g, s[i].whale !== s[i + 1].whale]);
    }
  }
  gaps.sort((a, b) => a[0] - b[0]);
  const oct = Array.from({ length: 8 }, (_, k) => gaps.slice(Math.floor(k * gaps.length / 8), Math.floor((k + 1) * gaps.length / 8)))
    .map((g) => g.filter((x) => x[1]).length / g.length);
  console.log(`  switch share by gap octile: ${oct.map((v) => fmt(v, 2)).join("  ")}`);
  record.gaps = { octiles: oct };
  for (const [l] of NULLS) {
    const g = score(obs.swGap, base[l].map((d) => d.swGap)), a = score(obs.adm, base[l].map((d) => d.adm));
    record.gaps[l] = { medianSwitchGap: g, admissible: a };
    console.log(`  ${l.padEnd(12)} median switch gap ${fmt(obs.swGap, 3)} vs ${fmt(g.nullMean, 3)} s (z ${fmt(g.z, 2)})   admissible pairs ${obs.adm} vs ${fmt(a.nullMean, 1)} (z ${fmt(a.z, 2)})`);
  }
}

mkdirSync(ART, { recursive: true });
writeFileSync(join(ART, "exchange_diagnostics.json"), JSON.stringify(record, null, 1) + "\n");
console.log("\nartifact: experiments/08-turn-taking/artifacts/exchange_diagnostics.json");
