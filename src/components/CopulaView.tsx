import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Check, Copy } from 'lucide-react';
import {
  compute4DVineMetrics,
  computeAllBasinsCopulaSummary,
  computeAndReturnPeriod,
  computeConditionalVineDensity,
  computeCopulaGofTable,
  getEffectiveCopulaTheta,
  WARMING_PROFILES,
} from '../model/cascadeEngine';
import { BasinProfile, CascadeSimulationResult, CopulaFamily } from '../model/types';
import { EDITORIAL_PALETTE, sampleEditorialHeatRampRgb } from '../utils/editorialPalette';
import {
  downloadEditorialFigure300DpiPng,
  downloadSvgElement,
  generateCopulaLatex,
} from '../utils/exporters';
import { EditorialFigure } from './EditorialFigure';
import { GlobalRiskMap } from './GlobalRiskMap';
import { GlossaryTerm } from './GlossaryTerm';

interface CopulaViewProps {
  sim: CascadeSimulationResult;
  customBasins: BasinProfile[];
  copulaFamily: CopulaFamily;
  onChangeCopulaFamily: (fam: CopulaFamily) => void;
  onSelectBasin: (basinId: string) => void;
}

const FAMILIES: Array<{ id: CopulaFamily; label: string }> = [
  { id: 'gumbel', label: 'Gumbel' },
  { id: 'bb7', label: 'Joe–Clayton' },
  { id: 'clayton', label: 'Clayton' },
  { id: 'frank', label: 'Frank' },
];

const QUANTILE_THRESHOLDS: Array<{ u: number; label: string }> = [
  { u: 0.95, label: '95th (1.7y)' },
  { u: 0.98, label: '98th (4.2y)' },
  { u: 0.99, label: '99th (8.3y)' },
];

const TEMP_QUANTILES = [0.5, 0.8, 0.9, 0.95, 0.99];

