import React, { useMemo, useRef, useState } from 'react';
import { Check, Copy } from 'lucide-react';
import { computeDistributedLagModel, computeEventStudy, WARMING_PROFILES } from '../model/cascadeEngine';
import { CascadeSimulationResult, EconometricsMode, OutcomeMetric, SeEstimator } from '../model/types';
import { EDITORIAL_PALETTE } from '../utils/editorialPalette';
import {
  downloadEditorialFigure300DpiPng,
  downloadSvgElement,
  generateEconometricsLatex,
} from '../utils/exporters';
import { EditorialFigure } from './EditorialFigure';
import { GlossaryTerm } from './GlossaryTerm';

interface EconometricsViewProps {
  sim: CascadeSimulationResult;
  econometricsMode: EconometricsMode;
  onChangeEconometricsMode: (mode: EconometricsMode) => void;
}

const OUTCOMES: Array<{ id: OutcomeMetric; label: string }> = [
  { id: 'diarrhea', label: 'Waterborne Burden Index' },
  { id: 'outages', label: 'Municipal Outages' },
  { id: 'labor', label: 'Lost Work Hours' },
];

const SE_OPTIONS: Array<{ id: SeEstimator; label: string; desc: string }> = [
  { id: 'river_conley', label: 'River-Network Conley', desc: 'Hydrologic directional Conley HAC (upstream → downstream)' },
  { id: 'conley', label: 'Euclidean Conley', desc: 'Bartlett spatial-temporal Conley HAC (150 km, 3 mo)' },
  { id: 'cluster', label: 'Two-Way Cluster', desc: 'Two-Way Clustered SE (Reach × Year-Month)' },
];

