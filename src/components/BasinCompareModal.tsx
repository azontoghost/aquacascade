import React, { useMemo, useState } from 'react';
import { ArrowLeftRight, X } from 'lucide-react';
import { GLOBAL_BASINS } from '../model/basins';
import {
  computeAndReturnPeriod,
  getEffectiveCopulaTheta,
  runCascadeSimulation,
  WARMING_PROFILES,
} from '../model/cascadeEngine';
import { BasinProfile, CopulaFamily, ScenarioParams, WarmingScenario } from '../model/types';

interface BasinCompareModalProps {
  isOpen: boolean;
  onClose: () => void;
  params: ScenarioParams;
  customBasins: BasinProfile[];
  copulaFamily: CopulaFamily;
}

export const BasinCompareModal: React.FC<BasinCompareModalProps> = ({
  isOpen,
  onClose,
  params,
  customBasins,
  copulaFamily,
}) => {
  const allBasins = useMemo(() => [...customBasins, ...GLOBAL_BASINS], [customBasins]);
  const [rightBasinId, setRightBasinId] = useState<string>('BAS_RHINE');
  const [rightWarming, setRightWarming] = useState<WarmingScenario>(params.warmingScenario);

  const leftSim = useMemo(
    () => runCascadeSimulation(params, customBasins),
    [params, customBasins]
  );

  const rightSim = useMemo(() => {
    const rb = allBasins.find((b) => b.basinId === rightBasinId) ?? allBasins[0];
    return runCascadeSimulation(
      {
        ...params,
        basinId: rb.basinId,
        treatmentTier: rb.defaultTreatmentTier,
        riparianShare: rb.defaultRiparianShare,
        warmingScenario: rightWarming,
      },
      customBasins
    );
  }, [allBasins, rightBasinId, rightWarming, params, customBasins]);

  if (!isOpen) return null;

  const extractStats = (sim: typeof leftSim) => {
    const peakUwsi = Math.max(...sim.outletSeries.map((p) => p.usableScarcityIdx));
    const peakPsi = Math.max(...sim.outletSeries.map((p) => p.physScarcityIdx));
    const minEta = Math.min(...sim.outletSeries.map((p) => p.treatabilityEta));
    const theta = getEffectiveCopulaTheta(
      sim.basin,
      sim.params.riparianShare,
      sim.params.warmingScenario
    );
    const rp = computeAndReturnPeriod(copulaFamily, 0.98, 0.98, theta, 1 / 12);
    return { peakUwsi, peakPsi, minEta, rp };
  };

  const L = extractStats(leftSim);
  const R = extractStats(rightSim);

  return (
    <div
      className="fixed inset-0 z-50 bg-black/60 backdrop-blur-[1px] flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Compare two river basins"
    >
      <div className="bg-[var(--bg-surface)] text-[var(--text-primary)] border border-[var(--border-hairline)] rounded-sm max-w-3xl w-full p-6 shadow-2xl max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between gap-4 pb-3 border-b border-[var(--border-hairline)]">
          <div className="flex items-center gap-2">
            <ArrowLeftRight className="w-4 h-4 text-[var(--accent-red)]" />
            <h2 className="font-serif text-lg font-bold">Side-by-Side Basin Comparison</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close comparison modal"
            className="p-1.5 text-[var(--text-secondary)] hover:text-[var(--text-primary)] rounded-xs"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="mt-4 grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="p-4 bg-[var(--bg-elevated)] border border-[var(--border-hairline)] rounded-xs">
            <div className="text-[11px] font-mono uppercase tracking-wider text-[var(--text-muted)]">
              Active Scenario (Left)
            </div>
            <div className="mt-1 font-serif text-base font-bold">{leftSim.basin.name}</div>
            <div className="text-xs text-[var(--text-secondary)]">
              {leftSim.basin.metroCity} · {WARMING_PROFILES[leftSim.params.warmingScenario].label}
            </div>
          </div>

          <div className="p-4 bg-[var(--bg-elevated)] border border-[var(--border-hairline)] rounded-xs space-y-2">
            <div className="text-[11px] font-mono uppercase tracking-wider text-[var(--text-muted)]">
              Comparison Target (Right)
            </div>
            <div className="grid grid-cols-2 gap-2">
              <select
                aria-label="Comparison basin"
                value={rightBasinId}
                onChange={(e) => setRightBasinId(e.target.value)}
                className="px-2 py-1.5 text-xs bg-[var(--bg-surface)] border border-[var(--border-hairline)] rounded-xs"
              >
                {allBasins.map((b) => (
                  <option key={b.basinId} value={b.basinId}>
                    {b.name}
                  </option>
                ))}
              </select>
              <select
                aria-label="Comparison warming level"
                value={rightWarming}
                onChange={(e) => setRightWarming(e.target.value as WarmingScenario)}
                className="px-2 py-1.5 text-xs bg-[var(--bg-surface)] border border-[var(--border-hairline)] rounded-xs"
              >
                {(['historical', 'ssp15', 'ssp20', 'ssp30'] as WarmingScenario[]).map((w) => (
                  <option key={w} value={w}>
                    {WARMING_PROFILES[w].shortLabel}
                  </option>
                ))}
              </select>
            </div>
          </div>
        </div>

        <div className="mt-5 overflow-x-auto">
          <table className="w-full text-xs border-collapse">
            <thead>
              <tr className="border-b border-[var(--border-hairline)] text-[var(--text-muted)] font-mono">
                <th className="py-2 text-left">Metric</th>
                <th className="py-2 text-right">{leftSim.basin.name}</th>
                <th className="py-2 text-right">{rightSim.basin.name}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border-subtle)] tabular-nums">
              <tr>
                <td className="py-2.5 font-medium">Basin Population</td>
                <td className="py-2.5 text-right font-mono">{leftSim.basin.populationMillions.toFixed(1)}M</td>
                <td className="py-2.5 text-right font-mono">{rightSim.basin.populationMillions.toFixed(1)}M</td>
              </tr>
              <tr>
                <td className="py-2.5 font-medium">Peak Physical Scarcity (PSI)</td>
                <td className="py-2.5 text-right font-mono">{L.peakPsi.toFixed(2)}</td>
                <td className="py-2.5 text-right font-mono">{R.peakPsi.toFixed(2)}</td>
              </tr>
              <tr>
                <td className="py-2.5 font-medium">Peak Usable Scarcity (UWSI)</td>
                <td className="py-2.5 text-right font-mono font-semibold text-[var(--accent-red)]">{L.peakUwsi.toFixed(2)}</td>
                <td className="py-2.5 text-right font-mono font-semibold text-[var(--accent-red)]">{R.peakUwsi.toFixed(2)}</td>
              </tr>
              <tr>
                <td className="py-2.5 font-medium">Hidden Scarcity Gap (H1)</td>
                <td className="py-2.5 text-right font-mono">+{leftSim.hypotheses.h1UnderestimationPct.toFixed(0)}%</td>
                <td className="py-2.5 text-right font-mono">+{rightSim.hypotheses.h1UnderestimationPct.toFixed(0)}%</td>
              </tr>
              <tr>
                <td className="py-2.5 font-medium">Minimum Treatability (η)</td>
                <td className="py-2.5 text-right font-mono">{(L.minEta * 100).toFixed(0)}%</td>
                <td className="py-2.5 text-right font-mono">{(R.minEta * 100).toFixed(0)}%</td>
              </tr>
              <tr>
                <td className="py-2.5 font-medium">98th-Pct Joint Return Period</td>
                <td className="py-2.5 text-right font-mono">{L.rp.rpAndYr.toFixed(1)} yr (λ_U = {L.rp.lambdaU.toFixed(2)})</td>
                <td className="py-2.5 text-right font-mono">{R.rp.rpAndYr.toFixed(1)} yr (λ_U = {R.rp.lambdaU.toFixed(2)})</td>
              </tr>
              <tr>
                <td className="py-2.5 font-medium">Treatment Tier / Riparian Share</td>
                <td className="py-2.5 text-right font-mono">
                  {leftSim.params.treatmentTier} / {Math.round(leftSim.params.riparianShare * 100)}%
                </td>
                <td className="py-2.5 text-right font-mono">
                  {rightSim.params.treatmentTier} / {Math.round(rightSim.params.riparianShare * 100)}%
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