export const CopulaView: React.FC<CopulaViewProps> = ({
  sim,
  customBasins,
  copulaFamily,
  onChangeCopulaFamily,
  onSelectBasin,
}) => {
  const [uCrit, setUCrit] = useState<number>(0.98);
  const [uTemp, setUTemp] = useState<number>(0.90);
  const [uDoc, setUDoc] = useState<number>(0.85);
  const [probe, setProbe] = useState<{ u1: number; u2: number }>({ u1: 0.98, u2: 0.98 });
  const [latexCopied, setLatexCopied] = useState(false);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const forestSvgRef = useRef<SVGSVGElement | null>(null);

  const effTheta = useMemo(
    () => getEffectiveCopulaTheta(sim.basin, sim.params.riparianShare, sim.params.warmingScenario),
    [sim.basin, sim.params.riparianShare, sim.params.warmingScenario]
  );

  const vineMetrics = useMemo(
    () =>
      compute4DVineMetrics(
        copulaFamily,
        sim.basin,
        sim.params.riparianShare,
        sim.params.warmingScenario,
        uTemp,
        uDoc,
        uCrit
      ),
    [copulaFamily, sim.basin, sim.params.riparianShare, sim.params.warmingScenario, uTemp, uDoc, uCrit]
  );

  const gofRows = useMemo(
    () =>
      computeCopulaGofTable(
        sim.basin,
        sim.params.riparianShare,
        sim.params.warmingScenario
      ),
    [sim.basin, sim.params.riparianShare, sim.params.warmingScenario]
  );

  const muTYr = 1 / 12;
  const benchRp = useMemo(
    () => computeAndReturnPeriod(copulaFamily, uCrit, uCrit, vineMetrics.theta4D, muTYr),
    [copulaFamily, uCrit, vineMetrics.theta4D]
  );

  const probeRp = useMemo(
    () => computeAndReturnPeriod(copulaFamily, probe.u1, probe.u2, vineMetrics.theta4D, muTYr),
    [copulaFamily, probe.u1, probe.u2, vineMetrics.theta4D]
  );

  const basinSummaries = useMemo(
    () =>
      computeAllBasinsCopulaSummary(
        copulaFamily,
        sim.basin.basinId,
        sim.params.riparianShare,
        sim.params.treatmentTier,
        uCrit,
        sim.params.warmingScenario,
        customBasins
      ),
    [
      copulaFamily,
      sim.basin.basinId,
      sim.params.riparianShare,
      sim.params.treatmentTier,
      uCrit,
      sim.params.warmingScenario,
      customBasins,
    ]
  );

  // Top 12 ranked basins (always including active basin) for legible forest plot
  const forestBasins = useMemo(() => {
    const sorted = [...basinSummaries].sort((a, b) => b.compoundBurdenMean - a.compoundBurdenMean);
    const top = sorted.slice(0, 12);
    if (!top.some((b) => b.basinId === sim.basin.basinId)) {
      const active = sorted.find((b) => b.basinId === sim.basin.basinId);
      if (active) top[top.length - 1] = active;
    }
    return top;
  }, [basinSummaries, sim.basin.basinId]);

  // Render conditional bivariate copula density using the 6-stop publication heat ramp
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const w = canvas.width;
    const h = canvas.height;
    const img = ctx.createImageData(w, h);
    const data = img.data;

    for (let py = 0; py < h; py++) {
      const u2 = 1 - (py + 0.5) / h;
      for (let px = 0; px < w; px++) {
        const u1 = (px + 0.5) / w;
        const { density } = computeConditionalVineDensity(copulaFamily, u1, u2, uTemp, effTheta * (1 + 0.24 * Math.max(0, (uDoc - 0.5) * 2)));
        const { cdf } = computeAndReturnPeriod(copulaFamily, u1, u2, vineMetrics.theta4D, muTYr);
        const norm = Math.min(1, Math.log1p(density * 1.45) / Math.log1p(14));

        // Joint AND return-period contours (1, 2, 5, 10, 25 yr)
        const jointP = Math.max(1e-5, 1 - u1 - u2 + cdf);
        const rpAnd = muTYr / jointP;
        const isContour =
          Math.abs(rpAnd - 1) < 0.04 ||
          Math.abs(rpAnd - 2) < 0.08 ||
          Math.abs(rpAnd - 5) < 0.22 ||
          Math.abs(rpAnd - 10) < 0.45 ||
          Math.abs(rpAnd - 25) < 1.1;

        let [r, g, b] = sampleEditorialHeatRampRgb(norm);

        // Soften lowest tail onto near-white paper so empty regions stay editorial
        if (norm < 0.14) {
          const blend = norm / 0.14;
          r = Math.round(255 + (r - 255) * blend);
          g = Math.round(255 + (g - 255) * blend);
          b = Math.round(255 + (b - 255) * blend);
        }

        if (isContour && rpAnd < 35) {
          r = Math.round(r * 0.42);
          g = Math.round(g * 0.42);
          b = Math.round(b * 0.48);
        }

        const idx = (py * w + px) * 4;
        data[idx] = r;
        data[idx + 1] = g;
        data[idx + 2] = b;
        data[idx + 3] = 255;
      }
    }

    ctx.putImageData(img, 0, 0);

    // Highlight upper-right extreme quadrant (u1 >= uCrit AND u2 >= uCrit)
    const cx = uCrit * w;
    const cy = (1 - uCrit) * h;

    ctx.strokeStyle = EDITORIAL_PALETTE.imperialClaret;
    ctx.lineWidth = 1.6;
    ctx.setLineDash([4, 3]);
    ctx.beginPath();
    ctx.moveTo(cx, 0);
    ctx.lineTo(cx, cy);
    ctx.lineTo(w, cy);
    ctx.stroke();
    ctx.setLineDash([]);

    // Active crosshair probe with white-centered obsidian marker
    const px = probe.u1 * w;
    const py = (1 - probe.u2) * h;
    ctx.strokeStyle = EDITORIAL_PALETTE.obsidian;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(px, 0);
    ctx.lineTo(px, h);
    ctx.moveTo(0, py);
    ctx.lineTo(w, py);
    ctx.stroke();

    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(px, py, 4.8, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = EDITORIAL_PALETTE.obsidian;
    ctx.lineWidth = 2;
    ctx.stroke();
  }, [copulaFamily, effTheta, uCrit, uTemp, uDoc, vineMetrics.theta4D, probe]);

  const handleCanvasMove = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const u1 = Math.min(0.995, Math.max(0.01, (e.clientX - rect.left) / rect.width));
    const u2 = Math.min(0.995, Math.max(0.01, 1 - (e.clientY - rect.top) / rect.height));
    setProbe({ u1, u2 });
  };

  const maxTheta = useMemo(
    () =>
      Math.ceil(
        Math.max(
          ...forestBasins.map((b) => Math.max(b.cumBetaCompRaw + 1.645 * b.seCompRaw, b.thetaCompQ95)),
          5.5
        )
      ),
    [forestBasins]
  );

  const riskCompressionFactor = benchRp.rpIndepYr / Math.max(0.1, benchRp.rpAndYr);
  const warmLabel = WARMING_PROFILES[sim.params.warmingScenario].label;

  // Forest Plot SVG Dimensions
  const fW = 560;
  const rowH = 34;
  const fPad = { top: 24, right: 98, bottom: 34, left: 146 };
  const fH = fPad.top + forestBasins.length * rowH + fPad.bottom;
  const fPlotW = fW - fPad.left - fPad.right;
  const fx = (val: number) => fPad.left + (Math.max(0, val) / maxTheta) * fPlotW;

  const handleCopyLatex = async () => {
    const tex = generateCopulaLatex(basinSummaries, uCrit);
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
      {/* Top 4-Column EVT KPI Strip (Workspace Shell Theme) */}
      <div className="grid grid-cols-2 xl:grid-cols-4 border-b border-[var(--border-hairline)] bg-[var(--bg-surface)]">
        <div className="p-4 border-r border-b xl:border-b-0 border-[var(--border-hairline)]">
          <div className="text-xs font-medium text-[var(--text-secondary)]">
            <GlossaryTerm term="lambda_u">Upper-Tail Dependence (λ_U)</GlossaryTerm>
          </div>
          <div className="mt-1 flex items-baseline gap-1.5">
            <span className="text-2xl font-mono tabular-nums font-semibold text-[var(--text-primary)]">
              {benchRp.lambdaU.toFixed(3)}
            </span>
            <span className="text-xs font-mono text-[var(--text-muted)]">θ={effTheta.toFixed(2)}</span>
          </div>
          <div className="mt-1 text-xs text-[var(--text-muted)]">
            Riparian {Math.round(sim.params.riparianShare * 100)}% · {WARMING_PROFILES[sim.params.warmingScenario].shortLabel}
          </div>
        </div>

        <div className="p-4 xl:border-r border-b xl:border-b-0 border-[var(--border-hairline)]">
          <div className="text-xs font-medium text-[var(--text-secondary)]">
            <GlossaryTerm term="t_and">AND-Joint Return Period (T_AND)</GlossaryTerm>
          </div>
          <div className="mt-1 flex items-baseline gap-1.5">
            <span className="text-2xl font-mono tabular-nums font-semibold text-[var(--accent-red)]">
              {benchRp.rpAndYr.toFixed(1)}
            </span>
            <span className="text-xs font-mono text-[var(--text-muted)]">yr</span>
          </div>
          <div className="mt-1 text-xs text-[var(--text-muted)]">
            At {Math.round(uCrit * 100)}th pct ({benchRp.rpMarginalYr.toFixed(2)}-yr marginal)
          </div>
        </div>

        <div className="p-4 border-r border-[var(--border-hairline)]">
          <div className="text-xs font-medium text-[var(--text-secondary)]">Independence Benchmark</div>
          <div className="mt-1 flex items-baseline gap-1.5">
            <span className="text-2xl font-mono tabular-nums font-semibold text-[var(--text-primary)]">
              {benchRp.rpIndepYr.toFixed(0)}
            </span>
            <span className="text-xs font-mono text-[var(--text-muted)]">yr</span>
          </div>
          <div className="mt-1 text-xs text-[var(--text-muted)]">Monthly μ_T = 1/12 yr uncoupled</div>
        </div>

        <div className="p-4">
          <div className="text-xs font-medium text-[var(--text-secondary)]">Hazard Compression Ratio</div>
          <div className="mt-1 flex items-baseline gap-1.5">
            <span className="text-2xl font-mono tabular-nums font-semibold text-[var(--text-primary)]">
              {riskCompressionFactor.toFixed(1)}×
            </span>
            <span className="text-xs font-mono text-[var(--text-muted)]">more frequent</span>
          </div>
          <div className="mt-1 text-xs text-[var(--text-muted)]">T_indep / T_AND tail coupling</div>
        </div>
      </div>

      {/* Interactive Copula Family & Threshold Control Bar */}
      <div className="px-5 py-3 bg-[var(--bg-elevated)] border-b border-[var(--border-hairline)] flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-1 p-1 bg-[var(--bg-inset)] rounded-xs">
          {FAMILIES.map((f) => (
            <button
              key={f.id}
              type="button"
              onClick={() => onChangeCopulaFamily(f.id)}
              className={`px-3 py-1 text-xs font-medium rounded-xs transition-colors whitespace-nowrap ${
                copulaFamily === f.id
                  ? 'bg-[var(--accent-red)] text-white'
                  : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-1 p-1 bg-[var(--bg-inset)] rounded-xs">
          {QUANTILE_THRESHOLDS.map((q) => (
            <button
              key={q.u}
              type="button"
              onClick={() => {
                setUCrit(q.u);
                setProbe({ u1: q.u, u2: q.u });
              }}
              className={`px-2.5 py-1 text-xs font-mono font-medium rounded-xs transition-colors whitespace-nowrap ${
                uCrit === q.u
                  ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] border border-[var(--border-hairline)]'
                  : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
              }`}
            >
              {q.label}
            </button>
          ))}
        </div>
        {/* 3D C-Vine Thermal Conditioning Selector */}
        <div className="flex items-center gap-1 p-1 bg-[var(--bg-inset)] rounded-xs" role="group" aria-label="Water temperature conditioning quantile">
          <span className="px-2 text-[11px] font-mono text-[var(--text-muted)]">T_w F₃:</span>
          {TEMP_QUANTILES.map((qt) => (
            <button
              key={qt}
              type="button"
              onClick={() => setUTemp(qt)}
              className={`px-2 py-1 text-xs font-mono rounded-xs transition-colors whitespace-nowrap ${
                uTemp === qt
                  ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] border border-[var(--border-hairline)]'
                  : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
              }`}
            >
              {Math.round(qt * 100)}th
            </button>
          ))}
        </div>
      </div>

      {/* White-Background Monograph Stage */}
      <div className="p-5 sm:p-6 space-y-6 bg-[var(--bg-canvas)] flex-1">
        {/* PANEL A: Equal Earth Global Basin Risk Map */}
        <GlobalRiskMap
          summaries={basinSummaries}
          activeBasinId={sim.basin.basinId}
          warmingScenario={sim.params.warmingScenario}
          uCrit={uCrit}
          onSelectBasin={onSelectBasin}
        />

        {/* PANELS B & C: Bivariate Copula Density Surface + Stata vs brms Forest Plot */}
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-stretch">
          {/* PANEL B: Bivariate Copula Density & Return-Period Surface */}
          <div className="xl:col-span-5 flex flex-col">
            <EditorialFigure
              kicker={`AQUACASCADE  ·  LAYER 3 EVT COPULA (${copulaFamily.toUpperCase()})`}
              title={`Joint Exceedance Density & Return-Period Contours`}
              subtitle={`Move cursor across (F₁, F₂) to probe simultaneous low-flow and quality spikes in ${sim.basin.name} (${warmLabel}).`}
              panelTitle="B. Bivariate Copula Surface & Joint AND-Return Contours"
              sourceNote="Source: AquaCascade R EVT Pipeline (R/01_copula_joint_extremes.R)."
              methodNote={`θ = ${effTheta.toFixed(2)} · λ_U = ${benchRp.lambdaU.toFixed(3)}`}
              onExportPng300={() =>
                downloadEditorialFigure300DpiPng({
                  canvasEl: canvasRef.current,
                  filename: `aquacascade_copula_${sim.basin.basinId.toLowerCase()}_${copulaFamily}_300dpi.png`,
                  kicker: `AQUACASCADE  ·  LAYER 3 EVT COPULA (${copulaFamily.toUpperCase()})`,
                  title: `Joint Exceedance Density — ${sim.basin.name}`,
                  subtitle: `Bivariate ${copulaFamily} copula density and AND-return-period contours (μ_T = 1/12 yr; ${warmLabel}).`,
                  panelTitle: 'B. Bivariate Copula Density & Joint Extreme Quadrant (u ≥ 0.98)',
                  sourceNote: 'Source: AquaCascade R EVT Pipeline (R/01_copula_joint_extremes.R).',
                  methodNote: `θ = ${effTheta.toFixed(2)} · λ_U = ${benchRp.lambdaU.toFixed(3)} · 300 DPI`,
                })
              }
            >
              <div className="flex items-center justify-center gap-3 py-1">
                <div className="text-[11px] font-mono text-[#475569] [writing-mode:vertical-rl] rotate-180 text-center shrink-0">
                  Quality Spike CDF F₂(C_max) →
                </div>
                <div className="flex-1 max-w-[360px]">
                  <canvas
                    ref={canvasRef}
                    width={340}
                    height={340}
                    onMouseMove={handleCanvasMove}
                    onClick={handleCanvasMove}
                    className="w-full aspect-square border border-[#94a3b8] rounded-[1px] cursor-crosshair block"
                  />
                  <div className="flex justify-between text-[10px] font-mono text-[#475569] mt-1.5">
                    <span>0.00</span>
                    <span>Low-Flow Severity CDF F₁(−Q_min) →</span>
                    <span>1.00</span>
                  </div>
                </div>
              </div>

              {/* Alabaster Crosshair Probe Card */}
              <div className="mt-4 px-3.5 py-2.5 bg-[#f9f8f4] border border-[#d6d3cb] rounded-xs grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs font-mono tabular-nums">
                <div>
                  <div className="text-[#64748b] text-[10px]">Probe (u₁, u₂)</div>
                  <div className="font-semibold text-[#0f172a] mt-0.5">
                    ({probe.u1.toFixed(2)}, {probe.u2.toFixed(2)})
                  </div>
                </div>
                <div>
                  <div className="text-[#64748b] text-[10px]">C(u₁, u₂)</div>
                  <div className="font-semibold text-[#0f172a] mt-0.5">{probeRp.cdf.toFixed(4)}</div>
                </div>
                <div>
                  <div className="text-[#64748b] text-[10px]">T_AND Joint</div>
                  <div className="font-semibold text-[#9f1d35] mt-0.5">{probeRp.rpAndYr.toFixed(1)} yr</div>
                </div>
                <div>
                  <div className="text-[#64748b] text-[10px]">T_indep Null</div>
                  <div className="font-semibold text-[#475569] mt-0.5">
                    {probeRp.rpIndepYr > 9999 ? '>9999' : probeRp.rpIndepYr.toFixed(0)} yr
                  </div>
                </div>
              </div>

              {/* 4D R-Vine Tree Schematic (Low-Flow Q — Water Temp T — DOC/TDS — Quality Spike) */}
              <div className="mt-3 p-3 bg-[#f9f8f4] border border-[#d6d3cb] rounded-xs">
                <div className="flex flex-wrap items-center justify-between gap-2 text-[10.5px] font-mono text-[#9a7332] font-bold uppercase tracking-wider mb-1.5">
                  <span>4D R-Vine (F₃ Temp={Math.round(uTemp * 100)}th · F₄ DOC={Math.round(uDoc * 100)}th)</span>
                  <span>θ_4D = {vineMetrics.theta4D.toFixed(2)}</span>
                </div>
                <div className="flex items-center gap-1.5 mb-2 text-[10.5px] font-mono text-[#475569]">
                  <span>DOC F₄:</span>
                  {[0.5, 0.85, 0.95].map((qd) => (
                    <button
                      key={qd}
                      type="button"
                      onClick={() => setUDoc(qd)}
                      className={`px-1.5 py-0.5 rounded-xs border ${
                        uDoc === qd ? 'bg-[#0f172a] text-white border-[#0f172a]' : 'bg-white border-[#d6d3cb]'
                      }`}
                    >
                      {Math.round(qd * 100)}th
                    </button>
                  ))}
                </div>
                <svg viewBox="0 0 460 76" className="w-full h-auto select-none" role="img" aria-label="4-node R-Vine dependency tree">
                  <line x1={88} y1={34} x2={122} y2={34} stroke={EDITORIAL_PALETTE.prussianBlue} strokeWidth={1.8} />
                  <line x1={206} y1={34} x2={240} y2={34} stroke={EDITORIAL_PALETTE.burnishedGold} strokeWidth={1.8} />
                  <line x1={324} y1={34} x2={358} y2={34} stroke={EDITORIAL_PALETTE.imperialClaret} strokeWidth={1.8} />
                  <text x={105} y={24} textAnchor="middle" fontSize={8.5} className="font-mono" fill={EDITORIAL_PALETTE.prussianBlue}>{vineMetrics.tauFlowTemp.toFixed(2)}</text>
                  <text x={223} y={24} textAnchor="middle" fontSize={8.5} className="font-mono" fill={EDITORIAL_PALETTE.burnishedGold}>{vineMetrics.tauDocTemp.toFixed(2)}</text>
                  <text x={341} y={24} textAnchor="middle" fontSize={8.5} className="font-mono" fill={EDITORIAL_PALETTE.imperialClaret}>{vineMetrics.tauQualDoc.toFixed(2)}</text>
                  <rect x={8} y={20} width={80} height={28} rx={3} fill="#ffffff" stroke={EDITORIAL_PALETTE.alabasterBorder} />
                  <text x={48} y={38} textAnchor="middle" fontSize={9.5} fontWeight={600} fill={EDITORIAL_PALETTE.obsidian}>Flow (−Q)</text>
                  <rect x={122} y={20} width={84} height={28} rx={3} fill="#ffffff" stroke={EDITORIAL_PALETTE.goldHairline} />
                  <text x={164} y={38} textAnchor="middle" fontSize={9.5} fontWeight={700} fill={EDITORIAL_PALETTE.goldKicker}>Temp T_w</text>
                  <rect x={240} y={20} width={84} height={28} rx={3} fill="#ffffff" stroke={EDITORIAL_PALETTE.goldHairline} />
                  <text x={282} y={38} textAnchor="middle" fontSize={9.5} fontWeight={700} fill={EDITORIAL_PALETTE.burnishedGold}>DOC / TDS</text>
                  <rect x={358} y={20} width={94} height={28} rx={3} fill="#ffffff" stroke={EDITORIAL_PALETTE.alabasterBorder} />
                  <text x={405} y={38} textAnchor="middle" fontSize={9.5} fontWeight={600} fill={EDITORIAL_PALETTE.obsidian}>Qual Spike</text>
                  <text x={230} y={66} textAnchor="middle" fontSize={9.5} className="font-mono" fill={EDITORIAL_PALETTE.subtitleSlate}>
                    τ(Q,Qual)={vineMetrics.tauFlowQual.toFixed(2)} · λ_U(4D)={vineMetrics.lambdaU4D.toFixed(3)} · T_AND(4D)={vineMetrics.rpAnd4DYr.toFixed(1)} yr
                  </text>
                </svg>
              </div>
            </EditorialFigure>
          </div>

          {/* PANEL C: Stata Conley-HAC vs brms Hierarchical Posterior SVG Forest Plot */}
          <div className="xl:col-span-7 flex flex-col">
            <EditorialFigure
              kicker="AQUACASCADE  ·  HIERARCHICAL BAYESIAN PARTIAL POOLING"
              title="Treatment-Tier Buffering Asymmetry (Stata DLM vs. brms Posterior)"
              subtitle="Comparison of raw basin-level Stata Conley-HAC estimates (±90% CI) against hierarchical brms shrinkage posteriors (90% CrI) across top exposed basins (click any row to switch basin)."
              panelTitle="C. Cumulative Compound Elasticity θ_comp & Expected Annual Burden"
              sourceNote="Source: AquaCascade R brms Meta-Regression (03_joint_return_periods.parquet)."
              methodNote="Burden = (1 / T_AND) × 4.2 × E[θ_comp | riparian, tier]"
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
              onExportSvg={() =>
                downloadSvgElement(
                  forestSvgRef.current,
                  `aquacascade_brms_forest_${sim.params.warmingScenario}.svg`
                )
              }
              onExportPng300={() =>
                downloadEditorialFigure300DpiPng({
                  svgEl: forestSvgRef.current,
                  filename: `aquacascade_brms_forest_${sim.params.warmingScenario}_300dpi.png`,
                  kicker: 'AQUACASCADE  ·  HIERARCHICAL BAYESIAN PARTIAL POOLING',
                  title: 'Treatment-Tier Buffering Asymmetry (Stata DLM vs. brms Posterior)',
                  subtitle: `Raw basin-level Stata Conley-HAC (±90% CI) vs. hierarchical brms posteriors (90% CrI) under ${warmLabel}.`,
                  panelTitle: 'C. Cumulative Compound Elasticity θ_comp & Joint Return Periods',
                  sourceNote: 'Source: AquaCascade R brms Meta-Regression (03_joint_return_periods.parquet).',
                  methodNote: 'Burden = (1/T_AND) × 4.2 × E[θ_comp] · 300 DPI',
                })
              }
            >
              {/* Unified Editorial Legend Box */}
              <div className="flex justify-center mb-2">
                <div className="inline-flex flex-wrap items-center gap-4 px-3.5 py-1.5 bg-[#ffffff] border border-[#d6d3cb] rounded-xs text-[11px] text-[#0f172a]">
                  <span className="inline-flex items-center gap-1.5">
                    <span className="w-2.5 h-2.5 rounded-full border-2 border-[#475569] bg-[#ffffff] inline-block" />
                    Stata Conley-HAC (±90% CI)
                  </span>
                  <span className="inline-flex items-center gap-1.5 font-medium" style={{ color: EDITORIAL_PALETTE.imperialClaret }}>
                    <span className="w-2.5 h-2.5 rounded-full inline-block" style={{ backgroundColor: EDITORIAL_PALETTE.imperialClaret }} />
                    Basic (<GlossaryTerm term="brms" onLightPaper>brms</GlossaryTerm>)
                  </span>
                  <span className="inline-flex items-center gap-1.5 font-medium" style={{ color: EDITORIAL_PALETTE.burnishedGold }}>
                    <span className="w-2.5 h-2.5 rounded-full inline-block" style={{ backgroundColor: EDITORIAL_PALETTE.burnishedGold }} />
                    Conventional
                  </span>
                  <span className="inline-flex items-center gap-1.5 font-medium" style={{ color: EDITORIAL_PALETTE.prussianBlue }}>
                    <span className="w-2.5 h-2.5 rounded-full inline-block" style={{ backgroundColor: EDITORIAL_PALETTE.prussianBlue }} />
                    Advanced
                  </span>
                </div>
              </div>

              <div className="w-full overflow-x-auto bg-[#ffffff]">
                <svg
                  ref={forestSvgRef}
                  viewBox={`0 0 ${fW} ${fH}`}
                  className="w-full h-auto min-w-[500px] select-none block"
                >
                  <rect width={fW} height={fH} fill="#ffffff" />

                  {/* Vertical Gridlines */}
                  {Array.from({ length: maxTheta + 1 }, (_, i) => i).map((tick) => (
                    <g key={tick}>
                      <line
                        x1={fx(tick)}
                        y1={fPad.top}
                        x2={fx(tick)}
                        y2={fH - fPad.bottom}
                        stroke={EDITORIAL_PALETTE.gridline}
                        strokeWidth="0.7"
                      />
                      <text
                        x={fx(tick)}
                        y={fH - 12}
                        textAnchor="middle"
                        fill="#475569"
                        fontSize="10"
                        fontFamily="IBM Plex Mono, monospace"
                      >
                        {tick}
                      </text>
                    </g>
                  ))}

                  {/* Bottom & Left Spines Only (#94a3b8, lw=0.85) */}
                  <line
                    x1={fPad.left}
                    y1={fPad.top}
                    x2={fPad.left}
                    y2={fH - fPad.bottom}
                    stroke={EDITORIAL_PALETTE.axisSpine}
                    strokeWidth="0.85"
                  />
                  <line
                    x1={fPad.left}
                    y1={fH - fPad.bottom}
                    x2={fW - fPad.right}
                    y2={fH - fPad.bottom}
                    stroke={EDITORIAL_PALETTE.axisSpine}
                    strokeWidth="0.85"
                  />

                  <text
                    x={fPad.left + fPlotW / 2}
                    y={fH - 1}
                    textAnchor="middle"
                    fill="#64748b"
                    fontSize="9.5"
                    fontFamily="IBM Plex Sans, sans-serif"
                  >
                    Cumulative Compound Elasticity θ_comp (L = 0–2)
                  </text>

                  {/* Basin Rows */}
                  {forestBasins.map((b, idx) => {
                    const yMid = fPad.top + idx * rowH + rowH / 2;
                    const isSelected = b.basinId === sim.basin.basinId;
                    const rawLow = Math.max(0, b.cumBetaCompRaw - 1.645 * b.seCompRaw);
                    const rawHigh = b.cumBetaCompRaw + 1.645 * b.seCompRaw;
                    const tierStroke =
                      b.treatmentTier === 'basic'
                        ? EDITORIAL_PALETTE.imperialClaret
                        : b.treatmentTier === 'conventional'
                          ? EDITORIAL_PALETTE.burnishedGold
                          : EDITORIAL_PALETTE.prussianBlue;

                    return (
                      <g
                        key={b.basinId}
                        onClick={() => onSelectBasin(b.basinId)}
                        className="cursor-pointer"
                      >
                        {isSelected && (
                          <rect
                            x={4}
                            y={yMid - rowH / 2 + 2}
                            width={fW - 8}
                            height={rowH - 4}
                            rx={2}
                            fill={EDITORIAL_PALETTE.alabasterIvory}
                            stroke={EDITORIAL_PALETTE.goldHairline}
                            strokeWidth="0.9"
                          />
                        )}

                        {/* Basin Name + ISO */}
                        <text
                          x={fPad.left - 8}
                          y={yMid - 1}
                          textAnchor="end"
                          fill="#0f172a"
                          fontSize="10.5"
                          fontWeight={isSelected ? '700' : '600'}
                        >
                          {b.name.length > 18 ? `${b.name.slice(0, 17)}…` : b.name}
                        </text>
                        <text
                          x={fPad.left - 8}
                          y={yMid + 10}
                          textAnchor="end"
                          fill="#64748b"
                          fontSize="8.8"
                          fontFamily="IBM Plex Mono, monospace"
                        >
                          {b.regionIso} · {b.treatmentTier.slice(0, 4)} · T={b.rpJointAndYr.toFixed(1)}y
                        </text>

                        {/* Stata Conley-HAC 90% CI (upper track) */}
                        <line
                          x1={fx(rawLow)}
                          y1={yMid - 5}
                          x2={fx(rawHigh)}
                          y2={yMid - 5}
                          stroke="#64748b"
                          strokeWidth="1.2"
                        />
                        <circle
                          cx={fx(b.cumBetaCompRaw)}
                          cy={yMid - 5}
                          r="3.2"
                          fill="#ffffff"
                          stroke="#475569"
                          strokeWidth="1.6"
                        />

                        {/* brms Hierarchical Posterior 90% CrI (lower track) */}
                        <line
                          x1={fx(b.thetaCompQ05)}
                          y1={yMid + 5}
                          x2={fx(b.thetaCompQ95)}
                          y2={yMid + 5}
                          stroke={tierStroke}
                          strokeWidth="2.2"
                        />
                        <circle
                          cx={fx(b.thetaCompMean)}
                          cy={yMid + 5}
                          r="4"
                          fill={tierStroke}
                          stroke="#ffffff"
                          strokeWidth="1.2"
                        />

                        {/* Right Numeric Readout */}
                        <text
                          x={fW - fPad.right + 10}
                          y={yMid + 3}
                          fill="#0f172a"
                          fontSize="9.5"
                          fontWeight="600"
                          fontFamily="IBM Plex Mono, monospace"
                        >
                          {b.thetaCompMean.toFixed(2)}{' '}
                          <tspan fill="#64748b" fontWeight="400">
                            [{b.thetaCompQ05.toFixed(1)},{b.thetaCompQ95.toFixed(1)}]
                          </tspan>
                        </text>
                      </g>
                    );
                  })}
                </svg>
              </div>
            </EditorialFigure>
          </div>
        </div>

        {/* PANEL D: Formal Copula Model Selection & Goodness-of-Fit Table */}
        <EditorialFigure
          kicker="AQUACASCADE · MODEL SELECTION & GOODNESS-OF-FIT"
          title={`Copula Family Comparison & Cramér–von Mises Diagnostics — ${sim.basin.name}`}
          subtitle="Information criteria (AIC, BIC) and Cramér–von Mises (CvM) bootstrap p-values comparing symmetric, lower-tail, bivariate EVT, and 4D R-Vine specifications."
          sourceNote="Source: AquaCascade R VineCopula GoF Contract"
          methodNote="Best-fitting specification highlighted"
        >
          <div className="overflow-x-auto">
            <table className="w-full text-xs border-collapse">
              <thead>
                <tr className="border-b-2 border-[#0f172a] bg-[#f9f8f4] text-[#475569] font-mono">
                  <th className="py-2 px-3 text-left">Copula Specification</th>
                  <th className="py-2 px-3 text-right">LogLik</th>
                  <th className="py-2 px-3 text-right">AIC</th>
                  <th className="py-2 px-3 text-right">BIC</th>
                  <th className="py-2 px-3 text-right">CvM Stat</th>
                  <th className="py-2 px-3 text-right">p-value</th>
                  <th className="py-2 px-3 text-right">λ_U (98th)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#e2e8f0] tabular-nums">
                {gofRows.map((row) => (
                  <tr key={row.family} className={row.bestFit ? 'bg-[#f9f8f4] font-semibold' : ''}>
                    <td className="py-2 px-3 text-[#0f172a]">
                      {row.label} {row.bestFit && <span className="ml-1 text-[10px] font-mono text-[#9a7332]">★ BEST</span>}
                    </td>
                    <td className="py-2 px-3 text-right font-mono">{row.logLik.toFixed(1)}</td>
                    <td className="py-2 px-3 text-right font-mono">{row.aic.toFixed(1)}</td>
                    <td className="py-2 px-3 text-right font-mono">{row.bic.toFixed(1)}</td>
                    <td className="py-2 px-3 text-right font-mono">{row.cvmStat.toFixed(3)}</td>
                    <td className="py-2 px-3 text-right font-mono" style={{ color: row.cvmPValue >= 0.1 ? EDITORIAL_PALETTE.emeraldTeal : EDITORIAL_PALETTE.imperialClaret }}>
                      {row.cvmPValue.toFixed(2)}
                    </td>
                    <td className="py-2 px-3 text-right font-mono">{row.lambdaU.toFixed(3)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </EditorialFigure>
      </div>
    </div>
  );
};