export const EconometricsView: React.FC<EconometricsViewProps> = ({
  sim,
  econometricsMode,
  onChangeEconometricsMode,
}) => {
  const [outcome, setOutcome] = useState<OutcomeMetric>('diarrhea');
  const [seEstimator, setSeEstimator] = useState<SeEstimator>('river_conley');
  const [maxLag, setMaxLag] = useState<2 | 6>(2);
  const [hoveredLag, setHoveredLag] = useState<number | null>(null);
  const [latexCopied, setLatexCopied] = useState(false);
  const irfSvgRef = useRef<SVGSVGElement | null>(null);

  const dlm = useMemo(
    () =>
      computeDistributedLagModel(
        sim.basin,
        sim.params.treatmentTier,
        sim.params.riparianShare,
        outcome,
        maxLag,
        econometricsMode,
        sim
      ),
    [sim, outcome, maxLag, econometricsMode]
  );

  const eventStudy = useMemo(
    () =>
      computeEventStudy(
        sim.basin,
        sim.params.treatmentTier,
        sim.params.riparianShare,
        outcome,
        econometricsMode
      ),
    [sim.basin, sim.params.treatmentTier, sim.params.riparianShare, outcome, econometricsMode]
  );

  const pickCompoundSe = (p: (typeof dlm.lags)[number]) =>
    seEstimator === 'river_conley'
      ? p.seCompoundRiverConley
      : seEstimator === 'conley'
        ? p.seCompoundConley
        : p.seCompoundCluster;

  const cumSe =
    seEstimator === 'river_conley'
      ? dlm.seCumCompoundRiverConley
      : seEstimator === 'conley'
        ? dlm.seCumCompoundConley
        : dlm.seCumCompoundCluster;

  const chartW = 860;
  const chartH = 300;
  const pad = { top: 28, right: 32, bottom: 42, left: 62 };
  const plotW = chartW - pad.left - pad.right;
  const plotH = chartH - pad.top - pad.bottom;

  const maxY = useMemo(() => {
    const peak = Math.max(
      ...dlm.lags.map((p) => {
        const se = pickCompoundSe(p);
        return Math.max(p.betaCompound + 1.96 * se, p.betaQual + 1.96 * p.seQualConley);
      }),
      0.5
    );
    return Math.ceil(peak * 1.15 * 4) / 4;
  }, [dlm, seEstimator]);

  const xScale = (lag: number) => pad.left + (lag / maxLag) * plotW;
  const yScale = (val: number) => pad.top + plotH - (Math.max(0, val) / maxY) * plotH;

  const buildPath = (vals: number[]) =>
    vals
      .map((v, i) => `${i === 0 ? 'M' : 'L'} ${xScale(i).toFixed(1)} ${yScale(v).toFixed(1)}`)
      .join(' ');

  const compoundCiPolygon = useMemo(() => {
    const upper = dlm.lags.map((p, i) => {
      const se = pickCompoundSe(p);
      return `${xScale(i).toFixed(1)},${yScale(p.betaCompound + 1.96 * se).toFixed(1)}`;
    });
    const lower = [...dlm.lags]
      .reverse()
      .map((p, revIdx) => {
        const i = maxLag - revIdx;
        const se = pickCompoundSe(p);
        return `${xScale(i).toFixed(1)},${yScale(Math.max(0, p.betaCompound - 1.96 * se)).toFixed(1)}`;
      });
    return [...upper, ...lower].join(' ');
  }, [dlm, seEstimator, maxY, maxLag]);

  const probeIdx = Math.min(maxLag, hoveredLag ?? 0);
  const probeLag = dlm.lags[probeIdx];
  const additiveTotal = dlm.cumLowFlow + dlm.cumQual;
  const synergySharePct = (dlm.cumCompound / Math.max(0.01, additiveTotal + dlm.cumCompound)) * 100;
  const activeSeMeta = SE_OPTIONS.find((s) => s.id === seEstimator) ?? SE_OPTIONS[0];
  const warmLabel = WARMING_PROFILES[sim.params.warmingScenario].shortLabel;

  const handleCopyLatex = async () => {
    const tex = generateEconometricsLatex(sim.basin.name, dlm.outcomeLabel, dlm.heterogeneity);
    try {
      await navigator.clipboard.writeText(tex);
      setLatexCopied(true);
      setTimeout(() => setLatexCopied(false), 1800);
    } catch {
      // Ignore clipboard rejection
    }
  };

  return (
    <div className="flex-1 min-w-0 flex flex-col">
      {/* Top 4-Column Metric Strip (Workspace Shell Theme) */}
      <div className="grid grid-cols-2 xl:grid-cols-4 border-b border-[var(--border-hairline)] bg-[var(--bg-surface)]">
        <div className="p-4 border-r border-b xl:border-b-0 border-[var(--border-hairline)]">
          <div className="text-xs font-medium text-[var(--text-secondary)]">Cumulative Low-Flow (∑β₁)</div>
          <div className="mt-1 flex items-baseline gap-1.5">
            <span className="text-2xl font-mono tabular-nums font-semibold text-[var(--text-primary)]">
              +{dlm.cumLowFlow.toFixed(2)}
            </span>
          </div>
          <div className="mt-1 text-xs text-[var(--text-muted)]">{dlm.outcomeUnit}</div>
        </div>

        <div className="p-4 xl:border-r border-b xl:border-b-0 border-[var(--border-hairline)]">
          <div className="text-xs font-medium text-[var(--text-secondary)]">Cumulative Quality Spike (∑β₂)</div>
          <div className="mt-1 flex items-baseline gap-1.5">
            <span className="text-2xl font-mono tabular-nums font-semibold text-[var(--text-primary)]">
              +{dlm.cumQual.toFixed(2)}
            </span>
          </div>
          <div className="mt-1 text-xs text-[var(--text-muted)]">{dlm.outcomeUnit}</div>
        </div>

        <div className="p-4 border-r border-[var(--border-hairline)]">
          <div className="text-xs font-medium text-[var(--text-secondary)]">
            <GlossaryTerm term="beta3">Compound Synergy (∑β₃)</GlossaryTerm>
          </div>
          <div className="mt-1 flex items-baseline gap-1.5">
            <span className="text-2xl font-mono tabular-nums font-semibold text-[var(--accent-red)]">
              +{dlm.cumCompound.toFixed(2)}
            </span>
            <span className="text-xs font-mono tabular-nums text-[var(--text-muted)]">
              ±{(1.96 * cumSe).toFixed(2)}
            </span>
          </div>
          <div className="mt-1 text-xs text-[var(--text-muted)]">
            {synergySharePct.toFixed(1)}% excess non-additive burden
          </div>
        </div>

        <div className="p-4">
          <div className="text-xs font-medium text-[var(--text-secondary)]">
            Mata TWFE + <GlossaryTerm term={seEstimator === 'river_conley' ? 'river_conley' : 'conley'}>HAC Inference</GlossaryTerm>
          </div>
          <div className="mt-1 flex items-baseline gap-1.5">
            <span className="text-2xl font-mono tabular-nums font-semibold text-[var(--text-primary)]">
              L = {maxLag}
            </span>
            <span className="text-xs font-mono text-[var(--text-muted)]">590 reach-mos</span>
          </div>
          <div className="mt-1 text-xs text-[var(--text-muted)] truncate">{activeSeMeta.desc}</div>
        </div>
      </div>

      {/* Interactive Specification Control Bar (Workspace Shell Theme) */}
      <div className="px-5 py-3 bg-[var(--bg-elevated)] border-b border-[var(--border-hairline)] flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          {/* Outcome Selector */}
          <div className="flex items-center gap-1 p-1 bg-[var(--bg-inset)] rounded-xs">
            {OUTCOMES.map((o) => (
              <button
                key={o.id}
                type="button"
                onClick={() => setOutcome(o.id)}
                className={`px-2.5 py-1 text-xs font-medium rounded-xs transition-colors whitespace-nowrap ${
                  outcome === o.id
                    ? 'bg-[var(--accent-red)] text-white'
                    : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                }`}
              >
                {o.label}
              </button>
            ))}
          </div>

          {/* Lag Window */}
          <div className="flex items-center gap-1 p-1 bg-[var(--bg-inset)] rounded-xs">
            <button
              type="button"
              onClick={() => {
                setMaxLag(2);
                setHoveredLag(null);
              }}
              className={`px-2.5 py-1 text-xs font-mono font-medium rounded-xs transition-colors whitespace-nowrap ${
                maxLag === 2
                  ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] border border-[var(--border-hairline)]'
                  : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
              }`}
            >
              L=2 (Stata)
            </button>
            <button
              type="button"
              onClick={() => {
                setMaxLag(6);
                setHoveredLag(null);
              }}
              className={`px-2.5 py-1 text-xs font-mono font-medium rounded-xs transition-colors whitespace-nowrap ${
                maxLag === 6
                  ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] border border-[var(--border-hairline)]'
                  : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
              }`}
            >
              L=6
            </button>
          </div>
        </div>

        {/* Estimation Mode Toggle + 3-Option SE Estimator Selector */}
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-1 p-1 bg-[var(--bg-inset)] rounded-xs" role="group" aria-label="Econometric estimation mode">
            <button
              type="button"
              onClick={() => onChangeEconometricsMode('empirical')}
              className={`px-2.5 py-1 text-xs font-medium rounded-xs transition-colors whitespace-nowrap ${
                econometricsMode === 'empirical'
                  ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] border border-[var(--border-hairline)]'
                  : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
              }`}
            >
              Empirical Panel
            </button>
            <button
              type="button"
              onClick={() => onChangeEconometricsMode('illustrative')}
              className={`px-2.5 py-1 text-xs font-medium rounded-xs transition-colors whitespace-nowrap ${
                econometricsMode === 'illustrative'
                  ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] border border-[var(--border-hairline)]'
                  : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
              }`}
            >
              Illustrative Calibration
            </button>
          </div>

          <div className="flex items-center gap-1 p-1 bg-[var(--bg-inset)] rounded-xs">
            {SE_OPTIONS.map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setSeEstimator(opt.id)}
                className={`px-2.5 py-1 text-xs font-medium rounded-xs transition-colors whitespace-nowrap ${
                  seEstimator === opt.id
                    ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] border border-[var(--border-hairline)]'
                    : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Main White-Background Publication Monograph Stage */}
      <div className="p-5 sm:p-6 space-y-6 bg-[var(--bg-canvas)] flex-1">
        {/* FIGURE 3: Distributed-Lag Impulse Response + Upstream Falsification Placebo Test */}
        <EditorialFigure
          kicker={`AQUACASCADE  ·  LAYER 2 CAUSAL ECONOMETRICS (${sim.basin.basinId} · ${warmLabel.toUpperCase()})`}
          title={`Distributed-Lag Compound Quantity–Quality Impulse Response — ${sim.basin.name}`}
          subtitle={`Two-way fixed-effects distributed-lag elasticities (ℓ = 0…${maxLag} months) on ${dlm.outcomeLabel} with 95% ${activeSeMeta.label} confidence intervals (${sim.params.treatmentTier} tier, ${Math.round(
            sim.params.riparianShare * 100
          )}% riparian cover). ${dlm.sourceLabel}.`}
          panelTitle={`A. Dynamic Impulse-Response Functions & Upstream Falsification Diagnostic`}
          sourceNote={`Source: ${dlm.sourceLabel} · Reach × Year-Month TWFE.`}
          methodNote={`${activeSeMeta.label} SE · L = ${maxLag} · N = 590 reach-months`}
          onExportSvg={() =>
            downloadSvgElement(irfSvgRef.current, `aquacascade_dlm_irf_${sim.basin.basinId.toLowerCase()}.svg`)
          }
          onExportPng300={() =>
            downloadEditorialFigure300DpiPng({
              svgEl: irfSvgRef.current,
              filename: `aquacascade_dlm_irf_${sim.basin.basinId.toLowerCase()}_300dpi.png`,
              kicker: `AQUACASCADE  ·  LAYER 2 CAUSAL ECONOMETRICS (${sim.basin.basinId})`,
              title: `Distributed-Lag Compound Impulse Response — ${sim.basin.name}`,
              subtitle: `TWFE elasticities (ℓ = 0…${maxLag}) on ${dlm.outcomeLabel} with 95% ${activeSeMeta.label} confidence bands.`,
              panelTitle: 'A. Dynamic Impulse-Response Functions (Low-Flow, Quality Spike & Compound Interaction)',
              sourceNote: 'Source: AquaCascade Mata Estimator (stata/aqua_compound_dlm.ado).',
              methodNote: `${activeSeMeta.label} · L = ${maxLag} · 300 DPI`,
            })
          }
        >
          {/* Unified Horizontal Top-Center Editorial Legend Frame */}
          <div className="flex justify-center mb-2">
            <div className="inline-flex flex-wrap items-center gap-5 px-4 py-1.5 bg-[#ffffff] border border-[#d6d3cb] rounded-xs text-[11px] text-[#0f172a]">
              <span className="inline-flex items-center gap-1.5 font-semibold" style={{ color: EDITORIAL_PALETTE.imperialClaret }}>
                <span className="w-4 h-0.5 inline-block" style={{ backgroundColor: EDITORIAL_PALETTE.imperialClaret }} />
                Compound Interaction β₃,ℓ (95% CI)
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-4 h-0.5 inline-block" style={{ backgroundColor: EDITORIAL_PALETTE.burnishedGold }} />
                Marginal Quality Spike β₂,ℓ
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span
                  className="w-4 h-0 inline-block border-t-2 border-dashed"
                  style={{ borderColor: EDITORIAL_PALETTE.prussianBlue }}
                />
                Marginal Low-Flow β₁,ℓ
              </span>
            </div>
          </div>

          <div className="w-full overflow-x-auto bg-[#ffffff]">
            <svg
              ref={irfSvgRef}
              viewBox={`0 0 ${chartW} ${chartH}`}
              className="w-full h-auto min-w-[600px] cursor-crosshair select-none block"
              onMouseLeave={() => setHoveredLag(null)}
            >
              <rect width={chartW} height={chartH} fill="#ffffff" />

              {/* Subtle Light Gridlines (#e2e8f0, lw=0.7) */}
              {[0, 0.25, 0.5, 0.75, 1].map((f) => {
                const y = pad.top + plotH * (1 - f);
                const val = maxY * f;
                return (
                  <g key={f}>
                    <line
                      x1={pad.left}
                      y1={y}
                      x2={chartW - pad.right}
                      y2={y}
                      stroke={EDITORIAL_PALETTE.gridline}
                      strokeWidth="0.7"
                    />
                    <text
                      x={pad.left - 8}
                      y={y + 3.5}
                      textAnchor="end"
                      fill="#475569"
                      fontSize="10"
                      fontFamily="IBM Plex Mono, monospace"
                    >
                      {val.toFixed(2)}
                    </text>
                  </g>
                );
              })}

              {/* Left & Bottom Spines Only (#94a3b8, lw=0.85) */}
              <line
                x1={pad.left}
                y1={pad.top}
                x2={pad.left}
                y2={pad.top + plotH}
                stroke={EDITORIAL_PALETTE.axisSpine}
                strokeWidth="0.85"
              />
              <line
                x1={pad.left}
                y1={pad.top + plotH}
                x2={chartW - pad.right}
                y2={pad.top + plotH}
                stroke={EDITORIAL_PALETTE.axisSpine}
                strokeWidth="0.85"
              />

              {/* Y-axis Title */}
              <text
                x={16}
                y={pad.top + plotH / 2}
                textAnchor="middle"
                transform={`rotate(-90 16 ${pad.top + plotH / 2})`}
                fill="#0f172a"
                fontSize="10.5"
                fontWeight="600"
              >
                Marginal Effect ({dlm.outcomeUnit})
              </text>

              {/* 95% Confidence Ribbon */}
              <polygon points={compoundCiPolygon} fill={EDITORIAL_PALETTE.imperialClaret} fillOpacity={0.13} />

              {/* Curves */}
              <path
                d={buildPath(dlm.lags.map((l) => l.betaLowFlow))}
                fill="none"
                stroke={EDITORIAL_PALETTE.prussianBlue}
                strokeWidth="1.9"
                strokeDasharray="5 3"
              />
              <path
                d={buildPath(dlm.lags.map((l) => l.betaQual))}
                fill="none"
                stroke={EDITORIAL_PALETTE.burnishedGold}
                strokeWidth="1.9"
              />
              <path
                d={buildPath(dlm.lags.map((l) => l.betaCompound))}
                fill="none"
                stroke={EDITORIAL_PALETTE.imperialClaret}
                strokeWidth="2.4"
              />

              {/* White-bordered callout annotation at Lag 0 */}
              {(() => {
                const lag0 = dlm.lags[0];
                const x0 = xScale(0);
                const y0 = yScale(lag0.betaCompound);
                const bx = x0 + 46;
                const by = Math.max(pad.top + 6, y0 - 16);
                return (
                  <g pointerEvents="none">
                    <line
                      x1={x0 + 5}
                      y1={y0}
                      x2={bx}
                      y2={by + 14}
                      stroke={EDITORIAL_PALETTE.goldHairline}
                      strokeWidth="1.05"
                    />
                    <rect
                      x={bx}
                      y={by}
                      width="174"
                      height="32"
                      rx="3"
                      fill="#ffffff"
                      stroke={EDITORIAL_PALETTE.goldHairline}
                      strokeWidth="1"
                    />
                    <text x={bx + 8} y={by + 13} fill="#9a7332" fontSize="8.8" fontWeight="700" fontFamily="IBM Plex Mono, monospace">
                      CONTEMPORANEOUS SYNERGY
                    </text>
                    <text x={bx + 8} y={by + 25} fill="#0f172a" fontSize="9.5" fontFamily="IBM Plex Mono, monospace">
                      β₃,₀ = +{lag0.betaCompound.toFixed(2)} (±{(1.96 * pickCompoundSe(lag0)).toFixed(2)})
                    </text>
                  </g>
                );
              })()}

              {/* Probe Vertical Hairline */}
              <line
                x1={xScale(probeIdx)}
                y1={pad.top}
                x2={xScale(probeIdx)}
                y2={pad.top + plotH}
                stroke={EDITORIAL_PALETTE.goldHairline}
                strokeWidth="1.1"
                strokeDasharray="3 2"
              />

              {/* White-Centered Editorial Line Markers */}
              {dlm.lags.map((pt, idx) => (
                <g key={pt.lag}>
                  <circle
                    cx={xScale(idx)}
                    cy={yScale(pt.betaLowFlow)}
                    r={idx === probeIdx ? 4.5 : 3.3}
                    fill="#ffffff"
                    stroke={EDITORIAL_PALETTE.prussianBlue}
                    strokeWidth="1.8"
                  />
                  <circle
                    cx={xScale(idx)}
                    cy={yScale(pt.betaQual)}
                    r={idx === probeIdx ? 4.5 : 3.3}
                    fill="#ffffff"
                    stroke={EDITORIAL_PALETTE.burnishedGold}
                    strokeWidth="1.8"
                  />
                  <circle
                    cx={xScale(idx)}
                    cy={yScale(pt.betaCompound)}
                    r={idx === probeIdx ? 5 : 3.8}
                    fill="#ffffff"
                    stroke={EDITORIAL_PALETTE.imperialClaret}
                    strokeWidth="2.1"
                  />
                  <text
                    x={xScale(idx)}
                    y={chartH - 14}
                    textAnchor="middle"
                    fill="#475569"
                    fontSize="10"
                    fontFamily="IBM Plex Mono, monospace"
                  >
                    Lag t−{pt.lag}
                  </text>
                  <rect
                    x={xScale(idx) - plotW / ((maxLag + 1) * 2)}
                    y={pad.top}
                    width={plotW / (maxLag + 1)}
                    height={plotH}
                    fill="transparent"
                    onMouseEnter={() => setHoveredLag(idx)}
                  />
                </g>
              ))}
            </svg>
          </div>

          {/* Alabaster Probe Strip + Upstream Falsification Placebo Test Card */}
          <div className="mt-3 grid grid-cols-1 lg:grid-cols-12 gap-3.5">
            <div className="lg:col-span-7 px-4 py-3 bg-[#f9f8f4] border border-[#d6d3cb] rounded-xs flex flex-wrap items-center justify-between gap-3 text-xs font-mono tabular-nums text-[#475569]">
              <div>
                Lag ℓ = <strong className="text-[#0f172a]">{probeLag.lag} mo</strong>
              </div>
              <div className="flex flex-wrap items-center gap-4">
                <span>
                  β₁ = <strong style={{ color: EDITORIAL_PALETTE.prussianBlue }}>+{probeLag.betaLowFlow.toFixed(3)}</strong>
                </span>
                <span>
                  β₂ = <strong style={{ color: EDITORIAL_PALETTE.burnishedGold }}>+{probeLag.betaQual.toFixed(3)}</strong>
                </span>
                <span>
                  β₃ = <strong style={{ color: EDITORIAL_PALETTE.imperialClaret }}>+{probeLag.betaCompound.toFixed(3)}</strong> (SE{' '}
                  {pickCompoundSe(probeLag).toFixed(3)})
                </span>
              </div>
            </div>

            {/* Upstream Falsification Placebo Diagnostic Card */}
            <div className="lg:col-span-5 px-4 py-3 bg-[#f9f8f4] border border-[#d6d3cb] rounded-xs flex items-center justify-between gap-3 text-xs">
              <div>
                <div className="font-semibold text-[#0f172a]">
                  <GlossaryTerm term="placebo" onLightPaper>Upstream Falsification Placebo</GlossaryTerm>
                </div>
                <div className="text-[11px] text-[#64748b] mt-0.5">
                  {dlm.placebo.methodLabel}
                </div>
              </div>
              <div className="text-right font-mono tabular-nums shrink-0">
                <div className="text-[#0f172a] font-semibold">
                  β_p = {dlm.placebo.betaPlacebo >= 0 ? '+' : ''}
                  {dlm.placebo.betaPlacebo.toFixed(3)}{' '}
                  <span className="text-[#64748b]">(p={dlm.placebo.pValue.toFixed(2)})</span>
                </div>
                <div
                  className="text-[11px] font-semibold mt-0.5"
                  style={{
                    color: dlm.placebo.passed
                      ? EDITORIAL_PALETTE.emeraldTeal
                      : EDITORIAL_PALETTE.imperialClaret,
                  }}
                >
                  {dlm.placebo.passed ? '✓ Null Confirmed (Causal)' : '✖ Pre-Trend Warning'}
                </div>
              </div>
            </div>
          </div>
        </EditorialFigure>

        {/* FIGURE / TABLE B: H3 Heterogeneity Matrix with LaTeX Booktabs Copy */}
        <EditorialFigure
          kicker="AQUACASCADE  ·  HYPOTHESIS H3 BUFFERING ASYMMETRY MATRIX"
          title="Infrastructure Tier & Riparian Wetland Buffering Heterogeneity"
          subtitle={`Cumulative compound elasticity (∑β₃) and upper-tail dependence (λ_U) across municipal treatment tiers and upstream riparian cover bands (${sim.basin.name}; ${dlm.outcomeLabel}).`}
          panelTitle="B. Stratified Treatment × Riparian Buffer Estimates (Active Tier Highlighted)"
          sourceNote="Source: AquaCascade Layer 2 Stratified Interaction Estimates (02_compound_causal_impacts.parquet)."
          methodNote={`Active: ${sim.params.treatmentTier} · ${Math.round(sim.params.riparianShare * 100)}% riparian`}
          headerRight={
            <button
              type="button"
              onClick={handleCopyLatex}
              className="inline-flex items-center gap-1.5 px-2.5 py-1 text-[11px] font-mono font-medium text-[#0f172a] bg-[#f9f8f4] hover:bg-[#efeae0] border border-[#b08d57] rounded-xs transition-colors whitespace-nowrap shrink-0"
            >
              {latexCopied ? (
                <Check className="w-3 h-3 text-[#0f766e]" />
              ) : (
                <Copy className="w-3 h-3 text-[#9a7332]" />
              )}
              {latexCopied ? 'LaTeX Copied' : 'Copy LaTeX'}
            </button>
          }
        >
          <div className="overflow-x-auto border border-[#d6d3cb] rounded-xs">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-[#f9f8f4] border-b border-[#d6d3cb] text-[#475569]">
                  <th className="py-2.5 px-4 font-semibold">Treatment Tier</th>
                  <th className="py-2.5 px-4 font-semibold">Riparian Wetland Band</th>
                  <th className="py-2.5 px-4 font-semibold text-right">Cumulative ∑β₃</th>
                  <th className="py-2.5 px-4 font-semibold text-right">Conley HAC SE</th>
                  <th className="py-2.5 px-4 font-semibold text-right">Tail Dep. (λ_U)</th>
                  <th className="py-2.5 px-4 font-semibold text-right">Relative Loss vs. Restored</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#e2e8f0] bg-[#ffffff]">
                {dlm.heterogeneity.map((cell) => {
                  const isActiveTier = cell.treatmentTier === sim.params.treatmentTier;
                  const isHighRisk = cell.relativeRiskMultiplier >= 2.0;
                  return (
                    <tr
                      key={`${cell.treatmentTier}-${cell.riparianBand}`}
                      className={isActiveTier ? 'bg-[#f9f8f4]' : 'hover:bg-[#f9f8f4]/60'}
                    >
                      <td className="py-2.5 px-4 font-semibold text-[#0f172a] capitalize">
                        {cell.treatmentTier}
                      </td>
                      <td className="py-2.5 px-4 text-[#475569]">{cell.riparianBand}</td>
                      <td className="py-2.5 px-4 text-right font-mono tabular-nums font-semibold text-[#0f172a]">
                        +{cell.compoundElasticity.toFixed(2)}
                      </td>
                      <td className="py-2.5 px-4 text-right font-mono tabular-nums text-[#64748b]">
                        ({cell.seConley.toFixed(2)})
                      </td>
                      <td className="py-2.5 px-4 text-right font-mono tabular-nums text-[#1d4e89]">
                        {cell.upperTailDep.toFixed(3)}
                      </td>
                      <td
                        className="py-2.5 px-4 text-right font-mono tabular-nums font-semibold"
                        style={{
                          color: isHighRisk
                            ? EDITORIAL_PALETTE.imperialClaret
                            : EDITORIAL_PALETTE.emeraldTeal,
                        }}
                      >
                        {cell.relativeRiskMultiplier.toFixed(2)}× {isHighRisk ? '▲ ≥2×' : ''}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </EditorialFigure>

        {/* FIGURE 3B: Event-Study Leads & Lags (Parallel Pre-Trends Diagnostic) */}
        <EditorialFigure
          kicker="AQUACASCADE · CAUSAL IDENTIFICATION DIAGNOSTIC"
          title={`Event-Study Pre-Trends & Dynamic Post-Shock Trajectory (ℓ = −6 … +6) — ${sim.basin.name}`}
          subtitle="Pre-shock leads (ℓ = −6 to −2, normalized at ℓ = −1) remain centered near zero with 95% River-Network Conley HAC intervals, supporting parallel pre-trends prior to compound onset at ℓ = 0."
          sourceNote={`Source: ${dlm.sourceLabel} · Reference period ℓ = −1`}
          methodNote="95% River-Network Conley HAC CIs"
        >
          {(() => {
            const esW = 860;
            const esH = 220;
            const esPad = { top: 20, right: 24, bottom: 32, left: 56 };
            const pW = esW - esPad.left - esPad.right;
            const pH = esH - esPad.top - esPad.bottom;
            const minV = Math.min(-0.6, ...eventStudy.map((e) => e.ciLow));
            const maxV = Math.max(1.2, ...eventStudy.map((e) => e.ciHigh));
            const sx = (i: number) => esPad.left + (i / Math.max(1, eventStudy.length - 1)) * pW;
            const sy = (v: number) => esPad.top + ((maxV - v) / Math.max(0.1, maxV - minV)) * pH;
            const yZero = sy(0);
            const xOnset = sx(5.5);

            return (
              <svg viewBox={`0 0 ${esW} ${esH}`} className="w-full h-auto select-none" role="img" aria-label="Event study pre-trends and dynamic compound response">
                <rect x={esPad.left} y={esPad.top} width={xOnset - esPad.left} height={pH} fill="#f9f8f4" />
                <line x1={esPad.left} y1={yZero} x2={esW - esPad.right} y2={yZero} stroke={EDITORIAL_PALETTE.axisSpine} strokeWidth={1} strokeDasharray="3 3" />
                <line x1={xOnset} y1={esPad.top} x2={xOnset} y2={esH - esPad.bottom} stroke={EDITORIAL_PALETTE.goldHairline} strokeWidth={1.2} strokeDasharray="4 3" />
                <text x={xOnset + 6} y={esPad.top + 12} fontSize={9.5} className="font-mono" fill={EDITORIAL_PALETTE.goldKicker}>
                  Compound Onset (ℓ = 0)
                </text>
                {eventStudy.map((pt, i) => {
                  const cx = sx(i);
                  const col = pt.isPreTrend ? EDITORIAL_PALETTE.prussianBlue : EDITORIAL_PALETTE.imperialClaret;
                  return (
                    <g key={pt.lag}>
                      <line x1={cx} y1={sy(pt.ciHigh)} x2={cx} y2={sy(pt.ciLow)} stroke={col} strokeWidth={1.6} opacity={0.75} />
                      <circle cx={cx} cy={sy(pt.beta)} r={4} fill={col} stroke="#ffffff" strokeWidth={1} />
                      <text x={cx} y={esH - 10} textAnchor="middle" fontSize={9.5} className="font-mono" fill={EDITORIAL_PALETTE.footerSlate}>
                        {pt.lag >= 0 ? `+${pt.lag}` : pt.lag}
                      </text>
                    </g>
                  );
                })}
                <text x={esPad.left - 8} y={yZero + 3} textAnchor="end" fontSize={9.5} className="font-mono" fill={EDITORIAL_PALETTE.footerSlate}>0.0</text>
                <text x={esPad.left - 8} y={esPad.top + 6} textAnchor="end" fontSize={9.5} className="font-mono" fill={EDITORIAL_PALETTE.footerSlate}>{maxV.toFixed(1)}</text>
              </svg>
            );
          })()}
        </EditorialFigure>
      </div>
    </div>
  );
};
