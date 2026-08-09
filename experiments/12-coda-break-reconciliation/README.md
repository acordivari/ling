# 12 — Does cross-whale coda dependence survive an envelope-preserving null?

**Status: PRE-REGISTRATION, written 2026-08-08. Nothing has been run.** The
Result section is empty on purpose.

This registration is deliberately frozen *and committed* before any statistic
is computed. Experiment 11 was registered before its run but committed after
it, leaving nothing external to bound the ordering — a gap its own review
filed as a finding. This one closes that gap by construction.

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

*(empty by design — nothing has been run)*
