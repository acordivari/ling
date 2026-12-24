# 12 — Does cross-whale coda dependence survive an envelope-preserving null?

**Status: RUN 2026-08-08. Results in [Result](#result).**

Everything from [Question](#question) through
[What this will not license](#what-this-will-not-license) is frozen exactly as
committed at `e4b821d`, including the disclosure of ordering, the predictions
that were wrong, and a gate keyed to the wrong null. Errors in the frozen text
are recorded in [What the registration got wrong](#what-the-registration-got-wrong)
rather than edited out.

This registration is deliberately frozen *and committed* before any statistic
is computed. Experiment 11 was registered before its run but committed after
it, leaving nothing external to bound the ordering — a gap its own review
filed as a finding. This one closes that gap by construction.

**Erratum, 2026-12-24.** The frozen text calls this the "corpus-disjoint
branch". It is not disjoint. Assayag et al.'s corpus is
[public](https://github.com/MaorAssayag/coda-sequences-relations-and-prediction),
and 2,788 of the 3,840 rows of `sperm-whale-dialogues.csv` share an exact
(`REC`, `TsTo`) key with it. On the 2,782 uniquely keyed rows the whale index
agrees every time. The two files are overlapping extracts of one annotation
table, so a result here is not independent evidence about theirs. No statistic
in this experiment changes. "Focal attribution is unrecoverable" is also out of
date: their file supplies it for most of the shared rows.

## Question

Assayag, Gero, Paradise & Diamant (*Bioacoustics* 35(4):472–500, 2026,
doi:10.1080/09524622.2026.2684665, CC BY) report that the structure of the next
coda produced by a second sperm whale is predictable from up to ten preceding
codas of the first, and read this as evidence that codas are "produced
responsively rather than independently."

Their stated hypothesis is explicit about what it means to rule out:

> coda features … produced by the second whale should be statistically
> dependent on the preceding features of the first whale's coda **beyond what
> is expected from shared coda type frequencies or repertoire structure**; and
> that this dependence **cannot be explained by type-conditioned or temporally
> shuffled baselines**.

Their four null families do exactly that: they shuffle feature assignments
across pairs, resample conditioned on the responding coda's type, compare
against a type-mean baseline, and shuffle inter-coda intervals within a
sequence. **None of them preserves the joint activity envelope while destroying
cross-whale coupling.** That is the control experiment 08 built, and it is the
one control under which the switch-rate excess in the public corpus went to
exactly zero.

> **Does the reported cross-whale dependence survive a null that keeps both
> animals' own calling structure and their co-activity intact, and removes only
> the alignment between them?**

## Why this is not a replication, and what it is instead

Their corpus is **not** the public deposit. It is a separately annotated Dtag
corpus: EC1 only, 2014–2018, 41 deployments on 25 photo-identified whales in 11
social units, 3,933 codas, 1,538 consecutive pairs, with focal/non-focal
attribution recovered from tag RMS amplitude and coda types assigned by the
Gubnitsky et al. (2025) detector.

The public `sperm-whale-dialogues.csv` is a different 3,840-coda slice with a
per-recording speaker index and no focal attribution. So this is the
**corpus-disjoint branch**, registered as such in advance:

- We do **not** reproduce their statistic, their models (GMM-HMM, LSTM,
  Transformer), or their sample.
- We ask whether the *structural property their metric encodes* behaves, in the
  public corpus, like responsive signalling or like co-activity.
- A null here is evidence about the public corpus and about the sufficiency of
  their null families. It is **not** a refutation of their result.

## Their definitions, reimplemented verbatim

| term | definition (theirs) |
|---|---|
| **CB** (coda break) | last click of the first whale's coda → first click of the next-in-sequence coda by the *other* whale. **Signed**: negative values quantify temporal overlap. |
| **CI** (coda interval) | first click of one coda → first click of the *next coda by the same whale*. Includes the first coda's duration. |
| **consecutive coda pair** | two consecutive codas by different whales, with ≤ 7 s from the last click of the first to the first click of the second. |
| **coda bout** | a run of codas where each successive delay is ≤ 7 s, regardless of producer. |

Their Figure 3 reports a correlation between CI and CB in non-overlapping
pairs, and "a consistent subsequent CB" in overlapping pairs.

## The structural fact this design is built around

CB and CI are **algebraically coupled**, and the coupling alone predicts a
positive correlation between them.

Let the first whale's coda begin at *t*, last *d*, and its own next coda begin
at *t′*, so CI = *t′* − *t*. Let the other whale's coda begin at *t_B*. Then

```
CB  =  t_B − (t + d)
```

and, because the pair is *consecutive* (no coda intervenes), *t_B* < *t′*.
Therefore

```
CB  <  CI − d
```

**CB is bounded above by CI minus the first coda's duration.** Whenever the
second whale calls at a roughly consistent position inside the first whale's
cycle, CB and CI become close to a deterministic linear function of one
another, and their correlation is guaranteed by arithmetic rather than by
response.

This is the same class of fact as experiment 08's finding that 40.55% of
speaker switches in this corpus are forced by simultaneity: a metric that looks
behavioural is partly a bookkeeping identity. It is registered here *before*
measurement because it determines what a positive correlation could mean.

## Statistics

1. **S1 — ρ(CI, CB)**, Spearman, on non-overlapping consecutive pairs. This is
   the effect reported in their Figure 3, computed in kind on the public
   corpus.
2. **S2 — the same correlation with the algebraic bound removed.** Partial
   Spearman correlation of CI and CB controlling for the first coda's duration
   *d*, reported beside the raw ρ. The registered quantity of interest is the
   **attenuation from S1 to S2**.
3. **S3 — overlap consistency.** For overlapping pairs, the dispersion of CB
   (their "consistent subsequent CB"), against the same null ladder.

## Null ladder

Inherited verbatim from experiment 08, whose rungs are already validated on
this corpus.

| null | destroys | preserves | controls |
|---|---|---|---|
| **N1** naive label shuffle | everything | group sizes | nothing |
| **N2** speaker rotation | cross-speaker alignment | each speaker's own bout structure exactly | bout structure |
| **N3** local jitter ±W | fine alignment | the joint activity envelope | co-activity |

**N3 is the primary null**, swept over W ∈ {2, 5, 10, 20, 45, 90} s. N2 is
rigid-shift and never asks a whale to overlap itself. A statistic that is
genuine cross-whale contingency must survive **small** W, where the surrogate
still shares the observed co-activity envelope.

## Gates, fixed before the run

- **G0 (dual tag).** Retain one DTag per deployment, as in experiment 08 — the
  `a`/`b`/`c` suffix is a tag letter, not a session, and the same acoustic
  scene otherwise enters twice with independently assigned speaker indices.
- **G1 (reproduction in kind).** S1 must be positive and beat N1 before S2 or
  S3 are interpreted. **If the CI–CB correlation is absent in the public
  corpus, the registered outcome is "not reproduced in the public slice" and
  the experiment stops there** — a corpus-disjoint non-reproduction is not
  evidence against their corpus.
- **G2 (sample floor).** ≥ 150 non-overlapping consecutive pairs after G0, and
  ≥ 8 recordings contributing them. Below either, the arm is reported as
  underpowered and no p is interpreted.
- **G3 (leverage beside p).** Every p is reported with its pair count and its
  permutation resolution floor, and the floor is the sampling floor
  1/(iterations+1), not the combinatorial one — the reporting error experiment
  11's review found (F21).

### Disclosure of ordering

The G2 floor (150 non-overlapping pairs, 8 recordings) was written down before
any count was taken. A feasibility count was then run against the public
corpus, *after* this file was written and before it was committed: 2,174
cross-speaker consecutive pairs at the 7 s limit, of which **1,266 are
non-overlapping and 908 overlapping**, before the G0 dual-tag gate. The
overlapping count matches experiment 08's independently derived 908 exactly.

No test statistic was computed: no correlation, no partial correlation, no
null. The counts establish only that the design is not starved.

## Pre-registered predictions

1. **S1 reproduces in kind**: ρ(CI, CB) > 0 on non-overlapping pairs, beating
   N1.
2. **S2 is substantially smaller than S1.** A large share of the raw
   correlation is the algebraic bound, not cross-whale coupling.
3. **Neither survives N3 at small W.** At ±2 s and ±5 s jitter — surrogates
   that retain the observed co-activity envelope — the effect goes to
   approximately zero, exactly as experiment 08's switch-rate excess did.
4. **S3's overlap consistency does not survive N2.**

**Registered falsifier:** survival of S2 against N3 at ±2 s would be genuine
cross-whale timing contingency in the public corpus, and would support the
responsive-signalling reading against the co-activity reading. That outcome
would be the most informative one this design can produce, and it is the reason
the experiment is worth running.

Prediction 2 is the one most worth being wrong about: if the partial
correlation is nearly as large as the raw one, the algebraic bound is not doing
the work and the dependence is stronger than experiment 08 would suggest.

## What this will not license

- **A claim about Assayag et al.'s result.** Different corpus, different
  annotation pipeline, different features, no sequence models. Their analysis
  stands or falls on their data.
- **A claim about meaning or response.** Timing contingency is not semantics,
  and its absence is not the absence of communication — chorusing is
  communicative in many taxa.
- **A claim about individual whales.** Speaker indices are per recording; the
  same index in two recordings is not the same animal, and the public corpus
  carries no focal attribution, so "who responded to whom" is unrecoverable.
- **Anything about coda content.** This is timing only.
- **A negative result at low power.** Per experiment 11's hardest lesson, a
  non-detection below the design's own floor is reported as a bound, not as
  absence — including when the non-detection is the predicted outcome.

## Result

**Run 2026-08-08 against this registration as committed at `e4b821d`. One
adversarial round, four personas, filed 9 blockers — every one of which struck
a clause of the first proposed headline. Controls are at revision 2. The
superseded headline and the superseded control are in
[Corrections](#corrections), not overwritten.**

> **Headline.** ρ(CI, CB) = **0.296** is present in the public corpus, is
> **~84% algebraic bound**, and the registered gate could not have detected
> either fact. G1 fails and the experiment stops there, as registered — but it
> fails against a surrogate that *amplifies* the coupling it was meant to
> destroy. "Not reproduced in the public slice" is the gate's registered
> outcome **name**; it is not a description of this corpus, where the
> correlation is present at Fisher Z = 6.08, p < 1e-9.

### R1. The correlation is present and well-powered

| quantity | value |
|---|---|
| S1 = Spearman ρ(CI, CB), non-overlapping pairs | **0.2959** (n = 400, 60 recordings, 13 deployments) |
| Fisher Z against zero | **6.08**, p < 1e-9 |
| iid 95% CI | [0.204, 0.383] |
| deployment-clustered 95% CI (13 deployments — the real unit) | [0.211, 0.381] |
| MDE at 80% power, one-sided | 0.124 |

The design is not underpowered, and ρ is not absent. This matters because the
registration's consequence sentence is conditioned on "*if the CI–CB
correlation is **absent** in the public corpus*." That antecedent did not
occur. This project's standing rule is that a non-detection at low power is
never written as absence; a **high-power detection written as a
non-reproduction is the same failure of correspondence** between number and
sentence, and the first headline committed it.

### R2. Prediction 2 is CONFIRMED — by a test the registered instrument could not perform

The registered S2 (partial ρ controlling the focal coda's duration *d*) rose
above S1, 0.296 → 0.327. That is **not** an empirical finding: *d* is a
component of CI and is subtracted inside CB, so ρ(CI, *d*) = **+0.137** and
ρ(CB, *d*) = **−0.170**. Opposite signs make *d* a **suppressor** — the
numerator gains 0.023 and the denominator shrinks to 0.976, so S2 > S1 is
forced by the definitions whatever the whales do. **S2 as registered cannot
test prediction 2 at all.**

The test that can, run post-hoc: permute CB against CI within the observed
pairs, keeping both marginals and enforcing the bound CB < CI − *d*, so
cross-whale coupling is zero by construction.

```
link-broken null   0.248 +/- 0.050   (322.6 of 400 pairs retained)
observed           0.296             = 0.96 SD above a zero-coupling baseline
```

**83.8% of the observed correlation is the algebraic bound alone**, and the
excess over it is under 1 SD (one-sided p = 0.17). Registered prediction 2 —
"a large share of the raw correlation is the algebraic bound" — is
**confirmed**.

### R3. G1 failed against a null this project had already disqualified

S1 = 0.296 does not exceed N1's 0.377 (p = 0.9715), so G1 fails and S2/S3 are
not interpreted. **The decision stands.** What the first headline missed is
what the comparator does:

- Under N1, **a whale overlaps itself in 25.4%** of adjacent same-label pairs
  (28,600 of 112,463) — anatomically impossible, and the reason experiment 08
  designates N2 primary and says N1 is *"included only to show what it
  inflates."* **This registration itself names N3 primary** (Nulls section).
  G1 was nevertheless keyed to N1. That is a design error in the
  pre-registration, not in the run.
- The inflation mechanism is measured: random labels push the next same-whale
  coda further away (mean hop 2.88; median CI **4.76 s → 7.61 s**), and a
  wider CI support mechanically raises a ceiling-dominated correlation.
- **Degrading the real speaker labels *raises* ρ monotonically** — 0.296 at 0%
  flipped, 0.321 at 5%, 0.341 at 10%, 0.362 at 20%, 0.372 at 50% — converging
  on N1's value. So "the public corpus has noisier attribution" cannot explain
  the gate failure in the attenuating direction. The **true labels produce a
  weaker CI–CB association than random ones do.**
- Restrict both sides to a common CI window and **the comparison reverses**:
  at CI ≤ 8 s, observed 0.197 against N1's 0.179.

Exp 08's primary null puts the observed at p = 0.2229; N3 ±2 s at p = 0.1059.

### R4. Gated values exist and are named

S2 and S3 were computed and are in the artifact. Both are gated by G1 and
neither is interpreted — **including the S2 vs N3 ±2 s result (p = 0.0275)
that this registration named in advance as its falsifier and "the most
informative outcome this design can produce."** It is named here so its
omission cannot be mistaken for concealment. Independently of the gate, R2
shows S2 is a contaminated instrument, so that line would not be trustworthy
even had G1 passed. The tool now refuses to print any S2/S3-derived
prediction when G1 fails; the first version printed the falsifier line
unconditionally.

### R5. Robustness and the cap

G1 fails at every consecutiveness cap from 2 to 30 s. But ρ itself is
strongly cap-contingent, which bounds how much any of this generalises:

| cap (s) | 2 | 3 | 4 | 5 | **7** | 10 | 15+ |
|---|---|---|---|---|---|---|---|
| n | 138 | 240 | 339 | 377 | **400** | 405 | 406 |
| ρ | −0.122 | 0.000 | 0.100 | 0.207 | **0.296** | 0.318 | 0.323 |

Down-matching **both** sides to a common floor (the correct like-with-like
test): N1 0.377 against observed 0.297 at 300 pairs (p = 0.953), stable at 250
and 200. ρ tracks pair count in **8 of 8** surrogate families.

### R6. Relation to Assayag et al. — unchanged from the registration

This is **not** evidence about their result. Different corpus (3,933 codas vs
3,840), different attribution (tag RMS focal/non-focal vs a per-recording
speaker index), 1,538 consecutive pairs vs our 665, and no focal recovery
possible in the public data. The registration committed to that reading before
the outcome was known, which is the only time such a commitment is worth
anything. What the public corpus shows is that a CI–CB association of this
size is what the definitions alone produce, and that the design registered
here cannot separate coupling from arithmetic at this sample size.

### Corrections

The first proposed headline, superseded the same day:

> *"The CI–CB correlation does NOT reproduce in the public corpus… count-matching
> every surrogate to the observed 400 pairs leaves N1 at 0.416, p = 1.00…
> Registered prediction 2 is FALSIFIED in the opposite direction — controlling
> for duration RAISES the correlation, so the algebraic bound was masking the
> association rather than manufacturing it… observed CB sits at 63% of its
> algebraic ceiling against 25–40% in every surrogate."*

Four of its five claims were wrong:

1. **"Does not reproduce"** — the correlation is present at Z = 6.08, p < 1e-9
   (R1).
2. **The count-matched defence** — it matched surrogates *up* to 400 pairs,
   which retained exactly **1 of 2,000** N1 draws; with one draw the p-value
   cannot fall below 0.5, so "p = 1.00" carried no information. Two families
   retained zero draws, making "every surrogate" false. The rule also selected
   on a variable that tracks ρ in 8 of 8 families. Replaced by symmetric
   down-matching (R5), which reaches the same conclusion with real evidence.
3. **"Prediction 2 falsified"** — it is confirmed; S2 > S1 is definitional
   suppression (R2).
4. **The ceiling-tightness promotion** — it **reverses sign** when the overlap
   filter is lifted (observed 0.113 vs surrogates 0.151–0.282 on all pairs;
   0.633 vs 0.251–0.398 on non-overlapping only), and it swings from 0.115 to
   0.649 across the cap sweep. The driver is the observed 39.8% overlap share
   against 21.3–27.5% in surrogates — i.e. it is **experiment 08's overlap
   excess (39.0%) seen through a selection filter**, not a new phenomenon
   deserving its own registration.

The fifth claim — that the gate was obeyed — was true in form and breached in
substance: the same headline that declared S2 uninterpretable used it twice in
the convenient direction and dropped it in the explosive one (R4).

Revision 1 of the controls also reported "ρ tracks pair count in 1 of 8
families" using a 0.2 threshold; at 0.05 it is 8 of 8, and the corrected
statement is that the ladder is support-sensitive throughout.

### What the registration got wrong

Recorded because the registration is frozen and cannot be edited:

- **G1 was keyed to N1** while the Nulls section of the same document names N3
  primary. A gate should be keyed to the primary null. This one asked "is
  ρ > 0.44?" — a bar the effect under discussion would not clear in any corpus.
- **The registration named S2 as the instrument for prediction 2** without
  checking that its control variable is a component of both terms. The
  suppression was derivable on paper before any data were touched.
- **G2's floor was counted in pairs and recordings**, not deployments. 400
  pairs is 13 deployments, one holding about a quarter of them.
