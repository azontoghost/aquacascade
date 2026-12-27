# AquaCascade

[![DOI](https://zenodo.org/badge/DOI/10.5281/zenodo.25672310.svg)](https://doi.org/10.5281/zenodo.25672310)

**Compound Quantity–Quality Cascades Multiply Usable Water Scarcity and Health Burdens Across Global River Networks**

AquaCascade is an interactive scientific workbench coupling three analytical layers across 22 global river basins (plus custom basin CSV ingestion):

1. **Advection–Reaction River Network Engine:** Mass-conserving directed acyclic graph (DAG) routing with Leopold–Maddock discharge-dependent velocity, reservoir residence-time buffering, hemisphere-aware seasonal phasing, multi-constituent decay (TDS, nitrate, pathogen), and logistic treatment-tier treatability ($\eta$) to quantify Physical Water Scarcity (PSI) versus Usable Water Scarcity (UWSI).
2. **Distributed-Lag Health Econometrics:** Pre-estimated basin panel and illustrative parametric distributed-lag models with Two-Way Cluster, Euclidean Conley HAC, and River-Network Directional Conley HAC standard errors, plus an upstream falsification placebo OLS regression and infrastructure/riparian heterogeneity matrix.
3. **Multivariate EVT Copula & 3D C-Vine Analysis:** Bivariate Archimedean tail-dependence models (Gumbel, Clayton, Frank, Joe) and a 3-variable C-vine conditional slice (Low-Flow × Quality Spike | Water Temperature quantile) with joint return-period compression and Equal Earth global risk mapping.

---

## Local Setup & Verification

**Prerequisites:** Node.js >= 20

```bash
npm install
npm run dev       # Start local dev server on http://localhost:3000
npm run lint      # TypeScript typecheck (tsc --noEmit)
npm test          # Run automated Vitest physics & econometrics suite
npm run build     # Build production bundle to dist/
```

---

## Author & Attribution

- **Author:** Samuel Asumadu Sarkodie (Corresponding Author)
- **Affiliation:** El99Link Research and Technologies LTD, Kumasi, Ghana
- **Email:** asumadusarkodiesamuel@yahoo.com
- **ORCID:** [https://orcid.org/0000-0001-5035-5983](https://orcid.org/0000-0001-5035-5983)

---

## Licensing & IP Policy

- **Workbench & Modeling Engine:** Dual-licensed under `AGPL-3.0-or-later` and the **El99Link Commercial Enterprise License** (see `LICENSE` and `COMMERCIAL-LICENSE.md`).
- **Harmonized Datasets & Exported Contract Tables:** Licensed under `CC BY-NC 4.0` (Attribution–NonCommercial). Commercial deployments require a Commercial Data License from El99Link Research and Technologies LTD.

## Citation

```bibtex
@software{sarkodie2026aquacascade,
  author       = {Sarkodie, Samuel Asumadu},
  title        = {AquaCascade: Compound Quantity--Quality Water Scarcity Workbench},
  year         = {2026},
  version      = {2.0.1},
  doi          = {10.5281/zenodo.25672310},
  url          = {https://doi.org/10.5281/zenodo.25672310},
  organization = {El99Link Research and Technologies LTD},
  address      = {Kumasi, Ghana},
  license      = {AGPL-3.0-or-later}
}
```
