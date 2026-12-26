import React, { useMemo, useRef, useState } from 'react';
import { GitCompareArrows, Pause, Play, X } from 'lucide-react';
import {
  computeAndReturnPeriod,
  CONSTITUENTS,
  getEffectiveCopulaTheta,
  WARMING_PROFILES,
} from '../model/cascadeEngine';
import { AudienceMode, BasinProfile, CascadeSimulationResult, CopulaFamily, ReachStepState } from '../model/types';
import { EDITORIAL_PALETTE } from '../utils/editorialPalette';
import { downloadEditorialFigure300DpiPng, downloadSvgElement } from '../utils/exporters';
import { EditorialFigure } from './EditorialFigure';
import { GlossaryTerm } from './GlossaryTerm';
import { SensitivityFrontierPanel } from './SensitivityFrontierPanel';
import { WtpDbpPanel } from './WtpDbpPanel';

interface CascadeEngineViewProps {
  sim: CascadeSimulationResult;
  customBasins: BasinProfile[];
  audienceMode: AudienceMode;
  pinnedBaseline: CascadeSimulationResult | null;
  copulaFamily: CopulaFamily;
  activeMonth: number;
  isPlaying: boolean;
  onPinBaseline: () => void;
  onClearBaseline: () => void;
  onSelectMonth: (monthIdx: number) => void;
  onTogglePlay: () => void;
}

function getEditorialStatusStyle(status: ReachStepState['status']): {
  stroke: string;
  symbol: string;
  badgeFill: string;
} {
  if (status === 'Critical') {
    return {
      stroke: EDITORIAL_PALETTE.imperialClaret,
      symbol: '✖ Critical',
      badgeFill: '#fdf2f4',
    };
  }
  if (status === 'Stressed') {
    return {
      stroke: EDITORIAL_PALETTE.burnishedGold,
      symbol: '▲ Stressed',
      badgeFill: '#fcf9f0',
    };
  }
  return {
    stroke: EDITORIAL_PALETTE.prussianBlue,
    symbol: '● Nominal',
    badgeFill: '#f4f8fc',
  };
}

