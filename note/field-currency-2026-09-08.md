# Field currency check, 2026-09-08

Window: 2026-07-01 → 2026-09-08, against the 2026-08-08 synthesis
(`field-synthesis-2026-08-08.md`). Three parallel web scans (literature,
tooling/datasets, news/norms), every item verified against a primary URL;
"not found" is stated where a search came back empty. This is an addendum;
nothing in the synthesis is overwritten.

## Headline: neither exp-08 result has been scooped

- No paper or preprint in the window on coda overlap, turn-taking, synchrony
  or response latency from Sharma, Gero, Andreas, Rus, Torralba, Assayag,
  Hersh, Whitehead or Garland. arXiv: `abs:"turn-taking" AND abs:"whale"`
  returns zero results all-time.
- Sharma et al. 2024 (10.1038/s41467-024-47221-8): Crossref shows no
  correction, Matters Arising, comment or reply. Window still closed.
- WhaleLM: still the NeurIPS 2025 workshop version; bioRxiv v2, `published: NA`.
- Hersh's >38k-coda categorical-rhythm analysis: still unpublished and
  un-preprinted. Her only 2026 sperm-whale item is the Mediterranean dialect
  paper already in the synthesis.
- Beguš cross-equipment vowel replication: still unpublished. Only new Beguš
  whale item is the *journal version* of the latent-space/causal-inference
  paper (Beguš, Leban, Gero, *R Soc Open Sci* 13(8):250829, 2026-08-01;
  arXiv 2303.10931 from 2023). Citation addition, no new data.
- Sinha & Chavan (arXiv 2606.16084): v2 of 2026-08-01 is still latest. No v3,
  no journal record, no code. Nulls are all within-coda; nothing on exchange
  timing. Retitled "Two-Tier Combinatorial Structure in Sperm Whale Codas
  Revealed by Acoustic Unit Induction." Ethics statement cautions against
  over-interpreting structure as language — the closest thing to a stated
  community norm found anywhere.

## Bond 2026 resolved (was "dropped pending reading" in the synthesis)

Bond, A. H. *Geometric Structure in Sperm Whale Communication*, bioRxiv
10.64898/2026.03.11.711226, v1 2026-03-13, still v1. Code: MIT,
github.com/ahb-sjsu/eris-ketos (repo ships the paper's `.tex` and the
analysis script; bioRxiv itself Cloudflare-blocks scripted fetches).

Claims "active turn-taking with cross-whale response latency approximately
half that of same-whale continuation": cross-whale mean 2.25 s (n = 2,225)
vs same-whale 4.68 s (n = 1,379), KS D = 0.56.

Method, verbatim from `notebooks/cetacean_geometric_analysis.py` §9.6: sort
`sperm-whale-dialogues.csv` by (REC, TsTo); for each consecutive pair within
a REC take `gap = TsTo[i] − TsTo[i−1]`, keep `0 < gap ≤ 30`, bin by whether
`Whale` matches. **Onset-to-onset, no lower bound above zero, no surrogate of
any kind.** The paper's own methods paragraph confirms: "significance assessed
via Kolmogorov–Smirnov test" between the two empirical bins. The author flags
non-independence within sessions and dyads but not the mechanism below.

Why it is not a competing result: exp 08's README already reports on the same
pairs that same-speaker adjacent pairs overlap **0 of 1,382** times and
cross-speaker adjacent pairs overlap **908 of 2,239 (40.55%)**. Bond's n's
(1,379 / 2,225) are those populations under his ≤30 s cap. A whale cannot
overlap itself, so every same-whale onset-to-onset gap is floored at coda
duration; 40.55% of cross-whale gaps are overlaps with gap near zero by
construction. Measured (`tools/exp08_bond_latency.mjs`, artifact
`experiments/08-turn-taking/artifacts/bond_latency.json`): his numbers
reproduce exactly (4.68 s / 2.25 s / 2.08× / D 0.560); 901 of 2,225
cross-whale gaps (40.5%) are overlaps with mean gap 0.39 s; removing them
drops the ratio to 1.33 (D 0.40). The residual is the co-activity envelope
confound exp 08's surrogates exist to remove, under which alternation and
latency are not adjudicated. So: overlap restated plus an unadjudicated
remainder, consistent with chorusing; not evidence for turn-taking. Same-corpus, opposite-sign in appearance,
reconciled by the anatomical floor — exactly the "read the mechanism"
convention in CLAUDE.md.

