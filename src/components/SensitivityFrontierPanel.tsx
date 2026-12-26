import React, { useMemo } from 'react';
import { computePolicyFrontier, computeSobolIndices } from '../model/cascadeEngine';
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
  const sobol = useMemo(
    () => computeSobolIndices(params, customBasins),
    [params, customBasins]
  );

  const frontier = useMemo(
    () => computePolicyFrontier(params, customBasins),
    [params, customBasins]
  );

  const maxST = Math.max(...sobol.map((s) => s.totalOrderSTi), 0.5);
  const maxCost = Math.max(...frontier.map((p) => p.costIndex), 7);
  const maxRed = Math.max(...frontier.map((p) => p.compoundBurdenReductionPct), 80);

  return (
    <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
      <EditorialFigure
        kicker="AQUACASCADE · SOBOL' GLOBAL SENSITIVITY"
        title={`Variance-Based Sobol' Decomposition (S_i vs. S_Ti) — ${basinName}`}
        subtitle="First-order direct variance share (S_i) stacked with nonlinear compound interaction variance (S_Ti − S_i) across six hydroclimatic and management drivers."
        sourceNote="AquaCascade Saltelli–Halton Variance Engine · Peak UWSI"
        methodNote="S_i (Direct) + (S_Ti − S_i) Interaction = Total-Order S_Ti"
      >
        <svg
          viewBox="0 0 520 265"
          className="w-full h-auto select-none"
          role="img"
          aria-label="Sobol global sensitivity stacked bar chart showing direct and interaction indices"
        >
          <line x1={182} y1={24} x2={182} y2={224} stroke={EDITORIAL_PALETTE.axisSpine} strokeWidth={1} />
          {[0, 0.25, 0.5, 0.75, 1.0].map((frac) => {
            const v = maxST * frac;
            const x = 182 + frac * 215;
            return (
              <g key={frac}>
                <line x1={x} y1={24} x2={x} y2={224} stroke={EDITORIAL_PALETTE.gridline} strokeWidth={0.7} />
                <text x={x} y={236} textAnchor="middle" fontSize={9.5} className="font-mono" fill={EDITORIAL_PALETTE.footerSlate}>
                  {v.toFixed(2)}
                </text>
              </g>
            );
          })}

          {sobol.map((s, idx) => {
            const y = 32 + idx * 31;
            const wDirect = Math.max(2, (s.firstOrderSi / maxST) * 215);
            const wInter = Math.max(0, (s.interactionIndex / maxST) * 215);

            return (
              <g key={s.id}>
                <text
                  x={174}
                  y={y + 14}
                  textAnchor="end"
                  fontSize={11}
                  fontWeight={600}
                  fill={EDITORIAL_PALETTE.obsidian}
                >
                  {s.label}
                </text>

                <rect
                  x={182}
                  y={y + 3}
                  width={wDirect}
                  height={16}
                  fill={EDITORIAL_PALETTE.prussianBlue}
                  rx={1.5}
                />
                <rect
                  x={182 + wDirect}
                  y={y + 3}
                  width={wInter}
                  height={16}
                  fill={EDITORIAL_PALETTE.imperialClaret}
                  opacity={0.88}
                  rx={1.5}
                />
                <text
                  x={182 + wDirect + wInter + 6}
                  y={y + 15}
                  fontSize={9.2}
                  className="font-mono"
                  fill={EDITORIAL_PALETTE.obsidian}
                >
                  {s.totalOrderSTi.toFixed(2)} ({s.interactionIndex.toFixed(2)} int)
                </text>
              </g>
            );
          })}

          <g transform="translate(182, 248)">
            <rect x={0} y={0} width={10} height={10} fill={EDITORIAL_PALETTE.prussianBlue} />
            <text x={15} y={9} fontSize={10} fill={EDITORIAL_PALETTE.subtitleSlate}>
              Direct effect (S_i)
            </text>
            <rect x={140} y={0} width={10} height={10} fill={EDITORIAL_PALETTE.imperialClaret} />
            <text x={155} y={9} fontSize={10} fill={EDITORIAL_PALETTE.subtitleSlate}>
              Compound interaction (S_Ti − S_i)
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