export const CascadeEngineView: React.FC<CascadeEngineViewProps> = ({
  sim,
  customBasins,
  audienceMode,
  pinnedBaseline,
  copulaFamily,
  activeMonth,
  isPlaying,
  onPinBaseline,
  onClearBaseline,
  onSelectMonth,
  onTogglePlay,
}) => {
  const outletReachId = sim.basin.reaches[sim.basin.reaches.length - 1].reachId;
  const [selectedReachId, setSelectedReachId] = useState<string>(outletReachId);
  const [hoveredChartMonth, setHoveredChartMonth] = useState<number | null>(null);
  const dagSvgRef = useRef<SVGSVGElement | null>(null);
  const hydroSvgRef = useRef<SVGSVGElement | null>(null);

  const effectiveReachId = sim.reachStatesByMonth[selectedReachId] ? selectedReachId : outletReachId;
  const selectedReach =
    sim.basin.reaches.find((r) => r.reachId === effectiveReachId) ??
    sim.basin.reaches[sim.basin.reaches.length - 1];
  const selectedState = sim.reachStatesByMonth[effectiveReachId][activeMonth];
  const activePoint = sim.outletSeries[activeMonth];

  const currentReachStates = useMemo(() => {
    const map: Record<string, ReachStepState> = {};
    for (const r of sim.basin.reaches) {
      map[r.reachId] = sim.reachStatesByMonth[r.reachId][activeMonth];
    }
    return map;
  }, [sim, activeMonth]);

  // Split-Compare Policy Mode deltas
  const compareMetrics = useMemo(() => {
    if (!pinnedBaseline) return null;
    const basePt = pinnedBaseline.outletSeries[activeMonth];
    const currTheta = getEffectiveCopulaTheta(
      sim.basin,
      sim.params.riparianShare,
      sim.params.warmingScenario
    );
    const baseTheta = getEffectiveCopulaTheta(
      pinnedBaseline.basin,
      pinnedBaseline.params.riparianShare,
      pinnedBaseline.params.warmingScenario
    );
    const currRp = computeAndReturnPeriod(copulaFamily, 0.98, 0.98, currTheta, 1 / 12);
    const baseRp = computeAndReturnPeriod(copulaFamily, 0.98, 0.98, baseTheta, 1 / 12);

    return {
      baseLabel: `${pinnedBaseline.basin.name} · ${pinnedBaseline.params.treatmentTier} · ${Math.round(
        pinnedBaseline.params.riparianShare * 100
      )}% rip · ${WARMING_PROFILES[pinnedBaseline.params.warmingScenario].shortLabel}`,
      deltaUwsi: activePoint.usableScarcityIdx - basePt.usableScarcityIdx,
      deltaEtaPct: (activePoint.treatabilityEta - basePt.treatabilityEta) * 100,
      deltaBurdenPct:
        ((activePoint.compoundActualBurden - basePt.compoundActualBurden) /
          Math.max(0.01, basePt.compoundActualBurden)) *
        100,
      deltaRpYr: currRp.rpAndYr - baseRp.rpAndYr,
    };
  }, [pinnedBaseline, sim, activeMonth, activePoint, copulaFamily]);

  // Hydrograph Chart Geometry
  const chartW = 920;
  const chartH = 260;
  const pad = { top: 44, right: 64, bottom: 38, left: 74 };
  const plotW = chartW - pad.left - pad.right;
  const plotH = chartH - pad.top - pad.bottom;

  const maxScarcity = useMemo(() => {
    const mx = Math.max(...sim.outletSeries.map((p) => p.usableScarcityIdx), 0.65);
    return Math.ceil(mx * 5) / 5;
  }, [sim]);

  const maxQ = useMemo(() => {
    const mx = Math.max(...sim.outletSeries.map((p) => p.outletDischargeM3s), 50);
    return Math.ceil(mx / 50) * 50;
  }, [sim]);

  const xScale = (idx: number) => pad.left + (idx / 23) * plotW;
  const yScarcity = (val: number) => pad.top + plotH - (val / maxScarcity) * plotH;
  const yFlow = (val: number) => pad.top + plotH - (val / maxQ) * plotH;

  const buildPath = (pts: Array<[number, number]>) =>
    pts.map((p, i) => `${i === 0 ? 'M' : 'L'} ${p[0].toFixed(1)} ${p[1].toFixed(1)}`).join(' ');

  const uwsiPath = buildPath(sim.outletSeries.map((p, i) => [xScale(i), yScarcity(p.usableScarcityIdx)]));
  const psiPath = buildPath(sim.outletSeries.map((p, i) => [xScale(i), yScarcity(p.physScarcityIdx)]));
  const qPath = buildPath(sim.outletSeries.map((p, i) => [xScale(i), yFlow(p.outletDischargeM3s)]));

  const gapPolygon = useMemo(() => {
    const upper = sim.outletSeries.map(
      (p, i) => `${xScale(i).toFixed(1)},${yScarcity(p.usableScarcityIdx).toFixed(1)}`
    );
    const lower = [...sim.outletSeries]
      .reverse()
      .map((p, revIdx) => {
        const i = 23 - revIdx;
        return `${xScale(i).toFixed(1)},${yScarcity(p.physScarcityIdx).toFixed(1)}`;
      });
    return [...upper, ...lower].join(' ');
  }, [sim, maxScarcity]);

  const uncertaintyPolygon = useMemo(() => {
    const upper = sim.outletSeries.map(
      (p, i) => `${xScale(i).toFixed(1)},${yScarcity(p.usableScarcityQ95).toFixed(1)}`
    );
    const lower = [...sim.outletSeries]
      .reverse()
      .map((p, revIdx) => {
        const i = 23 - revIdx;
        return `${xScale(i).toFixed(1)},${yScarcity(p.usableScarcityQ05).toFixed(1)}`;
      });
    return [...upper, ...lower].join(' ');
  }, [sim, maxScarcity]);

  const policySummary = useMemo(() => {
    const unsafeMonths = sim.outletSeries.filter((p) => p.treatabilityEta < 0.65).length;
    const peakUwsi = Math.max(...sim.outletSeries.map((p) => p.usableScarcityIdx));
    const exposedShare = Math.min(0.85, Math.max(0.12, peakUwsi * 0.45));
    const exposedMillions = sim.basin.populationMillions * exposedShare;
    const topLever =
      sim.params.treatmentTier === 'basic'
        ? 'Upgrading from basic to conventional/advanced treatment + riparian restoration'
        : `Expanding riparian forest buffer beyond ${Math.round(sim.params.riparianShare * 100)}%`;
    return { unsafeMonths, exposedMillions, topLever };
  }, [sim]);

  const probeMonth = hoveredChartMonth ?? activeMonth;
  const probePt = sim.outletSeries[probeMonth];
  const peakFlushPt = sim.outletSeries[14];
  const tier = sim.params.treatmentTier;
  const critTds = CONSTITUENTS.tds.critByTier[tier];
  const critNo3 = CONSTITUENTS.nitrate.critByTier[tier];
  const critPath = CONSTITUENTS.pathogen.critByTier[tier];

  const warmLabel = WARMING_PROFILES[sim.params.warmingScenario].label;

  return (
    <div className="flex-1 min-w-0 flex flex-col">
      {/* Top 4-Column Telemetry Strip (Workspace Shell Theme) */}
      <div className="grid grid-cols-2 xl:grid-cols-4 border-b border-[var(--border-hairline)] bg-[var(--bg-surface)]">
        <div className="p-4 border-r border-b xl:border-b-0 border-[var(--border-hairline)]">
          <div className="text-xs font-medium text-[var(--text-secondary)]">
            Outlet <GlossaryTerm term="psi">Physical Scarcity (PSI)</GlossaryTerm>
          </div>
          <div className="mt-1 flex items-baseline gap-1.5">
            <span className="text-2xl font-mono tabular-nums font-semibold text-[var(--text-primary)]">
              {activePoint.physScarcityIdx.toFixed(3)}
            </span>
            <span className="text-xs font-mono text-[var(--text-muted)]">W/Q</span>
          </div>
          <div className="mt-1 text-xs text-[var(--text-muted)]">
            Discharge{' '}
            <span className="font-mono tabular-nums text-[var(--text-primary)]">
              {activePoint.outletDischargeM3s.toFixed(1)} m³/s
            </span>
          </div>
        </div>

        <div className="p-4 xl:border-r border-b xl:border-b-0 border-[var(--border-hairline)]">
          <div className="text-xs font-medium text-[var(--text-secondary)]">
            <GlossaryTerm term="uwsi">Usable Water Scarcity (UWSI)</GlossaryTerm>
          </div>
          <div className="mt-1 flex items-baseline gap-1.5">
            <span className="text-2xl font-mono tabular-nums font-semibold text-[var(--accent-red)]">
              {activePoint.usableScarcityIdx.toFixed(3)}
            </span>
            <span className="text-xs font-mono text-[var(--text-muted)]">W/(Q·η)</span>
          </div>
          <div className="mt-1 text-xs font-mono tabular-nums text-[var(--accent-red)]">
            +
            {(
              ((activePoint.usableScarcityIdx - activePoint.physScarcityIdx) /
                Math.max(0.001, activePoint.physScarcityIdx)) *
              100
            ).toFixed(1)}
            % vs. physical index
          </div>
        </div>

        <div className="p-4 border-r border-[var(--border-hairline)]">
          <div className="text-xs font-medium text-[var(--text-secondary)]">
            <GlossaryTerm term="eta">Potable Treatability (η)</GlossaryTerm>
          </div>
          <div className="mt-1 flex items-baseline gap-1.5">
            <span className="text-2xl font-mono tabular-nums font-semibold text-[var(--text-primary)]">
              {(activePoint.treatabilityEta * 100).toFixed(1)}
            </span>
            <span className="text-xs font-mono text-[var(--text-muted)]">%</span>
          </div>
          <div className="mt-1 text-xs text-[var(--text-muted)]">
            Water temp{' '}
            <span className="font-mono tabular-nums text-[var(--text-primary)]">
              {activePoint.outletTempC.toFixed(1)} °C
            </span>
          </div>
        </div>

        <div className="p-4">
          <div className="text-xs font-medium text-[var(--text-secondary)]">Hydro-Climatic Regime</div>
          <div className="mt-1 flex items-baseline gap-2">
            <span className="text-xl font-semibold text-[var(--text-primary)] truncate">
              {activePoint.phase}
            </span>
            <span className="text-xs font-mono tabular-nums text-[var(--text-muted)]">
              {activePoint.label}
            </span>
          </div>
          <div className="mt-1 text-xs text-[var(--text-muted)]">
            Dry spell{' '}
            <span className="font-mono tabular-nums text-[var(--text-primary)]">
              {activePoint.drySpellDays} d
            </span>
            <span className="mx-1.5" aria-hidden="true">·</span>
            Runoff{' '}
            <span className="font-mono tabular-nums text-[var(--text-primary)]">
              {activePoint.runoffMm.toFixed(0)} mm/d
            </span>
          </div>
        </div>
      </div>

      {/* Counterfactual Split-Compare Policy Strip */}
      <div className="px-5 py-2.5 bg-[var(--bg-elevated)] border-b border-[var(--border-hairline)] flex flex-wrap items-center justify-between gap-3">
        {compareMetrics ? (
          <>
            <div className="flex flex-wrap items-center gap-x-5 gap-y-1 text-xs">
              <span className="font-semibold text-[var(--text-primary)]">
                Policy Delta vs. Pinned ({compareMetrics.baseLabel}):
              </span>
              <span className="font-mono tabular-nums text-[var(--text-secondary)]">
                ΔUWSI{' '}
                <strong
                  className={
                    compareMetrics.deltaUwsi <= 0 ? 'text-emerald-600 dark:text-emerald-400' : 'text-[var(--accent-red)]'
                  }
                >
                  {compareMetrics.deltaUwsi >= 0 ? '+' : ''}
                  {compareMetrics.deltaUwsi.toFixed(3)}
                </strong>
              </span>
              <span className="font-mono tabular-nums text-[var(--text-secondary)]">
                Δη{' '}
                <strong
                  className={
                    compareMetrics.deltaEtaPct >= 0 ? 'text-emerald-600 dark:text-emerald-400' : 'text-[var(--accent-red)]'
                  }
                >
                  {compareMetrics.deltaEtaPct >= 0 ? '+' : ''}
                  {compareMetrics.deltaEtaPct.toFixed(1)} pp
                </strong>
              </span>
              <span className="font-mono tabular-nums text-[var(--text-secondary)]">
                ΔBurden{' '}
                <strong
                  className={
                    compareMetrics.deltaBurdenPct <= 0 ? 'text-emerald-600 dark:text-emerald-400' : 'text-[var(--accent-red)]'
                  }
                >
                  {compareMetrics.deltaBurdenPct >= 0 ? '+' : ''}
                  {compareMetrics.deltaBurdenPct.toFixed(1)}%
                </strong>
              </span>
              <span className="font-mono tabular-nums text-[var(--text-secondary)]">
                ΔT_AND{' '}
                <strong
                  className={
                    compareMetrics.deltaRpYr >= 0 ? 'text-emerald-600 dark:text-emerald-400' : 'text-[var(--accent-red)]'
                  }
                >
                  {compareMetrics.deltaRpYr >= 0 ? '+' : ''}
                  {compareMetrics.deltaRpYr.toFixed(1)} yr
                </strong>
              </span>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={onPinBaseline}
                className="px-2.5 py-1 text-xs font-medium text-[var(--text-primary)] bg-[var(--bg-surface)] hover:bg-[var(--bg-inset)] border border-[var(--border-hairline)] rounded-xs transition-colors whitespace-nowrap"
              >
                Re-Pin Current
              </button>
              <button
                type="button"
                onClick={onClearBaseline}
                className="inline-flex items-center gap-1 px-2 py-1 text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-colors whitespace-nowrap"
              >
                <X className="w-3.5 h-3.5" />
                Clear
              </button>
            </div>
          </>
        ) : (
          <>
            <div className="text-xs text-[var(--text-secondary)]">
              Counterfactual Split-Compare: Pin the active scenario as a baseline, then adjust riparian restoration, treatment tier, or warming to measure exact policy deltas.
            </div>
            <button
              type="button"
              onClick={onPinBaseline}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[var(--text-primary)] bg-[var(--bg-surface)] hover:bg-[var(--bg-inset)] border border-[var(--border-hairline)] rounded-xs transition-colors whitespace-nowrap shrink-0"
            >
              <GitCompareArrows className="w-3.5 h-3.5 text-[var(--accent-red)]" />
              Pin Baseline to Compare
            </button>
          </>
        )}
      </div>

      {/* Main White-Background Monograph Stage */}
      <div className="p-5 sm:p-6 space-y-6 bg-[var(--bg-canvas)] flex-1">
        {audienceMode === 'policy' && (
          <div className="p-4 bg-[var(--bg-surface)] border-l-4 border-[var(--accent-red)] border-y border-r border-[var(--border-hairline)] rounded-xs grid grid-cols-1 md:grid-cols-3 gap-4">
            <div>
              <div className="text-[11px] font-mono uppercase tracking-wider text-[var(--text-muted)]">
                Estimated Population at Risk
              </div>
              <div className="mt-1 text-lg font-bold font-mono tabular-nums text-[var(--text-primary)]">
                ~{policySummary.exposedMillions.toFixed(1)}M residents
              </div>
              <div className="text-xs text-[var(--text-secondary)]">
                Out of {sim.basin.populationMillions.toFixed(1)}M in {sim.basin.name}
              </div>
            </div>
            <div>
              <div className="text-[11px] font-mono uppercase tracking-wider text-[var(--text-muted)]">
                Unsafe Intake Duration
              </div>
              <div className="mt-1 text-lg font-bold font-mono tabular-nums text-[var(--accent-red)]">
                {policySummary.unsafeMonths} of 24 months
              </div>
              <div className="text-xs text-[var(--text-secondary)]">
                Treatability η drops below 65% threshold
              </div>
            </div>
            <div>
              <div className="text-[11px] font-mono uppercase tracking-wider text-[var(--text-muted)]">
                Highest-Leverage Action
              </div>
              <div className="mt-1 text-xs font-medium text-[var(--text-primary)] leading-snug">
                {policySummary.topLever}
              </div>
            </div>
          </div>
        )}

        {/* FIGURE 1: Directed Acyclic River Cascade + Reach Kinetics Inspector */}
        <EditorialFigure
          kicker={`AQUACASCADE  ·  LAYER 1 ADVECTION–REACTION NETWORK (${warmLabel.toUpperCase()})`}
          title={`Directed Acyclic River Transport & Treatability Collapse — ${sim.basin.name}`}
          subtitle={`Reach-scale discharge Q, Arrhenius thermal decay, and treatability discount η across ${sim.basin.metroCity} (${activePoint.label}, ${activePoint.phase} regime; ${sim.params.velocityMode === 'leopold' ? 'Leopold–Maddock velocity scaling' : 'constant hydraulic velocity'}).`}
          panelTitle="A. Dendritic River Cascade Topology & Constituent Kinetics Inspector"
          sourceNote={`Source: AquaCascade Layer 1 Solver (02_solve_cascade_transport.py) · ${sim.basin.basinId}.`}
          methodNote={`Mass conservation err = ${sim.massBalanceErrorPct.toExponential(1)}% · ${tier} treatment`}
          onExportSvg={() =>
            downloadSvgElement(dagSvgRef.current, `aquacascade_dag_${sim.basin.basinId.toLowerCase()}.svg`)
          }
          onExportPng300={() =>
            downloadEditorialFigure300DpiPng({
              svgEl: dagSvgRef.current,
              filename: `aquacascade_dag_${sim.basin.basinId.toLowerCase()}_300dpi.png`,
              kicker: `AQUACASCADE  ·  LAYER 1 ADVECTION–REACTION NETWORK (${warmLabel.toUpperCase()})`,
              title: `Directed Acyclic River Transport & Treatability Collapse — ${sim.basin.name}`,
              subtitle: `Reach-scale Q, Arrhenius decay, and treatability η across ${sim.basin.metroCity} (${activePoint.label}).`,
              panelTitle: 'A. Dendritic River Cascade Topology (Click Reach for Mass-Balance Inspector)',
              sourceNote: `Source: AquaCascade Layer 1 Solver · ${sim.basin.basinId}.`,
              methodNote: `Mass err = ${sim.massBalanceErrorPct.toExponential(1)}% · 300 DPI`,
            })
          }
        >
          <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-stretch">
            {/* Left: Pure White Editorial River DAG */}
            <div className="xl:col-span-8 flex flex-col">
              {/* Crisp White Legend Box with #d6d3cb Hairline Frame */}
              <div className="mb-3 inline-flex flex-wrap items-center gap-4 self-start px-3 py-1.5 bg-[#ffffff] border border-[#d6d3cb] rounded-xs text-[11px] font-medium text-[#0f172a]">
                <span style={{ color: EDITORIAL_PALETTE.prussianBlue }}>● Nominal (η ≥ 0.72)</span>
                <span style={{ color: EDITORIAL_PALETTE.burnishedGold }}>▲ Stressed (0.45 ≤ η &lt; 0.72)</span>
                <span style={{ color: EDITORIAL_PALETTE.imperialClaret }}>✖ Critical (η &lt; 0.45)</span>
                <span className="text-[#64748b] font-mono text-[10px]">
                  Click node to inspect
                </span>
              </div>

              <div className="w-full overflow-x-auto border border-[#e2e8f0] rounded-xs bg-[#ffffff] flex-1">
                <svg
                  ref={dagSvgRef}
                  viewBox="0 0 780 375"
                  className="w-full h-auto min-w-[580px] cursor-crosshair select-none block"
                  role="img"
                  aria-label={`Directed acyclic river network for ${sim.basin.name}`}
                >
                  <defs>
                    <pattern id="editorial-dag-grid" width="36" height="36" patternUnits="userSpaceOnUse">
                      <path d="M 36 0 L 0 0 0 36" fill="none" stroke="#e2e8f0" strokeWidth="0.55" />
                    </pattern>
                    <marker id="arrow-nominal-ed" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
                      <path d="M 0 1 L 10 5 L 0 9 z" fill={EDITORIAL_PALETTE.prussianBlue} />
                    </marker>
                    <marker id="arrow-stressed-ed" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
                      <path d="M 0 1 L 10 5 L 0 9 z" fill={EDITORIAL_PALETTE.burnishedGold} />
                    </marker>
                    <marker id="arrow-critical-ed" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
                      <path d="M 0 1 L 10 5 L 0 9 z" fill={EDITORIAL_PALETTE.imperialClaret} />
                    </marker>
                  </defs>

                  <rect width="780" height="375" fill="#ffffff" />
                  <rect width="780" height="375" fill="url(#editorial-dag-grid)" opacity="0.65" />

                  {/* Topological Stage Guides */}
                  <text x="112" y="24" textAnchor="middle" fill="#9a7332" fontSize="9.5" fontWeight="700" fontFamily="IBM Plex Mono, monospace">
                    HEADWATERS (R1, R2)
                  </text>
                  <text x="374" y="24" textAnchor="middle" fill="#9a7332" fontSize="9.5" fontWeight="700" fontFamily="IBM Plex Mono, monospace">
                    CONFLUENCE &amp; TRIBUTARY (R3, R4)
                  </text>
                  <text x="642" y="24" textAnchor="middle" fill="#9a7332" fontSize="9.5" fontWeight="700" fontFamily="IBM Plex Mono, monospace">
                    MUNICIPAL OUTLET (R5)
                  </text>

                  {/* Directed River Edges with Animated Advection Plume Flow */}
                  {sim.basin.reaches.map((reach) => {
                    return reach.upstreamIds.map((upId) => {
                      const upNode = sim.basin.reaches.find((n) => n.reachId === upId);
                      if (!upNode) return null;
                      const upState = currentReachStates[upId];
                      const col = getEditorialStatusStyle(upState.status);
                      const strokeW = Math.max(2.4, Math.min(9.0, Math.sqrt(upState.dischargeM3s) * 0.4));
                      const markerId =
                        upState.status === 'Critical'
                          ? 'url(#arrow-critical-ed)'
                          : upState.status === 'Stressed'
                            ? 'url(#arrow-stressed-ed)'
                            : 'url(#arrow-nominal-ed)';

                      const startX = upNode.x + 78;
                      const startY = upNode.y;
                      const endX = reach.x - 82;
                      const endY = reach.y;
                      const midX = (startX + endX) / 2;
                      const pathD = `M ${startX} ${startY} C ${midX} ${startY}, ${midX} ${endY}, ${endX} ${endY}`;

                      return (
                        <g key={`${upId}-${reach.reachId}`}>
                          <path
                            d={pathD}
                            fill="none"
                            stroke={col.stroke}
                            strokeOpacity={0.16}
                            strokeWidth={strokeW + 4}
                          />
                          <path
                            d={pathD}
                            fill="none"
                            stroke={col.stroke}
                            strokeWidth={strokeW}
                            markerEnd={markerId}
                          />
                          {/* Animated Plume Advection Dashes when playback is active */}
                          {isPlaying && (
                            <path
                              d={pathD}
                              fill="none"
                              stroke="#ffffff"
                              strokeWidth={Math.max(1.4, strokeW * 0.34)}
                              strokeDasharray="6 22"
                              className="animate-plume-flow"
                            />
                          )}
                          {/* Edge Flux Label with white halo for crisp readability */}
                          <text
                            x={midX}
                            y={(startY + endY) / 2 - 8}
                            textAnchor="middle"
                            fill="#0f172a"
                            stroke="#ffffff"
                            strokeWidth="3"
                            paintOrder="stroke"
                            fontSize="9.8"
                            fontFamily="IBM Plex Mono, monospace"
                          >
                            Q={upState.dischargeM3s.toFixed(0)} m³/s
                          </text>
                        </g>
                      );
                    });
                  })}

                  {/* Terminal Basin Outlet Vector */}
                  {(() => {
                    const r5 = sim.basin.reaches[sim.basin.reaches.length - 1];
                    const st5 = currentReachStates[r5.reachId];
                    const col = getEditorialStatusStyle(st5.status);
                    return (
                      <g>
                        <line
                          x1={r5.x + 78}
                          y1={r5.y}
                          x2={766}
                          y2={r5.y}
                          stroke={col.stroke}
                          strokeWidth={3.5}
                          strokeDasharray="5 3"
                        />
                        <text
                          x={744}
                          y={r5.y - 10}
                          textAnchor="middle"
                          fill="#64748b"
                          fontSize="9.5"
                          fontFamily="IBM Plex Mono, monospace"
                        >
                          OUTLET
                        </text>
                      </g>
                    );
                  })()}

                  {/* Reach Nodes */}
                  {sim.basin.reaches.map((reach) => {
                    const st = currentReachStates[reach.reachId];
                    const col = getEditorialStatusStyle(st.status);
                    const isSelected = reach.reachId === effectiveReachId;
                    const shortCode = reach.reachId.split('_').pop() ?? reach.reachId;

                    return (
                      <g
                        key={reach.reachId}
                        transform={`translate(${reach.x - 78}, ${reach.y - 42})`}
                        onClick={() => setSelectedReachId(reach.reachId)}
                        className="cursor-pointer"
                        role="button"
                        tabIndex={0}
                        aria-label={`${reach.name}, ${st.status}, discharge ${st.dischargeM3s.toFixed(1)} cubic meters per second`}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' || e.key === ' ') {
                            e.preventDefault();
                            setSelectedReachId(reach.reachId);
                          }
                        }}
                      >
                        <rect
                          width="156"
                          height="84"
                          rx="3"
                          fill={isSelected ? EDITORIAL_PALETTE.alabasterIvory : '#ffffff'}
                          stroke={isSelected ? EDITORIAL_PALETTE.goldHairline : col.stroke}
                          strokeWidth={isSelected ? 2 : 1.15}
                        />
                        <text x="10" y="18" fill="#0f172a" fontSize="11" fontWeight="700" fontFamily="IBM Plex Mono, monospace">
                          {shortCode}
                        </text>
                        <text x="146" y="18" textAnchor="end" fill={col.stroke} fontSize="9.8" fontWeight="600" fontFamily="IBM Plex Mono, monospace">
                          {col.symbol}
                        </text>
                        <text x="10" y="34" fill="#475569" fontSize="10">
                          {reach.name.length > 22 ? `${reach.name.slice(0, 21)}…` : reach.name}
                        </text>
                        <line x1="10" y1="42" x2="146" y2="42" stroke="#e2e8f0" strokeWidth="0.9" />
                        <text x="10" y="58" fill="#64748b" fontSize="9.8" fontFamily="IBM Plex Mono, monospace">
                          Q: <tspan fill="#0f172a" fontWeight="700">{st.dischargeM3s.toFixed(1)}</tspan>
                        </text>
                        <text x="146" y="58" textAnchor="end" fill="#64748b" fontSize="9.8" fontFamily="IBM Plex Mono, monospace">
                          η: <tspan fill="#0f172a" fontWeight="700">{(st.treatabilityEta * 100).toFixed(0)}%</tspan>
                        </text>
                        <text x="10" y="74" fill="#64748b" fontSize="8.8" fontFamily="IBM Plex Mono, monospace">
                          PSI {st.physScarcityIdx >= 10 ? st.physScarcityIdx.toFixed(1) : st.physScarcityIdx.toFixed(2)}
                        </text>
                        <text
                          x="146"
                          y="74"
                          textAnchor="end"
                          fill={EDITORIAL_PALETTE.imperialClaret}
                          fontSize="8.8"
                          fontWeight="700"
                          fontFamily="IBM Plex Mono, monospace"
                        >
                          UWSI {st.usableScarcityIdx >= 10 ? st.usableScarcityIdx.toFixed(1) : st.usableScarcityIdx.toFixed(2)}
                        </text>
                      </g>
                    );
                  })}
                </svg>
              </div>
            </div>

            {/* Right: Warm Alabaster Ivory (#f9f8f4) Selected Reach Kinetics Card */}
            <div className="xl:col-span-4 p-4 bg-[#f9f8f4] border border-[#d6d3cb] rounded-xs flex flex-col justify-between">
              <div>
                <div className="flex items-baseline justify-between gap-2 pb-3 border-b border-[#d6d3cb]">
                  <div>
                    <div className="text-[11px] font-mono text-[#9a7332] font-semibold">
                      {selectedReach.reachId}
                    </div>
                    <h3 className="font-serif text-sm font-bold text-[#0f172a] mt-0.5">
                      {selectedReach.name}
                    </h3>
                  </div>
                  <span
                    className="text-xs font-mono font-semibold shrink-0"
                    style={{ color: getEditorialStatusStyle(selectedState.status).stroke }}
                  >
                    {getEditorialStatusStyle(selectedState.status).symbol}
                  </span>
                </div>

                {/* Hydraulic Geometry 2x2 Readout */}
                <div className="grid grid-cols-2 gap-3 py-3 border-b border-[#e2e8f0] text-xs">
                  <div>
                    <div className="text-[#64748b]">Length L_e</div>
                    <div className="font-mono tabular-nums font-semibold text-[#0f172a] mt-0.5">
                      {selectedReach.lengthKm.toFixed(0)} km
                    </div>
                  </div>
                  <div>
                    <div className="text-[#64748b]">
                      <GlossaryTerm term="leopold" onLightPaper>Velocity v_eff</GlossaryTerm>
                    </div>
                    <div className="font-mono tabular-nums font-semibold text-[#1d4e89] mt-0.5">
                      {selectedState.effectiveVelocityMs.toFixed(2)} m/s
                    </div>
                  </div>
                  <div>
                    <div className="text-[#64748b]">
                      <GlossaryTerm term="tau" onLightPaper>Travel Time τ</GlossaryTerm>
                    </div>
                    <div className="font-mono tabular-nums font-semibold text-[#0f172a] mt-0.5">
                      {selectedState.travelTimeDays.toFixed(2)} d
                    </div>
                  </div>
                  <div>
                    <div className="text-[#64748b]">Water Temp T</div>
                    <div className="font-mono tabular-nums font-semibold text-[#0f172a] mt-0.5">
                      {selectedState.waterTempC.toFixed(1)} °C
                    </div>
                  </div>
                </div>

                {/* Constituent Concentrations vs Thresholds */}
                <div className="py-3.5 space-y-3">
                  <div className="text-[11px] font-semibold uppercase tracking-[0.08em] text-[#9a7332]">
                    Constituent Concentrations &amp; η_k
                  </div>

                  {/* TDS */}
                  <div>
                    <div className="flex items-baseline justify-between text-xs mb-1">
                      <span className="font-medium text-[#0f172a]">Salinity / TDS</span>
                      <span className="font-mono tabular-nums text-[#0f172a]">
                        {selectedState.tdsMgL.toFixed(1)}{' '}
                        <span className="text-[#64748b]">/ {critTds} mg/L</span>
                        <span className="ml-2 font-semibold text-[#1d4e89]">
                          η={(selectedState.etaTds * 100).toFixed(0)}%
                        </span>
                      </span>
                    </div>
                    <div className="w-full h-1.5 bg-[#e2e8f0] rounded-xs overflow-hidden">
                      <div
                        className="h-full transition-all duration-150"
                        style={{
                          width: `${Math.min(100, (selectedState.tdsMgL / (critTds * 1.35)) * 100)}%`,
                          backgroundColor:
                            selectedState.tdsMgL > critTds
                              ? EDITORIAL_PALETTE.imperialClaret
                              : EDITORIAL_PALETTE.prussianBlue,
                        }}
                      />
                    </div>
                  </div>

                  {/* Nitrate */}
                  <div>
                    <div className="flex items-baseline justify-between text-xs mb-1">
                      <span className="font-medium text-[#0f172a]">Nitrate (NO₃⁻)</span>
                      <span className="font-mono tabular-nums text-[#0f172a]">
                        {selectedState.nitrateMgL.toFixed(2)}{' '}
                        <span className="text-[#64748b]">/ {critNo3} mg/L</span>
                        <span className="ml-2 font-semibold text-[#1d4e89]">
                          η={(selectedState.etaNitrate * 100).toFixed(0)}%
                        </span>
                      </span>
                    </div>
                    <div className="w-full h-1.5 bg-[#e2e8f0] rounded-xs overflow-hidden">
                      <div
                        className="h-full transition-all duration-150"
                        style={{
                          width: `${Math.min(100, (selectedState.nitrateMgL / (critNo3 * 1.35)) * 100)}%`,
                          backgroundColor:
                            selectedState.nitrateMgL > critNo3
                              ? EDITORIAL_PALETTE.imperialClaret
                              : EDITORIAL_PALETTE.burnishedGold,
                        }}
                      />
                    </div>
                  </div>

                  {/* Pathogen */}
                  <div>
                    <div className="flex items-baseline justify-between text-xs mb-1">
                      <span className="font-medium text-[#0f172a]">Pathogen / Coliform Idx</span>
                      <span className="font-mono tabular-nums text-[#0f172a]">
                        {selectedState.pathogenIdx.toFixed(1)}{' '}
                        <span className="text-[#64748b]">/ {critPath}</span>
                        <span className="ml-2 font-semibold text-[#1d4e89]">
                          η={(selectedState.etaPathogen * 100).toFixed(0)}%
                        </span>
                      </span>
                    </div>
                    <div className="w-full h-1.5 bg-[#e2e8f0] rounded-xs overflow-hidden">
                      <div
                        className="h-full transition-all duration-150"
                        style={{
                          width: `${Math.min(100, (selectedState.pathogenIdx / (critPath * 1.35)) * 100)}%`,
                          backgroundColor:
                            selectedState.pathogenIdx > critPath
                              ? EDITORIAL_PALETTE.imperialClaret
                              : EDITORIAL_PALETTE.terracotta,
                        }}
                      />
                    </div>
                  </div>
                </div>
              </div>

              <div className="pt-3 border-t border-[#d6d3cb] text-xs text-[#475569] space-y-1.5">
                <div className="flex items-center justify-between">
                  <span>Dominant Failure Driver</span>
                  <span className="font-mono font-semibold text-[#0f172a]">
                    {selectedState.dominantConstituent}
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span>Scarcity Gap (UWSI − PSI)</span>
                  <span className="font-mono tabular-nums font-semibold text-[#9f1d35]">
                    +{(selectedState.usableScarcityIdx - selectedState.physScarcityIdx).toFixed(3)} (
                    {selectedState.underestimationPct.toFixed(0)}%)
                  </span>
                </div>
                <div className="pt-1.5 font-mono text-[10.5px] text-[#64748b] leading-relaxed">
                  UWSI = W / (Q · ∏ [1 + exp(κ_k(C_k − C_crit))]⁻¹)
                </div>
              </div>
            </div>
          </div>
        </EditorialFigure>

        {/* FIGURE 2: 24-Month Quantity-Quality Cascade & First-Flush Hydrograph */}
        <EditorialFigure
          kicker="AQUACASCADE  ·  TEMPORAL CASCADE HYDROGRAPH (OUTLET R5)"
          title={`Usable vs. Physical Water Scarcity Through Drought and Post-Drought First-Flush`}
          subtitle={`Monthly evolution of outlet discharge Q (m³/s), physical scarcity (PSI), and treatability-discounted usable scarcity (UWSI) over a 24-month drought–rewetting cycle (Space: Play/Pause · ←/→: scrub month).`}
          panelTitle="B. 24-Month Quantity–Quality Divergence & Hidden Scarcity Gap (H1 & H2)"
          sourceNote={`Source: AquaCascade Coupled Transport Simulation · ${sim.basin.name} (${sim.basin.basinId}).`}
          methodNote={`ΔQ=−${sim.params.lowFlowDeficitPct}% · ΔT=+${sim.params.heatwaveDeltaC.toFixed(1)}°C · D_dry=${sim.params.drySpellDays}d`}
          headerRight={
            <div className="flex items-center gap-2.5 mr-1">
              <button
                type="button"
                onClick={onTogglePlay}
                className="inline-flex items-center gap-1.5 px-3 py-1 text-[11px] font-medium text-white bg-[#1d4e89] hover:bg-[#163d6b] rounded-xs transition-colors whitespace-nowrap shrink-0"
              >
                {isPlaying ? <Pause className="w-3 h-3" /> : <Play className="w-3 h-3" />}
                {isPlaying ? 'Pause' : 'Play'}
              </button>
              <div className="flex items-center gap-2 w-36 sm:w-44">
                <input
                  type="range"
                  min={0}
                  max={23}
                  step={1}
                  value={activeMonth}
                  onChange={(e) => onSelectMonth(Number(e.target.value))}
                  aria-label="Select simulation month"
                  className="sci-slider"
                />
                <span className="text-[11px] font-mono tabular-nums font-semibold text-[#0f172a] w-12 text-right shrink-0">
                  {activePoint.label}
                </span>
              </div>
            </div>
          }
          onExportSvg={() =>
            downloadSvgElement(
              hydroSvgRef.current,
              `aquacascade_hydrograph_${sim.basin.basinId.toLowerCase()}.svg`
            )
          }
          onExportPng300={() =>
            downloadEditorialFigure300DpiPng({
              svgEl: hydroSvgRef.current,
              filename: `aquacascade_hydrograph_${sim.basin.basinId.toLowerCase()}_300dpi.png`,
              kicker: 'AQUACASCADE  ·  TEMPORAL CASCADE HYDROGRAPH (OUTLET R5)',
              title: `Usable vs. Physical Water Scarcity — ${sim.basin.name}`,
              subtitle: `Outlet discharge Q (m³/s), physical scarcity (PSI), and usable scarcity (UWSI) across drought and first-flush regimes.`,
              panelTitle: 'B. 24-Month Quantity–Quality Divergence & Hidden Scarcity Gap (H1 & H2)',
              sourceNote: `Source: AquaCascade Coupled Transport Simulation · ${sim.basin.basinId}.`,
              methodNote: `ΔQ=−${sim.params.lowFlowDeficitPct}% · ΔT=+${sim.params.heatwaveDeltaC.toFixed(1)}°C · 300 DPI`,
            })
          }
        >
          {/* Unified Horizontal Top-Center Editorial Legend Frame */}
          <div className="flex justify-center mb-2">
            <div className="inline-flex flex-wrap items-center gap-5 px-4 py-1.5 bg-[#ffffff] border border-[#d6d3cb] rounded-xs text-[11px] text-[#0f172a]">
              <span className="inline-flex items-center gap-1.5 font-medium">
                <span className="w-4 h-0.5 inline-block" style={{ backgroundColor: EDITORIAL_PALETTE.imperialClaret }} />
                Usable Scarcity (UWSI)
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span
                  className="w-4 h-0 inline-block border-t-2 border-dashed"
                  style={{ borderColor: EDITORIAL_PALETTE.obsidian }}
                />
                Physical Scarcity (PSI)
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-4 h-0.5 inline-block" style={{ backgroundColor: EDITORIAL_PALETTE.prussianBlue }} />
                Discharge Q (m³/s)
              </span>
              <span className="inline-flex items-center gap-1.5 text-[#475569]">
                <span
                  className="w-3 h-2.5 inline-block rounded-[1px]"
                  style={{ backgroundColor: 'rgba(159, 29, 53, 0.14)', border: '1px solid rgba(159, 29, 53, 0.35)' }}
                />
                Hidden Scarcity Gap (H1)
              </span>
            </div>
          </div>

          <div className="relative w-full overflow-x-auto bg-[#ffffff]">
            <svg
              ref={hydroSvgRef}
              viewBox={`0 0 ${chartW} ${chartH}`}
              className="w-full h-auto min-w-[640px] cursor-crosshair select-none block"
              onMouseLeave={() => setHoveredChartMonth(null)}
            >
              <rect width={chartW} height={chartH} fill="#ffffff" />

              {/* Subtle Episode Shading Bands */}
              <rect
                x={xScale(11)}
                y={pad.top}
                width={xScale(13.5) - xScale(11)}
                height={plotH}
                fill="#e5cca3"
                fillOpacity={0.28}
              />
              <rect
                x={xScale(13.5)}
                y={pad.top}
                width={xScale(15.5) - xScale(13.5)}
                height={plotH}
                fill="#b5383c"
                fillOpacity={0.11}
              />
              <text
                x={(xScale(11) + xScale(13.5)) / 2}
                y={pad.top - 8}
                textAnchor="middle"
                fill="#9a7332"
                fontSize="9"
                fontWeight="700"
                fontFamily="IBM Plex Mono, monospace"
              >
                COMPOUND PEAK
              </text>
              <text
                x={(xScale(13.5) + xScale(15.5)) / 2}
                y={pad.top - 8}
                textAnchor="middle"
                fill="#9f1d35"
                fontSize="9"
                fontWeight="700"
                fontFamily="IBM Plex Mono, monospace"
              >
                FIRST-FLUSH
              </text>

              {/* Subtle Light Gridlines (#e2e8f0, lw=0.7) */}
              {[0, 0.25, 0.5, 0.75, 1].map((frac) => {
                const y = pad.top + plotH * (1 - frac);
                const valS = maxScarcity * frac;
                const valQ = maxQ * frac;
                return (
                  <g key={frac}>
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
                      {valS.toFixed(2)}
                    </text>
                    <text
                      x={chartW - pad.right + 8}
                      y={y + 3.5}
                      textAnchor="start"
                      fill={EDITORIAL_PALETTE.prussianBlue}
                      fontSize="10"
                      fontFamily="IBM Plex Mono, monospace"
                    >
                      {valQ.toFixed(0)}
                    </text>
                  </g>
                );
              })}

              {/* Left & Bottom Spines Only (#94a3b8, lw=0.85) — Top spine removed */}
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

              {/* Axis Titles */}
              <text
                x={16}
                y={pad.top + plotH / 2}
                textAnchor="middle"
                transform={`rotate(-90 16 ${pad.top + plotH / 2})`}
                fill="#0f172a"
                fontSize="10.5"
                fontWeight="600"
              >
                Scarcity Index (W/Q)
              </text>
              <text
                x={chartW - 12}
                y={pad.top + plotH / 2}
                textAnchor="middle"
                transform={`rotate(90 ${chartW - 12} ${pad.top + plotH / 2})`}
                fill={EDITORIAL_PALETTE.prussianBlue}
                fontSize="10.5"
                fontWeight="600"
              >
                Discharge Q (m³/s)
              </text>

              {/* 5th-95th Percentile Uncertainty Ribbon */}
              {sim.params.uncertaintyBand && (
                <polygon
                  points={uncertaintyPolygon}
                  fill={EDITORIAL_PALETTE.prussianBlue}
                  fillOpacity={0.1}
                />
              )}

              {/* Hidden Scarcity Gap Fill */}
              <polygon points={gapPolygon} fill={EDITORIAL_PALETTE.imperialClaret} fillOpacity={0.13} />

              {/* Curves */}
              <path d={qPath} fill="none" stroke={EDITORIAL_PALETTE.prussianBlue} strokeWidth="1.9" />
              <path
                d={psiPath}
                fill="none"
                stroke={EDITORIAL_PALETTE.obsidian}
                strokeWidth="1.7"
                strokeDasharray="5 3"
              />
              <path d={uwsiPath} fill="none" stroke={EDITORIAL_PALETTE.imperialClaret} strokeWidth="2.3" />

              {/* White-centered editorial line markers every 2 months */}
              {sim.outletSeries.map((pt, idx) =>
                idx % 2 === 0 ? (
                  <g key={`mk-${pt.monthIndex}`}>
                    <circle
                      cx={xScale(idx)}
                      cy={yScarcity(pt.usableScarcityIdx)}
                      r="3"
                      fill="#ffffff"
                      stroke={EDITORIAL_PALETTE.imperialClaret}
                      strokeWidth="1.6"
                    />
                    <circle
                      cx={xScale(idx)}
                      cy={yFlow(pt.outletDischargeM3s)}
                      r="2.6"
                      fill="#ffffff"
                      stroke={EDITORIAL_PALETTE.prussianBlue}
                      strokeWidth="1.5"
                    />
                  </g>
                ) : null
              )}

              {/* White-bordered Antique-Gold Callout Pill pointing to First-Flush UWSI Peak */}
              {(() => {
                const peakX = xScale(14);
                const peakY = yScarcity(peakFlushPt.usableScarcityIdx);
                const boxX = Math.min(chartW - pad.right - 168, peakX + 34);
                const boxY = Math.max(pad.top + 8, Math.min(pad.top + 52, peakY - 12));
                return (
                  <g pointerEvents="none">
                    <line
                      x1={peakX + 4}
                      y1={peakY}
                      x2={boxX}
                      y2={boxY + 14}
                      stroke={EDITORIAL_PALETTE.goldHairline}
                      strokeWidth="1.1"
                    />
                    <rect
                      x={boxX}
                      y={boxY}
                      width="156"
                      height="32"
                      rx="3"
                      fill="#ffffff"
                      stroke={EDITORIAL_PALETTE.goldHairline}
                      strokeWidth="1"
                    />
                    <text
                      x={boxX + 8}
                      y={boxY + 13}
                      fill="#9a7332"
                      fontSize="8.8"
                      fontWeight="700"
                      fontFamily="IBM Plex Mono, monospace"
                    >
                      FIRST-FLUSH PEAK (H2)
                    </text>
                    <text
                      x={boxX + 8}
                      y={boxY + 25}
                      fill="#0f172a"
                      fontSize="9.5"
                      fontFamily="IBM Plex Mono, monospace"
                    >
                      UWSI {peakFlushPt.usableScarcityIdx.toFixed(2)} ({sim.hypotheses.h2FirstFlushRatio.toFixed(2)}×)
                    </text>
                  </g>
                );
              })()}

              {/* Active Probe Line + White-Centered Markers */}
              <line
                x1={xScale(probeMonth)}
                y1={pad.top}
                x2={xScale(probeMonth)}
                y2={pad.top + plotH}
                stroke={EDITORIAL_PALETTE.goldHairline}
                strokeWidth="1.2"
                strokeDasharray="3 2"
              />
              <circle
                cx={xScale(probeMonth)}
                cy={yScarcity(probePt.usableScarcityIdx)}
                r="4.5"
                fill="#ffffff"
                stroke={EDITORIAL_PALETTE.imperialClaret}
                strokeWidth="2.2"
              />
              <circle
                cx={xScale(probeMonth)}
                cy={yScarcity(probePt.physScarcityIdx)}
                r="4"
                fill="#ffffff"
                stroke={EDITORIAL_PALETTE.obsidian}
                strokeWidth="2"
              />
              <circle
                cx={xScale(probeMonth)}
                cy={yFlow(probePt.outletDischargeM3s)}
                r="4"
                fill="#ffffff"
                stroke={EDITORIAL_PALETTE.prussianBlue}
                strokeWidth="2"
              />

              {/* X-axis Ticks */}
              {sim.outletSeries.map((pt, idx) =>
                idx % 3 === 0 ? (
                  <text
                    key={pt.monthIndex}
                    x={xScale(idx)}
                    y={chartH - 12}
                    textAnchor="middle"
                    fill="#475569"
                    fontSize="10"
                    fontFamily="IBM Plex Mono, monospace"
                  >
                    {pt.label}
                  </text>
                ) : null
              )}

              {/* Interactive Hover/Click Hit Zones */}
              {sim.outletSeries.map((pt, idx) => (
                <rect
                  key={`hit-${pt.monthIndex}`}
                  x={xScale(idx) - plotW / 46}
                  y={pad.top}
                  width={plotW / 23}
                  height={plotH}
                  fill="transparent"
                  onMouseEnter={() => setHoveredChartMonth(idx)}
                  onClick={() => onSelectMonth(idx)}
                />
              ))}
            </svg>

            {/* Compact Alabaster Monospace Crosshair Readout */}
            <div className="mt-3 px-3.5 py-2 bg-[#f9f8f4] border border-[#d6d3cb] rounded-xs flex flex-wrap items-center justify-between gap-3 text-xs font-mono tabular-nums text-[#475569]">
              <div>
                Probe: <strong className="text-[#0f172a]">{probePt.label}</strong> ({probePt.phase})
              </div>
              <div className="flex flex-wrap items-center gap-4">
                <span>
                  Q = <strong style={{ color: EDITORIAL_PALETTE.prussianBlue }}>{probePt.outletDischargeM3s.toFixed(1)}</strong> m³/s
                </span>
                <span>
                  PSI = <strong className="text-[#0f172a]">{probePt.physScarcityIdx.toFixed(3)}</strong>
                </span>
                <span>
                  UWSI = <strong style={{ color: EDITORIAL_PALETTE.imperialClaret }}>{probePt.usableScarcityIdx.toFixed(3)}</strong>
                </span>
                <span>
                  TDS = <strong className="text-[#0f172a]">{probePt.tdsMgL.toFixed(0)}</strong> mg/L
                </span>
                <span>
                  NO₃⁻ = <strong className="text-[#0f172a]">{probePt.nitrateMgL.toFixed(1)}</strong> mg/L
                </span>
              </div>
            </div>
          </div>
        </EditorialFigure>

        <WtpDbpPanel sim={sim} activeMonth={activeMonth} />

        <SensitivityFrontierPanel
          params={sim.params}
          customBasins={customBasins}
          basinName={sim.basin.name}
        />
      </div>
    </div>
  );
};
