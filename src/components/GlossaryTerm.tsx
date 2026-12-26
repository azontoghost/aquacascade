import React, { useEffect, useState } from 'react';

export type GlossaryKey =
  | 'uwsi'
  | 'psi'
  | 'eta'
  | 'tau'
  | 'leopold'
  | 'conley'
  | 'river_conley'
  | 'beta3'
  | 'lambda_u'
  | 't_and'
  | 'brms'
  | 'placebo';

const GLOSSARY: Record<GlossaryKey, { title: string; formula: string; desc: string }> = {
  uwsi: {
    title: 'Usable Water Scarcity Index (UWSI)',
    formula: 'UWSI = W / (Q · η)',
    desc: 'Effective scarcity after discounting physical discharge Q by potable treatability η across TDS, nitrate, and pathogen thresholds.',
  },
  psi: {
    title: 'Physical Scarcity Index (PSI)',
    formula: 'PSI = W / Q',
    desc: 'Conventional withdrawal-to-discharge ratio ignoring water quality degradation and treatment plant capacity ceilings.',
  },
  eta: {
    title: 'Potable Treatability Factor (η)',
    formula: 'η = ∏ [1 + exp(κ_k · (C_k − C_crit,k))]⁻¹',
    desc: 'Fraction of river flow treatable to potable standards by the local municipal tier (Basic, Conventional, or Advanced).',
  },
  tau: {
    title: 'Reach Hydraulic Travel Time (τ)',
    formula: 'τ = L_e / (v_eff · 86400)  [days]',
    desc: 'Advection residence time governing first-order Arrhenius reaction decay k(T) = λ₂₀ · θ^(T−20) along reach length L_e.',
  },
  leopold: {
    title: 'Leopold–Maddock Velocity Scaling',
    formula: 'v_eff = v₀ · (Q / Q₀)^0.26',
    desc: 'Hydraulic geometry law where low-flow droughts slow river velocity, lengthening residence time τ and thermal heating.',
  },
  conley: {
    title: 'Euclidean Conley Spatial-Temporal HAC',
    formula: 'Bartlett kernel: 150 km spatial · 3 mo lag',
    desc: 'Nonparametric variance estimator robust to cross-reach spatial correlation and serial autocorrelation in panel residuals.',
  },
  river_conley: {
    title: 'River-Network Directional Conley HAC',
    formula: 'Hydrologic flow-path kernel (upstream → downstream)',
    desc: 'Extends Conley HAC along directed hydrological distance to account for downstream advection covariance across connected reaches.',
  },
  beta3: {
    title: 'Cumulative Compound Interaction (∑β₃)',
    formula: '∑_{ℓ=0}^L β_{3,ℓ} · (LowFlow_{t−ℓ} × QualSpike_{t−ℓ})',
    desc: 'Excess non-additive health or outage impact generated when low-flow deficits and water quality spikes co-occur.',
  },
  lambda_u: {
    title: 'Upper-Tail Dependence Coefficient (λ_U)',
    formula: 'λ_U = lim_{u→1} P(F₂ > u | F₁ > u) = 2 − 2^(1/θ)',
    desc: 'Probability of extreme quality collapse given an extreme low-flow event; compressed by upstream riparian wetland restoration.',
  },
  t_and: {
    title: 'Joint AND-Return Period (T_AND)',
    formula: 'T_AND = μ_T / [1 − u₁ − u₂ + C(u₁, u₂)]  [yr]',
    desc: 'Expected recurrence interval of simultaneous low-flow and quality exceedances under monthly inter-arrival μ_T = 1/12 yr.',
  },
  brms: {
    title: 'Hierarchical Bayesian Partial Pooling (brms)',
    formula: 'β_raw | se(SE_conley) ~ tier + riparian_z + (1 | basin)',
    desc: 'Shrinks noisy basin-level Stata Conley-HAC estimates toward treatment-tier hyper-means while propagating full uncertainty.',
  },
  placebo: {
    title: 'Upstream Falsification Placebo Test',
    formula: 'Y_headwater ~ β_placebo · (LowFlow × QualSpike)_downstream',
    desc: 'Causal validity check verifying that downstream urban/intake quality collapses do not predict upstream headwater morbidity (p > 0.10).',
  },
};

interface GlossaryTermProps {
  term: GlossaryKey;
  children: React.ReactNode;
  /** Set true when rendered inside a pure-white EditorialFigure plate */
  onLightPaper?: boolean;
}

export const GlossaryTerm: React.FC<GlossaryTermProps> = ({
  term,
  children,
  onLightPaper = false,
}) => {
  const [open, setOpen] = useState(false);
  const entry = GLOSSARY[term];

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open]);

  return (
    <span
      className="relative inline-block"
      onMouseEnter={() => setOpen(true)}
      onMouseLeave={() => setOpen(false)}
    >
      <button
        type="button"
        aria-expanded={open}
        onFocus={() => setOpen(true)}
        onBlur={() => setOpen(false)}
        onClick={() => setOpen((v) => !v)}
        className={`underline decoration-dotted underline-offset-2 cursor-help font-inherit text-inherit focus:outline-none ${
          onLightPaper
            ? 'decoration-[#9a7332] hover:text-[#1d4e89]'
            : 'decoration-[var(--accent-red)] hover:text-[var(--accent-red)]'
        }`}
      >
        {children}
      </button>
      {open && (
        <span
          role="tooltip"
          className="absolute z-50 left-0 sm:left-1/2 sm:-translate-x-1/2 bottom-full mb-2 w-72 max-w-[min(18rem,calc(100vw-2rem))] p-3 rounded-xs bg-[#0f172a] text-[#f8fafc] border border-[#b08d57]/70 shadow-lg text-left pointer-events-none block"
        >
          <span className="block text-[11px] font-sans font-semibold text-[#e5cca3]">
            {entry.title}
          </span>
          <span className="block mt-1 font-mono text-[10.5px] text-[#ffffff] bg-white/10 px-1.5 py-0.5 rounded-xs">
            {entry.formula}
          </span>
          <span className="block mt-1.5 text-[11px] leading-snug text-[#cbd5e1] font-normal">
            {entry.desc}
          </span>
        </span>
      )}
    </span>
  );
};
