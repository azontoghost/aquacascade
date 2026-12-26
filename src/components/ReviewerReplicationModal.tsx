import React from 'react';
import { FlaskConical, Play, X } from 'lucide-react';
import { CopulaFamily, ScenarioParams, WorkspaceTab } from '../model/types';

export interface ReplicationPreset {
  id: string;
  figureLabel: string;
  title: string;
  description: string;
  tab: WorkspaceTab;
  month?: number;
  copulaFamily?: CopulaFamily;
  patchParams: Partial<ScenarioParams>;
}

export const PAPER_REPLICATION_PRESETS: ReplicationPreset[] = [
  {
    id: 'fig1',
    figureLabel: 'Figure 1 · Global Risk & Archetypes',
    title: 'Equal Earth Global Basin Compound Risk (+2.0 °C)',
    description: 'Reproduces the 20-basin Equal Earth compound burden map and joint return-period compression at the 98th percentile.',
    tab: 'copulas',
    copulaFamily: 'gumbel',
    patchParams: { basinId: 'BAS_INDUS', warmingScenario: 'ssp20', lowFlowDeficitPct: 48, heatwaveDeltaC: 3.0 },
  },
  {
    id: 'fig2',
    figureLabel: 'Figure 2 · Unsteady ADR & WTP/DBP Tradeoff',
    title: 'Indus Basin First-Flush & THM/HAA Exceedance',
    description: 'Reproduces post-drought benthic resuspension, treatability collapse, and chlorination DBP exceedance in month 14.',
    tab: 'cascade',
    month: 14,
    patchParams: { basinId: 'BAS_INDUS', lowFlowDeficitPct: 58, heatwaveDeltaC: 4.2, drySpellDays: 88, firstFlushRunoffMm: 68, treatmentTier: 'basic', warmingScenario: 'ssp20' },
  },
  {
    id: 'fig3',
    figureLabel: 'Figure 3 · Event-Study & Conley HAC',
    title: 'Volta Basin Leads/Lags & Upstream Placebo Check',
    description: 'Reproduces parallel pre-trends (l = -6..-1), dynamic distributed lags (l = 0..6), and River-Network Conley HAC intervals.',
    tab: 'econometrics',
    patchParams: { basinId: 'BAS_VOLTA', treatmentTier: 'basic', riparianShare: 0.38, warmingScenario: 'historical' },
  },
  {
    id: 'fig4',
    figureLabel: 'Figure 4 · 4D R-Vine & Copula GoF',
    title: 'Ganges Monsoon Delta Tail-Dependence Surface',
    description: 'Reproduces the 4D R-Vine conditional dependence slice (F3 = 90th, F4 = 85th) and formal AIC/BIC/CvM comparison.',
    tab: 'copulas',
    copulaFamily: 'bb7',
    patchParams: { basinId: 'BAS_GANGES', warmingScenario: 'ssp30', riparianShare: 0.24 },
  },
  {
    id: 'fig5_6',
    figureLabel: 'Figures 5–6 · Sobol Sensitivity & Frontier',
    title: 'Nile Basin Sobol Decomposition & Pareto Frontier',
    description: 'Reproduces variance-based Sobol first-order vs. total-order indices and the 9-point treatment × riparian frontier.',
    tab: 'cascade',
    month: 12,
    patchParams: { basinId: 'BAS_NILE', lowFlowDeficitPct: 52, heatwaveDeltaC: 3.5, treatmentTier: 'conventional', riparianShare: 0.14, warmingScenario: 'ssp20' },
  },
];

interface ReviewerReplicationModalProps {
  isOpen: boolean;
  onClose: () => void;
  onApplyReplication: (preset: ReplicationPreset) => void;
}

export const ReviewerReplicationModal: React.FC<ReviewerReplicationModalProps> = ({
  isOpen,
  onClose,
  onApplyReplication,
}) => {
  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 bg-black/60 backdrop-blur-[1px] flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Manuscript Figure Replication"
    >
      <div className="bg-[var(--bg-surface)] text-[var(--text-primary)] border border-[var(--border-hairline)] rounded-sm max-w-2xl w-full p-6 shadow-2xl max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between gap-4 pb-3 border-b border-[var(--border-hairline)]">
          <div className="flex items-center gap-2">
            <FlaskConical className="w-4 h-4 text-[var(--accent-red)]" />
            <h2 className="font-serif text-lg font-bold">Reviewer Replication Mode (Manuscript Figures)</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close replication modal"
            className="p-1.5 text-[var(--text-secondary)] hover:text-[var(--text-primary)] rounded-xs"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <p className="mt-3 text-xs text-[var(--text-secondary)] leading-relaxed">
          Select any manuscript figure below to snap all hydrodynamic forcing sliders, treatment tiers, warming pathways, and analytical tabs to the exact configuration reported in the companion <em>Water Research</em> study.
        </p>

        <div className="mt-4 space-y-2.5">
          {PAPER_REPLICATION_PRESETS.map((preset) => (
            <div
              key={preset.id}
              className="p-3.5 bg-[var(--bg-elevated)] border border-[var(--border-hairline)] rounded-xs flex flex-col sm:flex-row sm:items-center justify-between gap-3"
            >
              <div>
                <div className="text-[11px] font-mono font-semibold text-[var(--accent-red)] uppercase tracking-wider">
                  {preset.figureLabel}
                </div>
                <div className="font-serif text-sm font-bold text-[var(--text-primary)] mt-0.5">
                  {preset.title}
                </div>
                <div className="text-xs text-[var(--text-secondary)] mt-1">
                  {preset.description}
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  onApplyReplication(preset);
                  onClose();
                }}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-white bg-[var(--accent-red)] hover:bg-[var(--accent-red-hover)] rounded-xs transition-colors shrink-0 self-start sm:self-center"
              >
                <Play className="w-3 h-3" />
                Reproduce
              </button>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
