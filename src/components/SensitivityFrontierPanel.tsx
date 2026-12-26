import React, { useMemo } from 'react';
import { computePolicyFrontier, computeSensitivityTornado } from '../model/cascadeEngine';
import { BasinProfile, ScenarioParams } from '../model/types';
import { EDITORIAL_PALETTE } from '../utils/editorialPalette';
import { EditorialFigure } from './EditorialFigure';

interface SensitivityFrontierPanelProps {
  params: ScenarioParams;
  customBasins: BasinProfile[];
  basinName: string;
}

export const SensitivityFrontierPanel: React.FC<SensitivityFrontierPanelProps> = ({
  params,
  customBasins,
  basinName,
}) => {
  const drivers = useMemo(
    () => computeSensitivityTornado(params, customBasins),
    [params, customBasins]
  );

  const frontier = useMemo(
    () => computePolicyFrontier(params, customBasins),
    [params, customBasins]
  );

  const maxUwsiRange = useMemo(() => {
    const vals = drivers.flatMap((d) => [d.lowUwsi, d.highUwsi, d.baselineUwsi]);
    return {
      min: Math.max(0, Math.min(...vals) * 0.9),
      max: Math.max(...vals, 0.5) * 1.08,
    };
  }, [drivers]);

  const baseLine = drivers[0]?.baselineUwsi ?? 0.5;
  const toBarX = (v: number) => {
    const span = Math.max(0.05, maxUwsiRange.max - maxUwsiRange.min);
    return 185 + ((v - maxUwsiRange.min) / span) * 290;
  };
  const baseX = toBarX(baseLine);

  const maxCost = Math.max(...frontier.map((p) => p.costIndex), 7);
  const maxRed = Math.max(...frontier.map((p) => p.compoundBurdenReductionPct), 80);

  return (
    <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
      <EditorialFigure
        kicker="AQUACASCADE · SENSITIVITY SWEEP"
        title={`Tornado Sensitivity of Peak Usable Scarcity — ${basinName}`}
        subtitle="One-at-a-time parameter perturbations around the active scenario showing which physical or land-use driver dominates UWSI."
        sourceNote="AquaCascade Sensitivity Engine · Active Scenario Sweep"
        methodNote="Metric: Peak Outlet UWSI (24-mo)"
      >
        <svg
          viewBox="0 0 520 265"
          className="w-full h-auto select-none"
          role="img"
          aria-label="Tornado sensitivity chart of usable water scarcity drivers"
        >
          <line
            x1={baseX}
            y1={24}
            x2={baseX}
            y2={232}
            stroke={EDITORIAL_PALETTE.obsidian}
            strokeWidth={1.2}
            strokeDasharray="3 3"
          />
          <text
            x={baseX}
            y={16}
            textAnchor="middle"
            className="font-mono text-[10px]"
            fill={EDITORIAL_PALETTE.obsidian}
          >
            Baseline {baseLine.toFixed(2)}
          </text>

          {drivers.map((d, idx) => {
            const y = 34 + idx * 32;
            const xLow = toBarX(Math.min(d.lowUwsi, baseLine));
            const xHigh = toBarX(Math.max(d.highUwsi, baseLine));
            const leftW = Math.max(2, baseX - xLow);
            const rightW = Math.max(2, xHigh - baseX);

            return (
              <g key={d.id}>
                <text
                  x={176}
                  y={y + 12}
                  textAnchor="end"
                  fontSize={11}
                  fontWeight={600}
                  fill={EDITORIAL_PALETTE.obsidian}
                >
                  {d.label}
                </text>
                <text
                  x={176}
                  y={y + 23}
                  textAnchor="end"
                  fontSize={9.5}
                  className="font-mono"
                  fill={EDITORIAL_PALETTE.footerSlate}
                >
                  {d.perturbationLabel}
                </text>

                <rect
                  x={xLow}
                  y={y + 3}
                  width={leftW}
                  height={16}
                  fill={EDITORIAL_PALETTE.emeraldTeal}
                  opacity={0.85}
                  rx={1.5}
                />
                <rect
                  x={baseX}
                  y={y + 3}
                  width={rightW}
                  height={16}
                  fill={EDITORIAL_PALETTE.imperialClaret}
                  opacity={0.85}
                  rx={1.5}
                />
                <text
                  x={Math.min(508, xHigh + 6)}
                  y={y + 15}
                  fontSize={10}
                  className="font-mono"
                  fill={EDITORIAL_PALETTE.subtitleSlate}
                >
                  Δ {d.swing.toFixed(2)}
                </text>
              </g>
            );
          })}

          <g transform="translate(185, 246)">
            <rect x={0} y={0} width={10} height={10} fill={EDITORIAL_PALETTE.emeraldTeal} />
            <text x={15} y={9} fontSize={10} fill={EDITORIAL_PALETTE.subtitleSlate}>
              Favorable perturbation
            </text>
            <rect x={145} y={0} width={10} height={10} fill={EDITORIAL_PALETTE.imperialClaret} />
            <text x={160} y={9} fontSize={10} fill={EDITORIAL_PALETTE.subtitleSlate}>
              Adverse perturbation
            </text>
          </g>
        </svg>
      </EditorialFigure>

      <EditorialFigure
        kicker="AQUACASCADE · ADAPTATION FRONTIER"
        title="Treatment Infrastructure vs. Riparian Restoration Frontier"
        subtitle="Compares 9 combinations of treatment tier and riparian forest buffer against an indicative capital/operating cost index."
        sourceNote="AquaCascade Policy Frontier · Pareto-Optimal Combinations Highlighted"
        methodNote="9 Tier × Riparian Combinations"
      >
        <svg
          viewBox="0 0 520 265"
          className="w-full h-auto select-none"
          role="img"
          aria-label="Policy cost effectiveness frontier comparing treatment tiers and riparian restoration"
        >
          {/* Axes */}
          <line x1={58} y1={24} x2={58} y2={216} stroke={EDITORIAL_PALETTE.axisSpine} strokeWidth={1} />
          <line x1={58} y1={216} x2={492} y2={216} stroke={EDITORIAL_PALETTE.axisSpine} strokeWidth={1} />

          {[0, 25, 50, 75].map((pct) => {
            const y = 216 - (pct / Math.max(80, maxRed)) * 180;
            return (
              <g key={pct}>
                <line x1={58} y1={y} x2={492} y2={y} stroke={EDITORIAL_PALETTE.gridline} strokeWidth={0.8} />
                <text x={50} y={y + 4} textAnchor="end" fontSize={10} className="font-mono" fill={EDITORIAL_PALETTE.footerSlate}>
                  {pct}%
                </text>
              </g>
            );
          })}

          <text x={275} y={248} textAnchor="middle" fontSize={10.5} fill={EDITORIAL_PALETTE.subtitleSlate}>
            Relative Implementation Cost Index (Treatment Tier + Riparian Restoration)
          </text>
          <text
            x={16}
            y={120}
            textAnchor="middle"
            fontSize={10.5}
            fill={EDITORIAL_PALETTE.subtitleSlate}
            transform="rotate(-90 16 120)"
          >
            Burden Reduction (%)
          </text>

          {/* Pareto Frontier Polyline */}
          {(() => {
            const paretoPts = frontier
              .filter((p) => p.paretoOptimal)
              .map((p) => {
                const cx = 74 + (p.costIndex / maxCost) * 396;
                const cy = 216 - (p.compoundBurdenReductionPct / Math.max(80, maxRed)) * 180;
                return `${cx.toFixed(1)},${cy.toFixed(1)}`;
              })
              .join(' ');
            return paretoPts ? (
              <polyline
                points={paretoPts}
                fill="none"
                stroke={EDITORIAL_PALETTE.prussianBlue}
                strokeWidth={1.8}
                strokeDasharray="4 3"
              />
            ) : null;
          })()}

          {frontier.map((p, idx) => {
            const cx = 74 + (p.costIndex / maxCost) * 396;
            const cy = 216 - (p.compoundBurdenReductionPct / Math.max(80, maxRed)) * 180;
            const color =
              p.treatmentTier === 'basic'
                ? EDITORIAL_PALETTE.terracotta
                : p.treatmentTier === 'conventional'
                  ? EDITORIAL_PALETTE.burnishedGold
                  : EDITORIAL_PALETTE.emeraldTeal;
            const isCurrent =
              p.treatmentTier === params.treatmentTier &&
              Math.abs(p.riparianShare - params.riparianShare) < 0.14;
            const labelY = idx % 2 === 0 ? cy - 11 : cy + 16;

            return (
              <g key={p.id}>
                {p.paretoOptimal && (
                  <circle cx={cx} cy={cy} r={8.5} fill="none" stroke={EDITORIAL_PALETTE.prussianBlue} strokeWidth={1.3} />
                )}
                <circle
                  cx={cx}
                  cy={cy}
                  r={isCurrent ? 6.5 : 5}
                  fill={color}
                  stroke={EDITORIAL_PALETTE.canvasWhite}
                  strokeWidth={1.2}
                />
                <text
                  x={cx}
                  y={labelY}
                  textAnchor="middle"
                  fontSize={8.5}
                  className="font-mono"
                  fill={EDITORIAL_PALETTE.obsidian}
                >
                  {p.treatmentTier.slice(0, 3).toUpperCase()}·{Math.round(p.riparianShare * 100)}%
                </text>
              </g>
            );
          })}
        </svg>
      </EditorialFigure>
    </div>
  );
};
