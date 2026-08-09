# 11 — Does a corpus with real within-type overlap answer the clan-rhythm question?

**Status: RUN 2026-08-08. Results in [Result](#result).**

Everything from [Question](#question) through
[What this will not license](#what-this-will-not-license) was frozen before any
test statistic was computed and is unchanged below, including the disclosure of
what was inspected beforehand and the predictions that were wrong.

Review note: one adversarial round, four personas (statistics, bioacoustics,
interpretation, code), 29 findings — 5 blockers, 8 critical, 11 major, 5 minor,
1 verified-clean. Each blocker falsified a clause of the first proposed
headline, and three were defects in this experiment's own code; the consolidator
re-derived every numeric claim independently against the CSV rather than
accepting a persona's word for it. Controls are at revision 2. The superseded
headline and the superseded year-control rung are recorded in
[Corrections](#corrections) and in the artifact, not overwritten. One further
defect — in the review's own prescribed negative control — was caught while
applying it (R8).

This experiment has had **one** review round, not the five experiment 10
received. Its result is correspondingly less settled, and the 5-click subset is
recorded as *not adjudicable* rather than resolved.

## Question

Experiment 01 ended by declaring its own design inadequate:

> The honest conclusion is that this design cannot answer the question. […]
> Answering it needs a corpus with real overlap in repertoire, or more social
> units, not more codas.

Dominica's EC1 and EC2 barely use the same coda types: only ~33 codas of 6,038
carried within-type timing information (leverage 33.3), and with 12
single-clan social units no permutation test could return a p below
1/66 = 0.0152. Experiment 04 went to the Pacific and improved the leverage but
inherited other confounds.

Hersh, Alexiadou, Brotons, Cerdà, Pirotta, Frantzis & Rendell (*Proc R Soc B*
293:20260165, 2026) have now published a Mediterranean corpus **with per-coda
inter-click intervals deposited publicly** (OSF `W39RM`, registered
2026-04-25). It reports a tempo-marked dialect difference between two
populations that share coda types. That is the corpus experiment 01 said was
needed.

> **Within a coda type used by both Mediterranean populations, does timing
> differ between them — and if so, in tempo, in rhythm shape, or both?**

## Why this corpus is different from Dominica

| | Dominica (exp 01) | Mediterranean (here) |
|---|---|---|
| clusters for permutation | 12 social units | **116 repertoires** (`grpvar`; 72 BAL, 44 HEL) |
| p-resolution floor from design | 1/66 = 0.0152 | iteration-bound, not design-bound |
| within-type overlap | ~33 codas, leverage 33.3 | all 9 four-click types shared (see G1) |
| cluster label coverage | complete | `socunit` **empty for all 2,752 Balearic rows** — `grpvar` used instead |

`grpvar` is the repertoire identifier: 116 distinct values, 72 Balearic and 44
Hellenic, matching the paper's reported repertoire counts exactly, and no
`grpvar` spans two regions or two dialect labels.

## Disclosure of what was inspected before this file was written

Honesty about ordering matters more here than usual, because the leverage gate
below is the experiment's headline gate.

Before writing this pre-registration I inspected the corpus **structure**:
column inventory, cluster-variable candidates and their coverage, the
repertoire-level nesting of region and dialect, and the per-type coda counts
in each region. That last item means **the approximate value of the G1
leverage statistic was foreseeable when the threshold was written down.**

What makes the gate still meaningful: **the 33.3 threshold is inherited, not
chosen.** It is the Dominica leverage value that experiment 01 declared
undeterminable on 2026-07-29, and it has been the project's floor since. No
threshold was selected in light of these counts.

No test statistic — no contrast, no permutation, no p-value — has been
computed for this corpus.

## Data

`data_MedSpermWhales_AnalysedCodas.csv` from OSF `W39RM` (the paper's own data
accessibility statement names this deposit; the figshare supplement is a PDF
only and contains no data). 5,291 codas, 3–10 clicks, 112 recording days,
2003–2021. Columns used: `grpvar` (repertoire), `loc` (BAL/HEL), `nclicks`,
`ICI1`–`ICI9`, `duration`, `codatype`, `codacontam`, `dialectname`.

Composition, as counted before registration:

- **Region:** BAL 2,752, HEL 2,539.
- **Dialect** (`dialectname`, assigned per repertoire, never split within one):
  BAL 26 repertoires slow + 46 unlabelled; HEL 38 fast + 4 slow + 2 unlabelled.
  The 4 slow Hellenic repertoires (146 codas) are the paper's "bilingual"
  eastern groups.
- **Click count:** 4-click dominates (3,536); 5-click is 564.
- **Contamination flag:** 4,879 clean, 412 contaminated.

## The circularity this design must survive

Coda types are defined by inter-click-interval patterns, so "the two
populations use different coda types" is true by construction and is not
tested here — the same restriction experiment 04 imposed on the Pacific data.
Only **within-shared-type** timing is a real question.

There is a sharper version of the problem specific to this corpus. The paper's
dialect contrast is partly carried by *distinct type labels* — slow `3+1`
versus fast `3++1`. If the type inventory splits by tempo, then conditioning
on type has already absorbed the dialect difference, and a within-type tempo
test measures only the residual. That does not invalidate the test; it
determines what a null would mean, and it is why the raw (type-ignoring)
contrast is reported beside every within-type contrast below.

## Two statistics, both registered

Experiment 04's statistic standardises each coda's intervals by their sum
(`standardise()` in `explorer/js/rhythm.js`), which makes it a test of rhythm
**shape** and **blind to tempo by construction**. The published Mediterranean
dialect difference is a **tempo** difference. Running only the inherited
statistic would test the wrong dimension and could return a null against a
claim it never examined.

- **T_shape** — `studentisedContrast` on the sum-standardised interval vector,
  generalised from d = 4 to d = `nclicks` − 1. Directly comparable to
  experiments 01 and 04.
- **T_tempo** — the same studentised, inverse-variance-pooled within-type
  contrast computed on **log total coda duration**. This is the dimension the
  published dialect difference lives in.

Both are pooled across types with harmonic (effective-n) weights and divided
by the pooled contrast's own standard error, so that values are comparable
across group splits of different sizes — the correction experiment 01's first
revision was forced to make.

## Contrasts

| | grouping | rationale | expected power |
|---|---|---|---|
| **C1 (primary)** | region, BAL vs HEL | assigned by geography, independent of any acoustic measurement — no circularity in the grouping itself | high |
| **C2** | dialect, slow vs fast (68 labelled repertoires) | the paper's own contrast; repertoire-level, derived from type usage | high |
| **C3 (exploratory)** | within HEL only, slow vs fast | removes the region confound entirely — the cleanest test in principle | **4 clusters vs 38; expected below floor** |

C3 is registered as exploratory and expected to fail its own gate. It is
included because it is the only region-controlled arm available, and recording
that it is underpowered is more useful than omitting it.

## Nulls

The group label is permuted **across whole repertoires** (`grpvar`),
preserving repertoire integrity. Permuting across codas would pseudoreplicate
— the error experiment 01's first two nulls made and its revision corrected.
Permuting across days is specifically prohibited: this project's own result
(101 of 126, p = 5e-12) established that day-for-unit substitution is
anti-conservative.

10,000 iterations, fixed seed. The permutation resolution floor is reported
beside every p.

## Pre-registered gates

- **G1 (leverage).** `contrastLeverage` ≥ **33.3** — the Dominica value
  experiment 01 called undeterminable. Registered no-go: if an arm's leverage
  falls below 33.3, that arm is reported as *undeterminable by design* and no
  p-value from it is interpreted, exactly as experiment 01 did.
- **G2 (cluster resolution).** An arm must have ≥ 8 clusters on each side, and
  its permutation resolution floor must be < 0.01. C3 is expected to fail this.
- **G3 (subset).** Primary analysis on 4-click codas (d = 3), clean only.
  Secondary: 5-click (d = 4, comparable to exps 01/04). Sensitivity arm:
  contaminated codas included.

## Pre-registered predictions

1. **G1 passes decisively for C1 and C2** — foreseeable from the shared-type
   counts, and disclosed above as such.
2. **G2 fails for C3.**
3. **The raw, type-ignoring tempo difference is large.** This is the published
   result and would be alarming if absent.
4. **The within-type tempo contrast is substantially attenuated relative to
   the raw contrast** — because the type inventory encodes tempo. Registered
   falsifier: if within-type ≈ raw, then types are *not* absorbing tempo and
   the concern stated above is wrong.
5. **T_shape is weaker than T_tempo** for both C1 and C2. A dialect described
   as a tempo contrast should not show up more strongly in tempo-blind
   rhythm shape.

Prediction 4 is the one worth being wrong about: it is the difference between
"the dialect is a tempo difference the typology has already named" and "there
is within-type timing structure beyond the typology."

## What this will not license

- **Anything causal about dialect function.** A timing difference between
  populations is not evidence about what the difference is for.
- **Anything about Dominica.** Different ocean, different clans, different
  annotation pipeline.
- **Anything about individual whales.** This corpus carries no individual
  identifiers; repertoire is the finest unit available.
- **A claim against Hersh et al.** Their statistic and subsetting differ. A
  result here bears on the within-type residual, which their analysis does not
  report.

## Result

**Run 2026-08-08. Four-persona adversarial review (statistics, bioacoustics,
interpretation, code) filed 29 findings, 5 of them blockers that each falsified
a clause of the first proposed headline. Revision 2 of the controls applies the
registered fixes; three were defects in this experiment's own code. The first
headline is recorded in *Corrections* below rather than overwritten.**

> **Headline.** Conditioning on coda type removes 95.3% of the between-population
> duration difference (raw ratio 2.172 → within-type 1.037) — but coda type
> alone explains R² = 0.898 of four-click log-duration variance, so most of that
> removal is definitional rather than a discovery. The residual is **small,
> consistently signed, and not adjudicable**: Balearic codas run **+3.7% longer
> within type** (repertoire-bootstrap 95% CI 1.013–1.065, 99.9% of draws
> same-signed), which is simultaneously **at this arm's detection floor**
> (MDE₈₀ = 3.6%) and **the size of the corpus's own measurement floor** (a
> pipeline-only contrast between Balearic annotation eras gives 1.032, with no
> biology involved). The defensible statement is a **bound, not an answer**:
> the between-population difference is dominated by type composition, and any
> within-type tempo residual lies between +3.0% and +3.7%, at or just above the
> instrument floor.

### R1. The gate, stated correctly

| | coda-level | repertoire-level |
|---|---|---|
| 4-click C1 (primary) | **233.7** | **59.3** |
| 5-click C1 | 79.1 | **31.1 — below floor** |
| 3-click C1 (post-hoc) | 39.1 | **15.8 — below floor** |

G1 passes on the primary arm. Three corrections to how this was first stated:

- **This is not the first corpus in the project to clear the floor.**
  Experiment 04's Pacific arms ranged 42.3–303.2 (median 70.1) with a higher
  peak than anything here. What is new is the **grouping**: `loc` is assigned
  by geography, independent of any acoustic measurement, where clan labels in
  experiments 01 and 04 are derived from coda-type usage.
- **The floor is inherited, and Dominica sits exactly on it.** G1 tests
  `leverage < 33.3`, so 33.3 itself passes; "the gate Dominica failed" was
  literally untrue. The honest contrast is the **informative-row fraction**:
  233.7/3,302 = **7.1%** here against 33.3/6,038 = **0.55%** at Dominica, 13×.
- **Leverage was read at coda level while the null resolves repertoires.**
  Both levels are now reported. At repertoire level the 5-click and 3-click
  arms are below the floor and may not be interpreted.

### R2. The attenuation is mostly definitional

| measure | raw ratio | within-type | retained |
|---|---|---|---|
| total duration | 2.172 | 1.037 | 4.7% |
| **click rate** (leading ICIs) | 3.545 | 1.003 | **0.2%** |
| terminal pause | 1.660 | 1.085 | 16.1% |

R² of `codatype` on log-duration is **0.898** at four clicks — the ceiling on
what conditioning could possibly remove. The retained fraction is also
weighting-dependent: harmonic 4.7%, equal 1.3%, and **n-weighted 2.8% with the
sign reversed**. On the click-rate measure — the quantity the source
literature's "faster" actually names — 99.8% is removed.

So "the dialect difference is carried by which types are used" is true, but it
is close to a restatement of how the typology was built. It is not independent
evidence.

### R3. The residual is signed, not directionless

The first headline called the residual directionless on an **unweighted** count
of types (4 of 9 Balearic-longer) whose leverage spans 4.9 to 57.4 — a 12×
range. Weighted properly:

- **62.6% of within-type leverage is Balearic-longer.**
- Pooled ratio **1.0373**, repertoire-bootstrap 95% CI **1.0127–1.0647**
  (excludes 1), **99.9%** of 2,000 draws same-signed.
- **Signed** permutation p = **0.0306**, against the registered two-sided
  statistic's p = 0.324.

The registered statistic understates this because it is strongly
leverage-dependent (log-log slope of T on leverage = **0.437** here, against
0.31 at Dominica and 0.115 in the Pacific), and the observed split sits at
lower leverage than its own permutation reference set. A negative control on
60 true-null within-Balearic splits rejects at **4/60 = 6.7%** against a
nominal 5% — the statistic is calibrated in *level*; it is its *sensitivity*
at this leverage that is the problem. That control spans leverage 21–514 and
must be read with that range attached.

### R4. Two floors, both the size of the effect

**Detection floor.** Bootstrap SE of the signed estimator is 0.0128, so the
arm's minimum detectable effect at 80% power is **3.6%**. The observed
residual is **3.7%** — the design can barely see what it found.

**Measurement floor.** Balearic annotation splits into two eras: 2003–2006,
where 100% of ICIs are expressible in ≤3 decimal places, and 2007–2021, where
none are. **44.9%** of the Balearic primary side is coarse; **0%** of the
Hellenic side is. A pipeline-only within-type contrast *inside* Balearic —
coarse vs fine, same region, same conditioning, no biology — returns
**1.0322**, essentially the size of the residual itself.

Restricting Balearic to the fine-precision era shrinks the residual to
**1.0305** (CI **1.0030–1.0615**, 98.5% same-signed, leverage 195.9). It
survives, with its lower bound three-tenths of a percent from 1.

### R5. The arms that fired

Two, not one. The first headline reported only the 5-click arms.

- **4-click C2 (dialect) T_shape, p = 0.0438 — in the registered primary
  subset.** It *strengthens* to p = 0.0346 under year restriction. It does not
  survive BH (q = 0.105), and C2's grouping is derived from type usage, so it
  is the weaker of the two contrasts by construction.
- **All four 5-click arms**, p < 1e-4 to 0.0047, surviving BH at every family
  size tested (m = 12, 18, 20, 26; worst q = 0.0305).

**The 5-click arms are not adjudicable, and the first headline's claim that
they are "confounded with recording period" is unsupported.** Every control
that keeps leverage above ~45 leaves them firing (Balearic restricted to the
fine-precision era: ratio 0.789, CI 0.708–0.871, leverage 45.8; Hellenic
clustered by social unit: p < 1e-4). Every control that pushes leverage to
30–34 kills them — and the corrected year control sits at **leverage 30.5,
below the floor**, so G1 forbids interpreting its p at all. Independently,
this subset should not be interpreted: its conditioning variable is far
coarser (R² 0.565 vs 0.898), Balearic five-click codas are anomalously
*shorter* than Balearic four-click codas (median 0.541 s vs 0.715 s, while
Hellenic runs 2.09× the other way), and the Balearic pipeline-era contrast
alone moves five-click within-type duration by 15.6%.

### R6. Fragility

Leave-one-repertoire-out **with the null re-run** (the first version recomputed
only the observed statistic, and so could not see this): dropping any single
one of 114 repertoires moves the registered primary from p = 0.324 to as low as
**p = 0.012** (repertoire 32, 184 Balearic codas from 2019). One of 114 fits
falls below 0.05 for T_tempo; **four of 114** do for T_shape.

### R7. Registered predictions, scored

| # | prediction | outcome |
|---|---|---|
| 1 | G1 passes for C1 and C2 | **Not scorable** — foreseeable from the disclosed pre-inspection; it was not a prediction |
| 2 | G2 fails for C3 | **Confirmed** (4 clusters vs 38) |
| 3 | raw type-ignoring tempo difference is large | **Confirmed at 4 clicks** (2.172); **falsified at 5** (0.945) |
| 4 | within-type contrast substantially attenuated | **Confirmed at 4 clicks** (4.7% retained); **falsified at 5**, where conditioning *amplifies* 3.6× |
| 5 | T_shape weaker than T_tempo | **Falsified.** On a common scale 4-click C1 is 3.129 vs 5.099 and C2 is 2.910 vs 5.603; shape is stronger throughout |

Prediction 5's falsification was partly masked by an inherited bug: the
studentised contrast multiplied by `d` a second time (`claims.js:84`), dividing
T by √d and making it incomparable across click counts. Fixed here; no
permutation p changes, because `d` is constant within an arm. **Experiments 01
and 04 carry the same bug**, harmlessly, since `d` is fixed at 4 there.

### R8. What the review found in this experiment's own code

Three defects produced numbers that were quoted in the first headline:

1. **Overlap years were computed across all click counts**, then applied per
   subset — admitting 159 Hellenic five-click codas from years with zero
   Balearic five-click codas. The year control's leverage was reported as 34.2
   (above floor); corrected it is **30.5, below floor**.
2. **Year residualisation pooled across coda types** before a within-type
   contrast, which flipped the sign of the adjusted ratio (1.045 → 0.886) and
   produced an observed statistic *below* its own null mean. Re-keyed to
   year × type; the superseded rung is retained in the artifact.
3. **Leave-one-out never re-ran the null** (see R6).

A fourth defect was in the review's own remedy and was caught here: the
negative control's first implementation used `sort(() => rng() - 0.5)`, a
biased shuffle, returning 0/60 rejections — a broken negative control reads as
a reassuring one. Fisher-Yates gives 4/60.

### R9. Scope, and what this does not license

Everything in the pre-registration's scope section stands, plus:

- **"Population", not "clan".** This corpus has no clan variable; the grouping
  columns are `loc` (geography) and `dialectname` (derived from type usage).
- **Part of the tested overlap is code-switching, not independent
  convergence.** 85.5% of the slow-labelled Hellenic four-click codas sit in
  Balearic-dominant types, against 11.5% of fast-labelled ones. Excluding
  slow-labelled Hellenic repertoires drops leverage from 233.7 to 157.3. To
  that extent the null is an imitation-fidelity result.
- **The eastern signature types are untestable here.** Balearic contributes 9
  codas at ≥8 clicks (0.3%), so the 8-click "8I" type carries no leverage.
- **This is not a claim against Hersh et al.** Their analysis reports a
  between-population dialect difference and does not report a within-type
  residual. Nothing here contradicts it; a null on the residual is what their
  own model predicts.
- **The cluster variable is a recording day.** 115 of 116 `grpvar` values span
  exactly one date, so this run substitutes day for repertoire — which this
  pre-registration's own Nulls section prohibits, citing this project's
  101/126, p = 5e-12 result. The substitution is forced on the Balearic side
  (`socunit` is empty for all 2,752 rows) but was **avoidable on the Hellenic
  side**, where all 2,299 clean rows carry a social unit. Re-running with
  Hellenic social units (87 clusters) leaves the four-click conclusions
  unchanged (p = 0.289 tempo, 0.099 shape).

### Corrections

The first proposed headline, superseded within hours of being written:

> *"The Mediterranean corpus clears the leverage gate Dominica failed (233.7 vs
> 33.3) — the first corpus in this project able to answer experiment 01's
> question. The answer is repertoire composition, not within-type rhythm:
> conditioning removes ~95% of the difference and the residual has no
> consistent direction (4 of 9 types one way, 5 the other). The one arm that
> fired is confounded with recording period."*

Every clause failed review except the last sentence of its scope note. The
firstness is contradicted by experiment 04 in this same repository (R1); the
"answer" affirmed a null below its own detection floor using a statistic that
is least sensitive on exactly this split (R3, R4); the ~95% is mostly
definitional (R2); "no consistent direction" was an unweighted count and is
false (R3); "the one arm" omitted a firing primary-subset arm (R5); and
"confounded with recording period" was unsupported and rested on a
mis-specified control (R5, R8).

The rule this experiment violated and then re-learned: **a non-detection at low
leverage is not evidence of absence** — a rule this project applies routinely to
others' claims, and applied here to the inconvenient 5-click positive while
declining to apply it to its own primary null.