Action (DONE 2026-09-08, paragraph under its own review pass): Bond added to
§6.1 alongside Assayag/WhaleLM as the third predictability/latency claim that
exp 08 reconciles, cite the matching pair counts, state that his statistic
carries no null. Tone: he is an independent single author who released
MIT code and pre-empted the p-value criticism himself; cite accordingly.

## Other genuinely new items

- Cook, Flem, Madsen, Ravignani, … Jadoul, … King. "Marine mammals as models
  for charting the evolution of social vocal rhythm." *BMC Biology* 24:175,
  2026-07-04, open access. Perspective, no data, no nulls. Mandatory
  background citation for the exchange-timing framing.
- Earth Species Project `alp-data` (MIT, pushed 2026-09-08): one Python loader
  over 35+ bioacoustic datasets incl. full Watkins, DCLDE-2026 orca
  annotations, dolphin click corpora, BEANS/BEANS-Zero, AudioSet, Xeno-canto,
  with per-dataset license metadata. Collapses most of the CLAUDE.md dataset
  shortlist. `BEANS-Next` (HF, CC-BY-NC-SA, tagged neurips2026) is the BEANS
  successor if exp 3 is ever revived.
- arXiv 2607.22458 (2026-07-24): phylogenetic signal in audio-foundation-model
  embeddings, Mantel tests over 32 Watkins species with a PCA
  dimension-matched control and partial Mantel on dominant frequency. A
  ready-made control design for any embedding-transfer arm.
- WhAM repo: no commits since 2026-03-10, no releases, Zenodo unchanged.
  Two unmerged outside PRs (#5 README paths 2026-08-17; #6 `wam`→`wham`
  import bug 2026-08-18) confirm the broken imports are upstream, not local.
- Coda-detector: unchanged, still MATLAB, still no LICENSE file in the repo.
- DolphinGemma: still not released. Google's Aug-2026 Gemma post says
  "stay tuned"; HF hits named "dolphingemma" are unrelated community finetunes.
- DCLDE 2026 did not happen; moved to 2027, Ithaca NY. Orca dataset released
  regardless (NCEI 10.25921/15ey-mh50). No sperm whale task.
- NeurIPS 2026 (workshops announced 2026-08-10): no animal-communication
  workshop this year.
- `orrp/DSWP` on HF unchanged since 2026-01-21; no DSWP, CETI, Mediterranean,
  Galápagos or Caribbean coda release in the window.
- CETI institutional: two press items (Gruber & Earle commentary, Mongabay
  2026-07-06; shipping-noise coverage 2026-07-22, paper already in synthesis).
  No data-policy statement, no annotation-release statement found.

## Norms around independent reanalysis (the user's tone question)

No formal data-use condition exists on the Sharma release (GitHub
`pratyushasharma/sw-combinatoriality`, Zenodo 10.5281/zenodo.10817697). The
two independent reanalyses now public (Sinha & Chavan; Bond) show no sign of
pre-contact with CETI/DSWP; both *acknowledge* DSWP and the release authors.
Acknowledgement, measured claims and a courtesy heads-up at preprint time
remain the operative norm, exactly as the synthesis's engagement protocol
already states. Nothing in the window changes that protocol or its sequencing
rule (preprint before any author email).

## Watch list carried forward

DolphinGemma weights · Sinha & Chavan v3/code · Beguš cross-equipment
replication · Hersh categorical-rhythm manuscript · WhAM PRs #5/#6 merge ·
Bond v2 or journal submission.
