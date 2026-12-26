import React from 'react';
import { ArrowLeft, ArrowRight, X } from 'lucide-react';
import { ScenarioParams, WorkspaceTab } from '../model/types';

export interface TourStepDef {
  index: number;
  label: string;
  title: string;
  narrative: string;
  targetTab: WorkspaceTab;
  targetMonth?: number;
  patchParams: Partial<ScenarioParams>;
}

export const GUIDED_TOUR_STEPS: TourStepDef[] = [
  {
    index: 0,
    label: 'Step 1 of 3 · Hypothesis H1',
    title: 'Hidden Usable Scarcity Gap Under Compound Drought + Heatwave',
    narrative:
      'In the Indus Basin under −58% low-flow deficit and +4.2 °C warming, conventional physical scarcity (PSI) misses salinity and thermal pathogen surges that cut treatability η, inflating Usable Water Scarcity (UWSI) by well over 30%.',
    targetTab: 'cascade',
    targetMonth: 12,
    patchParams: {
      basinId: 'BAS_INDUS',
      lowFlowDeficitPct: 58,
      heatwaveDeltaC: 4.2,
      drySpellDays: 88,
      firstFlushRunoffMm: 46,
      treatmentTier: 'basic',
      riparianShare: 0.14,
      warmingScenario: 'ssp20',
      velocityMode: 'leopold',
    },
  },
  {
    index: 1,
    label: 'Step 2 of 3 · Hypothesis H2',
    title: 'Post-Drought First-Flush Amplification & Non-Additive Health Shocks',
    narrative:
      'Extending the antecedent dry spell to 104 days accumulates terrestrial nitrates and pathogens. When the month-14 re-wetting storm arrives, nonlinear wash-off triggers an interactive compound elasticity (∑β₃) that exceeds the sum of isolated shocks.',
    targetTab: 'econometrics',
    targetMonth: 14,
    patchParams: {
      basinId: 'BAS_INDUS',
      lowFlowDeficitPct: 48,
      heatwaveDeltaC: 3.0,
      drySpellDays: 104,
      firstFlushRunoffMm: 76,
      treatmentTier: 'basic',
      riparianShare: 0.14,
      warmingScenario: 'ssp20',
    },
  },
  {
    index: 2,
    label: 'Step 3 of 3 · Hypothesis H3',
    title: 'Riparian Wetland Restoration & Advanced Treatment Tail Compression',
    narrative:
      'Restoring upstream riparian buffers to 68% and upgrading to Advanced municipal treatment cuts compound morbidity elasticity by more than 2× and stretches the joint 98th-percentile AND-return period by compressing upper-tail dependence λ_U.',
    targetTab: 'copulas',
    targetMonth: 14,
    patchParams: {
      basinId: 'BAS_INDUS',
      treatmentTier: 'advanced',
      riparianShare: 0.68,
      warmingScenario: 'ssp20',
    },
  },
];

interface GuidedTourBarProps {
  stepIndex: number;
  onSelectStep: (idx: number) => void;
  onClose: () => void;
}

export const GuidedTourBar: React.FC<GuidedTourBarProps> = ({
  stepIndex,
  onSelectStep,
  onClose,
}) => {
  const step = GUIDED_TOUR_STEPS[stepIndex] ?? GUIDED_TOUR_STEPS[0];

  return (
    <div className="bg-[var(--bg-elevated)] border-b border-[var(--border-hairline)] px-6 py-3.5">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="max-w-3xl">
          <div className="text-[11px] font-mono font-semibold uppercase tracking-[0.12em] text-[var(--accent-red)]">
            {step.label}
          </div>
          <div className="mt-0.5 font-serif text-sm sm:text-base font-semibold text-[var(--text-primary)]">
            {step.title}
          </div>
          <p className="mt-1 text-xs text-[var(--text-secondary)] leading-relaxed">
            {step.narrative}
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0 self-center">
          <button
            type="button"
            disabled={stepIndex === 0}
            onClick={() => onSelectStep(Math.max(0, stepIndex - 1))}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-[var(--text-primary)] bg-[var(--bg-surface)] hover:bg-[var(--bg-inset)] border border-[var(--border-hairline)] rounded-xs transition-colors disabled:opacity-40 whitespace-nowrap"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            Previous
          </button>

          {stepIndex < GUIDED_TOUR_STEPS.length - 1 ? (
            <button
              type="button"
              onClick={() => onSelectStep(stepIndex + 1)}
              className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium text-white bg-[var(--accent-red)] hover:bg-[var(--accent-red-hover)] rounded-xs transition-colors whitespace-nowrap"
            >
              Next Step
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          ) : (
            <button
              type="button"
              onClick={onClose}
              className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium text-white bg-[var(--accent-red)] hover:bg-[var(--accent-red-hover)] rounded-xs transition-colors whitespace-nowrap"
            >
              Finish Tour
            </button>
          )}

          <button
            type="button"
            onClick={onClose}
            aria-label="Close guided tour"
            className="p-1.5 text-[var(--text-muted)] hover:text-[var(--text-primary)] transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>
    </div>
  );
};
