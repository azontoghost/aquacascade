import JSZip from 'jszip';
import {
  buildParquetContractTables,
  computeAndReturnPeriod,
  computeAllBasinsCopulaSummary,
  computeCopulaGofTable,
  computeDistributedLagModel,
  computeSobolIndices,
  getEffectiveCopulaTheta,
  rowsToCsvString,
  WARMING_PROFILES,
} from '../model/cascadeEngine';
import { PIPELINE_SCRIPTS } from '../model/pipelineCode';
import {
  BasinCopulaSummary,
  BasinProfile,
  CascadeSimulationResult,
  CopulaFamily,
  EconometricsMode,
  HeterogeneityCell,
  RiskCardAspect,
} from '../model/types';
import { EDITORIAL_PALETTE } from './editorialPalette';

function triggerDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

/**
 * Exports any SVG DOM node as a standalone publication vector .svg file on a pure white background
 */
export function downloadSvgElement(svgEl: SVGSVGElement | null, filename: string): void {
  if (!svgEl) return;
  const clone = svgEl.cloneNode(true) as SVGSVGElement;
  clone.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
  const style = document.createElementNS('http://www.w3.org/2000/svg', 'style');
  style.textContent = `
    text { font-family: "IBM Plex Sans", -apple-system, sans-serif; }
    .font-serif { font-family: "Source Serif 4", Georgia, serif; }
    .font-mono { font-family: "IBM Plex Mono", monospace; }
  `;
  clone.insertBefore(style, clone.firstChild);
  const serializer = new XMLSerializer();
  const source = '<?xml version="1.0" standalone="no"?>\n' + serializer.serializeToString(clone);
  triggerDownload(new Blob([source], { type: 'image/svg+xml;charset=utf-8' }), filename);
}

interface EditorialPngExportOptions {
  svgEl?: SVGSVGElement | null;
  canvasEl?: HTMLCanvasElement | null;
  filename: string;
  kicker: string;
  title: string;
  subtitle: string;
  panelTitle?: string;
  sourceNote: string;
  methodNote: string;
}

/**
 * Renders any SVG or Canvas figure inside the unified White-Background Publication
 * Monograph Frame at crisp 300 DPI (3x oversampled print canvas ~ 3000px wide)
 */
export function downloadEditorialFigure300DpiPng(opts: EditorialPngExportOptions): void {
  const { svgEl, canvasEl, filename, kicker, title, subtitle, panelTitle, sourceNote, methodNote } =
    opts;
  if (!svgEl && !canvasEl) return;

  const scale = 3; // 300 DPI print scaling (96 -> ~288-300 DPI)
  const logicalW = 1040;
  const padX = 48;
  const headerH = panelTitle ? 148 : 122;
  const footerH = 44;

  const renderComposed = (img: HTMLImageElement | HTMLCanvasElement, srcW: number, srcH: number) => {
    const plotW = logicalW - padX * 2;
    const aspect = srcH / Math.max(1, srcW);
    const plotH = Math.round(plotW * aspect);
    const logicalH = headerH + plotH + footerH + 20;

    const out = document.createElement('canvas');
    out.width = logicalW * scale;
    out.height = logicalH * scale;
    const ctx = out.getContext('2d');
    if (!ctx) return;

    ctx.scale(scale, scale);

    // Pure white canvas (#ffffff)
    ctx.fillStyle = EDITORIAL_PALETTE.canvasWhite;
    ctx.fillRect(0, 0, logicalW, logicalH);

    // Uppercase spaced antique-gold kicker (#9a7332)
    ctx.fillStyle = EDITORIAL_PALETTE.goldKicker;
    ctx.font = '700 10.5px "IBM Plex Sans", "Segoe UI", sans-serif';
    ctx.fillText(kicker.toUpperCase(), padX, 34);

    // Main editorial serif title (#0f172a)
    ctx.fillStyle = EDITORIAL_PALETTE.obsidian;
    ctx.font = '700 20px "Source Serif 4", Georgia, serif';
    ctx.fillText(title, padX, 62, logicalW - padX * 2);

    // Full-width antique-gold horizontal hairline (#b08d57)
    ctx.strokeStyle = EDITORIAL_PALETTE.goldHairline;
    ctx.globalAlpha = 0.65;
    ctx.lineWidth = 0.9;
    ctx.beginPath();
    ctx.moveTo(padX, 74);
    ctx.lineTo(logicalW - padX, 74);
    ctx.stroke();
    ctx.globalAlpha = 1;

    // Muted slate subtitle (#475569)
    ctx.fillStyle = EDITORIAL_PALETTE.subtitleSlate;
    ctx.font = '400 11.5px "IBM Plex Sans", sans-serif';
    ctx.fillText(subtitle, padX, 95, logicalW - padX * 2);

    if (panelTitle) {
      ctx.fillStyle = EDITORIAL_PALETTE.obsidian;
      ctx.font = '700 13px "Source Serif 4", Georgia, serif';
      ctx.fillText(panelTitle, padX, 126, logicalW - padX * 2);
    }

    // Draw primary figure graphic cleanly
    ctx.drawImage(img, padX, headerH, plotW, plotH);

    // Bottom micro-footer hairline & left/right captions (#64748b)
    const footY = logicalH - footerH;
    ctx.strokeStyle = EDITORIAL_PALETTE.gridline;
    ctx.lineWidth = 0.8;
    ctx.beginPath();
    ctx.moveTo(padX, footY);
    ctx.lineTo(logicalW - padX, footY);
    ctx.stroke();

    ctx.fillStyle = EDITORIAL_PALETTE.footerSlate;
    ctx.font = '400 9.5px "IBM Plex Sans", sans-serif';
    ctx.fillText(sourceNote, padX, footY + 22);

    ctx.font = '400 9.5px "IBM Plex Mono", monospace';
    const rightW = ctx.measureText(methodNote).width;
    ctx.fillText(methodNote, logicalW - padX - rightW, footY + 22);

    out.toBlob((blob) => {
      if (blob) triggerDownload(blob, filename);
    }, 'image/png');
  };

  if (canvasEl) {
    renderComposed(canvasEl, canvasEl.width, canvasEl.height);
    return;
  }

  if (svgEl) {
    const vb = svgEl.viewBox.baseVal;
    const srcW = vb && vb.width ? vb.width : svgEl.clientWidth || 860;
    const srcH = vb && vb.height ? vb.height : svgEl.clientHeight || 420;
    const clone = svgEl.cloneNode(true) as SVGSVGElement;
    clone.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
    clone.setAttribute('width', String(srcW * 2));
    clone.setAttribute('height', String(srcH * 2));
    const serializer = new XMLSerializer();
    const svgStr = serializer.serializeToString(clone);
    const blob = new Blob([svgStr], { type: 'image/svg+xml;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const img = new Image();
    img.onload = () => {
      renderComposed(img, srcW, srcH);
      URL.revokeObjectURL(url);
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
    };
    img.src = url;
  }
}

/**
 * Generates publication-ready booktabs LaTeX table for Econometrics H3 Heterogeneity Matrix
 */
export function generateEconometricsLatex(
  basinName: string,
  outcomeLabel: string,
  cells: HeterogeneityCell[]
): string {
  const rows = cells
    .map(
      (c) =>
        `    ${c.treatmentTier.charAt(0).toUpperCase() + c.treatmentTier.slice(1)} & ${c.riparianBand.replace('%', '\\%')} & +${c.compoundElasticity.toFixed(2)} & (${c.seConley.toFixed(2)}) & ${c.upperTailDep.toFixed(3)} & ${c.relativeRiskMultiplier.toFixed(2)}$\\times$ \\\\`
    )
    .join('\n');

  return `\\begin{table}[htbp]
  \\centering
  \\caption{Compound Quantity--Quality Elasticity ($\\sum \\beta_3$) and Tail Dependence across Infrastructure and Riparian Tiers (${basinName}; Outcome: ${outcomeLabel})}
  \\label{tab:aquacascade_h3}
  \\begin{tabular}{llrrrr}
    \\toprule
    Treatment Tier & Riparian Buffer & $\\sum \\hat{\\beta}_3$ & Conley HAC SE & $\\lambda_U$ & Rel. Loss \\\\
    \\midrule
${rows}
    \\bottomrule
  \\end{tabular}
  \\vspace{4pt}
  \\begin{minipage}{0.92\\linewidth}\\footnotesize
    \\textit{Notes:} Estimated via \\texttt{aqua\\_compound\\_dlm.ado} with alternating-projections two-way fixed effects and Bartlett-kernel Conley spatial-temporal HAC standard errors (150 km spatial cutoff, 3-month temporal lag).
  \\end{minipage}
\\end{table}`;
}

/**
 * Generates publication-ready booktabs LaTeX table for Layer 3 Basin Return Periods
 */
export function generateCopulaLatex(summaries: BasinCopulaSummary[], uCrit: number): string {
  const rows = summaries
    .slice(0, 12)
    .map(
      (b) =>
        `    ${b.name} (${b.regionIso}) & ${b.treatmentTier.charAt(0).toUpperCase() + b.treatmentTier.slice(1)} & ${(b.riparianForestShare * 100).toFixed(0)}\\% & ${b.upperTailDep.toFixed(3)} & ${b.rpJointAndYr.toFixed(1)} & ${b.thetaCompMean.toFixed(2)} [${b.thetaCompQ05.toFixed(2)}, ${b.thetaCompQ95.toFixed(2)}] & ${b.compoundBurdenMean.toFixed(2)} \\\\`
    )
    .join('\n');

  return `\\begin{table}[htbp]
  \\centering
  \\caption{Bivariate EVT Copula Upper-Tail Dependence, Joint AND-Return Periods ($u=${uCrit.toFixed(2)}$), and Hierarchical Bayesian Compound Burden}
  \\label{tab:aquacascade_copula}
  \\begin{tabular}{llrrrrr}
    \\toprule
    River Basin & Tier & Riparian & $\\lambda_U$ & $T_{\\text{AND}}$ (yr) & $\\theta_{\\text{brms}}$ [90\\% CrI] & Burden \\\\
    \\midrule
${rows}
    \\bottomrule
  \\end{tabular}
\\end{table}`;
}

function drawDeterministicQrBadge(
  ctx: CanvasRenderingContext2D,
  seedStr: string,
  x: number,
  y: number,
  size: number
): void {
  const cells = 11;
  const cellSize = size / cells;
  let hash = 2166136261;
  for (let i = 0; i < seedStr.length; i++) {
    hash ^= seedStr.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  ctx.fillStyle = EDITORIAL_PALETTE.canvasWhite;
  ctx.fillRect(x - 4, y - 4, size + 8, size + 8);
  ctx.strokeStyle = EDITORIAL_PALETTE.alabasterBorder;
  ctx.lineWidth = 1;
  ctx.strokeRect(x - 4, y - 4, size + 8, size + 8);

  const isFinder = (r: number, c: number) =>
    (r < 3 && c < 3) || (r < 3 && c >= cells - 3) || (r >= cells - 3 && c < 3);

  for (let r = 0; r < cells; r++) {
    for (let c = 0; c < cells; c++) {
      let filled = false;
      if (isFinder(r, c)) {
        const lr = r < 3 ? r : r - (cells - 3);
        const lc = c < 3 ? c : c - (cells - 3);
        filled = lr === 0 || lr === 2 || lc === 0 || lc === 2 || (lr === 1 && lc === 1);
      } else {
        const bit = ((hash >>> ((r * cells + c) % 24)) ^ (r * 7 + c * 13)) & 1;
        filled = bit === 1;
      }
      if (filled) {
        ctx.fillStyle = EDITORIAL_PALETTE.obsidian;
        ctx.fillRect(x + c * cellSize, y + r * cellSize, cellSize - 0.4, cellSize - 0.4);
      }
    }
  }
}

/**
 * Generates a crisp 300-DPI-ready White-Background Basin Risk Brief PNG Card
 * in 16:9 (slides/social), 1:1 (square social), or A4 (executive print) aspect ratios.
 */
export function downloadRiskCardPng(
  sim: CascadeSimulationResult,
  activeMonth: number,
  copulaFamily: CopulaFamily,
  aspect: RiskCardAspect = '16:9',
  shareUrl?: string
): void {
  const dims: Record<RiskCardAspect, { w: number; h: number; scale: number }> = {
    '16:9': { w: 1200, h: 630, scale: 2 },
    '1:1': { w: 1080, h: 1080, scale: 2 },
    a4: { w: 1240, h: 1754, scale: 2 },
  };
  const { w: W, h: H, scale } = dims[aspect];
  const canvas = document.createElement('canvas');
  canvas.width = W * scale;
  canvas.height = H * scale;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  ctx.scale(scale, scale);

  const pt = sim.outletSeries[activeMonth] ?? sim.outletSeries[14];
  const effTheta = getEffectiveCopulaTheta(sim.basin, sim.params.riparianShare, sim.params.warmingScenario);
  const rp = computeAndReturnPeriod(copulaFamily, 0.98, 0.98, effTheta, 1 / 12);
  const warmInfo = WARMING_PROFILES[sim.params.warmingScenario];

  ctx.fillStyle = EDITORIAL_PALETTE.canvasWhite;
  ctx.fillRect(0, 0, W, H);

  ctx.strokeStyle = EDITORIAL_PALETTE.alabasterBorder;
  ctx.lineWidth = 1.5;
  ctx.strokeRect(28, 28, W - 56, H - 56);

  const padX = 64;
  ctx.fillStyle = EDITORIAL_PALETTE.goldKicker;
  ctx.font = '700 13px "IBM Plex Sans", sans-serif';
  ctx.fillText(
    `AQUACASCADE  ·  BASIN RISK BRIEF (${aspect.toUpperCase()})  ·  ${sim.basin.basinId}  ·  ${warmInfo.label.toUpperCase()}`,
    padX,
    78
  );

  ctx.fillStyle = EDITORIAL_PALETTE.obsidian;
  ctx.font = '700 40px "Source Serif 4", Georgia, serif';
  ctx.fillText(sim.basin.name, padX, 130);

  ctx.strokeStyle = EDITORIAL_PALETTE.goldHairline;
  ctx.globalAlpha = 0.7;
  ctx.lineWidth = 1.1;
  ctx.beginPath();
  ctx.moveTo(padX, 148);
  ctx.lineTo(W - padX, 148);
  ctx.stroke();
  ctx.globalAlpha = 1;

  ctx.fillStyle = EDITORIAL_PALETTE.subtitleSlate;
  ctx.font = '400 16px "IBM Plex Sans", sans-serif';
  ctx.fillText(
    `${sim.basin.metroCity}  ·  ${sim.basin.climateZone}  ·  ${sim.basin.populationMillions.toFixed(1)}M pop  ·  ${sim.params.velocityMode === 'leopold' ? 'Leopold–Maddock' : 'Constant v0'}`,
    padX,
    178
  );

  // Key finding headline
  const keyHeadline = `Key Finding: Compound drought and heat reduce treatability to ${(pt.treatabilityEta * 100).toFixed(0)}%, amplifying usable scarcity by +${sim.hypotheses.h1UnderestimationPct.toFixed(0)}% and compressing 98th-pct joint extremes to ${rp.rpAndYr.toFixed(1)} yr.`;
  ctx.fillStyle = EDITORIAL_PALETTE.prussianBlue;
  ctx.font = '600 14.5px "IBM Plex Sans", sans-serif';
  ctx.fillText(keyHeadline, padX, 206, W - padX * 2);

  const cols = [
    {
      kicker: 'HIDDEN SCARCITY GAP (H1)',
      value: `+${sim.hypotheses.h1UnderestimationPct.toFixed(0)}%`,
      sub: `UWSI ${pt.usableScarcityIdx.toFixed(2)} vs. PSI ${pt.physScarcityIdx.toFixed(2)}`,
      color: EDITORIAL_PALETTE.imperialClaret,
    },
    {
      kicker: '98TH-PCT JOINT RETURN PERIOD',
      value: `${rp.rpAndYr.toFixed(1)} yr`,
      sub: `Compressed from ${rp.rpIndepYr.toFixed(0)} yr (λ_U = ${rp.lambdaU.toFixed(2)})`,
      color: EDITORIAL_PALETTE.prussianBlue,
    },
    {
      kicker: 'FIRST-FLUSH AMPLIFICATION (H2)',
      value: `${sim.hypotheses.h2FirstFlushRatio.toFixed(2)}×`,
      sub: `Treatability η = ${(pt.treatabilityEta * 100).toFixed(0)}%  ·  ${sim.params.treatmentTier} tier`,
      color: EDITORIAL_PALETTE.burnishedGold,
    },
  ];

  const isWide = aspect === '16:9';
  const cardGap = 24;
  const cardW = isWide ? Math.floor((W - padX * 2 - cardGap * 2) / 3) : W - padX * 2;
  const cardH = isWide ? 162 : 148;

  cols.forEach((col, i) => {
    const x = isWide ? padX + i * (cardW + cardGap) : padX;
    const y = isWide ? 230 : 238 + i * (cardH + 18);
    ctx.fillStyle = EDITORIAL_PALETTE.alabasterIvory;
    ctx.fillRect(x, y, cardW, cardH);
    ctx.strokeStyle = EDITORIAL_PALETTE.alabasterBorder;
    ctx.lineWidth = 1;
    ctx.strokeRect(x, y, cardW, cardH);

    ctx.fillStyle = EDITORIAL_PALETTE.goldKicker;
    ctx.font = '700 11.5px "IBM Plex Mono", monospace';
    ctx.fillText(col.kicker, x + 22, y + 34);

    ctx.fillStyle = col.color;
    ctx.font = '700 44px "IBM Plex Mono", monospace';
    ctx.fillText(col.value, x + 22, y + 94);

    ctx.fillStyle = EDITORIAL_PALETTE.obsidian;
    ctx.font = '500 14px "IBM Plex Sans", sans-serif';
    ctx.fillText(col.sub, x + 22, y + 128);
  });

  const paramY = isWide ? 436 : 756;
  ctx.fillStyle = EDITORIAL_PALETTE.subtitleSlate;
  ctx.font = '500 13.5px "IBM Plex Mono", monospace';
  ctx.fillText(
    `Forcing: ΔQ = −${sim.params.lowFlowDeficitPct}% | ΔT = +${sim.params.heatwaveDeltaC.toFixed(1)}°C | Dry = ${sim.params.drySpellDays}d | Flush = ${sim.params.firstFlushRunoffMm}mm | Riparian = ${Math.round(sim.params.riparianShare * 100)}%`,
    padX,
    paramY,
    W - padX * 2 - 100
  );

  const hypY = paramY + 42;
  const hItems = [
    `H1 Gap ≥30%: ${sim.hypotheses.h1Confirmed ? 'SUPPORTED' : 'BELOW'}`,
    `H2 First-Flush: ${sim.hypotheses.h2Confirmed ? 'CONFIRMED' : 'NEAR-LINEAR'}`,
    `H3 Asymmetry (${sim.hypotheses.h3AsymmetryRatio.toFixed(1)}×): ${sim.hypotheses.h3Confirmed ? 'CONFIRMED' : 'BELOW 2×'}`,
  ];
  ctx.fillStyle = EDITORIAL_PALETTE.obsidian;
  ctx.font = '600 13.5px "IBM Plex Sans", sans-serif';
  hItems.forEach((txt, idx) => {
    if (isWide) {
      ctx.fillText(txt, padX + idx * (cardW + cardGap), hypY);
    } else {
      ctx.fillText(txt, padX, hypY + idx * 28);
    }
  });

  // Deterministic QR-style scenario matrix badge in bottom-right above footer
  const qrSize = 72;
  drawDeterministicQrBadge(
    ctx,
    shareUrl || `${sim.basin.basinId}|${sim.params.lowFlowDeficitPct}|${sim.params.heatwaveDeltaC}|${sim.params.warmingScenario}`,
    W - padX - qrSize,
    H - 134,
    qrSize
  );

  ctx.strokeStyle = EDITORIAL_PALETTE.gridline;
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(padX, H - 94);
  ctx.lineTo(W - padX, H - 94);
  ctx.stroke();

  ctx.fillStyle = EDITORIAL_PALETTE.footerSlate;
  ctx.font = '400 12px "IBM Plex Sans", sans-serif';
  ctx.fillText(
    'Source: AquaCascade · Samuel Asumadu Sarkodie (El99Link Research and Technologies LTD, Kumasi, Ghana)',
    padX,
    H - 60
  );
  ctx.font = '400 11.5px "IBM Plex Mono", monospace';
  const rightNote = 'CC BY-NC 4.0 Data · AGPL-3.0-or-later Engine';
  const rw = ctx.measureText(rightNote).width;
  ctx.fillText(rightNote, W - padX - rw, H - 60);

  canvas.toBlob((blob) => {
    if (blob) {
      triggerDownload(
        blob,
        `aquacascade_risk_brief_${sim.basin.basinId.toLowerCase()}_${aspect.replace(':', 'x')}_300dpi.png`
      );
    }
  }, 'image/png');
}

/**
 * Packages all Python/Stata/R/Makefile scripts + CITATION.cff + README.md + 3 live CSV contracts into a real .zip bundle
 */
export async function downloadReproBundleZip(
  sim: CascadeSimulationResult,
  copulaFamily: CopulaFamily,
  customBasins: BasinProfile[] = []
): Promise<void> {
  const zip = new JSZip();

  for (const script of PIPELINE_SCRIPTS) {
    zip.file(script.path, script.code);
  }

  const contracts = buildParquetContractTables(sim, copulaFamily, customBasins);
  zip.file('data/csv/01_river_wq_panel.csv', rowsToCsvString(contracts.panel01));
  zip.file('data/csv/02_compound_causal_impacts.csv', rowsToCsvString(contracts.impacts02));
  zip.file('data/csv/03_joint_return_periods.csv', rowsToCsvString(contracts.returnPeriods03));

  zip.file(
    'CITATION.cff',
    `cff-version: 1.2.0
title: "AquaCascade: Compound Quantity-Quality Cascades Multiply Usable Water Scarcity and Health Burdens Across Global River Networks"
message: "If you use this software or analytical pipeline, please cite the AquaCascade research workbench."
type: software
version: 2.0.1
doi: "10.5281/zenodo.25672310"
date-released: 2026-12-27
license: AGPL-3.0-or-later
authors:
  - family-names: Sarkodie
    given-names: Samuel Asumadu
    email: asumadusarkodiesamuel@yahoo.com
    orcid: "https://orcid.org/0000-0001-5035-5983"
    affiliation: "El99Link Research and Technologies LTD, Kumasi, Ghana"
keywords:
  - water security
  - advection-reaction transport
  - distributed-lag econometrics
  - conley hac
  - vine copulas
`
  );

  zip.file(
    'README.md',
    `# AquaCascade Reproducibility Bundle

Copyright (c) 2026 El99Link Research and Technologies LTD, Kumasi, Ghana
Corresponding Author: Samuel Asumadu Sarkodie (asumadusarkodiesamuel@yahoo.com, ORCID: 0000-0001-5035-5983)

Active Scenario Snapshot:
- Basin: ${sim.basin.name} (${sim.basin.basinId})
- Warming Scenario: ${WARMING_PROFILES[sim.params.warmingScenario].label}
- Velocity Physics: ${sim.params.velocityMode}
- Low-Flow Deficit: -${sim.params.lowFlowDeficitPct}%
- Heatwave Anomaly: +${sim.params.heatwaveDeltaC.toFixed(1)} °C
- Antecedent Dry Spell: ${sim.params.drySpellDays} days
- Treatment Tier: ${sim.params.treatmentTier}
- Riparian Forest Share: ${Math.round(sim.params.riparianShare * 100)}%

## Licensing
- Modeling Engine & Scripts: AGPL-3.0-or-later (commercial license available from El99Link Research and Technologies LTD)
- Harmonized CSV Contracts: CC BY-NC 4.0

## Quick Run
\`\`\`bash
make all
\`\`\`
`
  );

  const blob = await zip.generateAsync({ type: 'blob' });
  triggerDownload(blob, `aquacascade-repro-${sim.basin.basinId.toLowerCase()}.zip`);
}

/**
 * Exports a complete Research Pack (.zip) containing LaTeX booktabs tables,
 * parameter & hypothesis audit log, El99Link disclosures, CITATION.cff, and CC BY-NC 4.0 CSVs.
 */
export async function downloadManuscriptPackZip(
  sim: CascadeSimulationResult,
  copulaFamily: CopulaFamily,
  customBasins: BasinProfile[] = [],
  econometricsMode: EconometricsMode = 'empirical'
): Promise<void> {
  const zip = new JSZip();
  const contracts = buildParquetContractTables(sim, copulaFamily, customBasins);
  const dlm = computeDistributedLagModel(
    sim.basin,
    sim.params.treatmentTier,
    sim.params.riparianShare,
    'diarrhea',
    2,
    econometricsMode,
    sim
  );
  const summaries = computeAllBasinsCopulaSummary(
    copulaFamily,
    sim.basin.basinId,
    sim.params.riparianShare,
    sim.params.treatmentTier,
    0.98,
    sim.params.warmingScenario,
    customBasins
  );

  zip.file('tables/tab_econometrics.tex', generateEconometricsLatex(sim.basin.name, dlm.outcomeLabel, dlm.heterogeneity));
  zip.file('tables/tab_copulas.tex', generateCopulaLatex(summaries, 0.98));

  const sobol = computeSobolIndices(sim.params, customBasins);
  zip.file(
    'tables/tab_sobol.tex',
    `\\begin{table}[htbp]\n\\centering\n\\caption{Sobol' Global Sensitivity Decomposition for Peak UWSI --- ${sim.basin.name}}\n\\begin{tabular}{lrrr}\n\\toprule\nDriver & $S_i$ (Direct) & $S_{Ti} - S_i$ (Interaction) & $S_{Ti}$ (Total) \\\\\n\\midrule\n${sobol
      .map((s) => `${s.label} & ${s.firstOrderSi.toFixed(3)} & ${s.interactionIndex.toFixed(3)} & ${s.totalOrderSTi.toFixed(3)} \\\\`)
      .join('\n')}\n\\bottomrule\n\\end{tabular}\n\\end{table}`
  );

  const gof = computeCopulaGofTable(sim.basin, sim.params.riparianShare, sim.params.warmingScenario);
  zip.file(
    'tables/tab_copula_gof.tex',
    `\\begin{table}[htbp]\n\\centering\n\\caption{Copula Model Selection and Cram\\'er--von Mises Goodness-of-Fit --- ${sim.basin.name}}\n\\begin{tabular}{lrrrrr}\n\\toprule\nSpecification & LogLik & AIC & BIC & CvM & $p$-value \\\\\n\\midrule\n${gof
      .map((g) => `${g.label} & ${g.logLik.toFixed(1)} & ${g.aic.toFixed(1)} & ${g.bic.toFixed(1)} & ${g.cvmStat.toFixed(3)} & ${g.cvmPValue.toFixed(2)} \\\\`)
      .join('\n')}\n\\bottomrule\n\\end{tabular}\n\\end{table}`
  );

  const peakWtpPt = sim.outletSeries.reduce((a, b) => (b.wtp.thmUgL > a.wtp.thmUgL ? b : a), sim.outletSeries[0]);
  zip.file(
    'tables/tab_wtp_dbp.tex',
    `\\begin{table}[htbp]\n\\centering\n\\caption{Peak Water Treatment Process and Disinfection Byproduct Metrics --- ${sim.basin.name}}\n\\begin{tabular}{ll}\n\\toprule\nMetric & Peak Value \\\\\n\\midrule\nCoagulant Dose & ${peakWtpPt.wtp.coagulantDoseMgL.toFixed(1)} mg/L \\\\\nMembrane Energy & ${peakWtpPt.wtp.membraneEnergyKwhM3.toFixed(2)} kWh/m$^3$ \\\\\nTreatment OPEX Surge & +${peakWtpPt.wtp.opexSurgePct.toFixed(1)}\\% (\\$${peakWtpPt.wtp.opexUsdM3.toFixed(3)}/m$^3$) \\\\\nPeak THM Concentration & ${peakWtpPt.wtp.thmUgL.toFixed(1)} $\\mu$g/L \\\\\nPeak HAA Concentration & ${peakWtpPt.wtp.haaUgL.toFixed(1)} $\\mu$g/L \\\\\nAnnual Health Burden & ${peakWtpPt.wtp.dalysPerYear.toLocaleString()} DALYs/yr \\\\\n\\bottomrule\n\\end{tabular}\n\\end{table}`
  );

  zip.file(
    'highlights.txt',
    `AquaCascade — Research Highlights (<= 85 chars each)
- Compound drought-heatwaves collapse municipal treatability and amplify scarcity >30%
- Post-drought first-flush resuspension triggers WHO/EPA THM and HAA exceedances
- River-Network Conley HAC & event studies confirm causal morbidity lags across 20 basins
- 4D R-Vine copulas show warming compresses 98th-pct joint extremes to <5-year events
- Pairing conventional treatment upgrades with riparian buffers achieves Pareto gains
`
  );
  zip.file(
    'tables/tab_basin_summary.tex',
    `\\begin{table}[htbp]\n\\centering\n\\caption{Active Scenario Parameter and Hypothesis Summary --- ${sim.basin.name}}\n\\begin{tabular}{ll}\n\\toprule\nParameter / Metric & Value \\\\\n\\midrule\nBasin ID & ${sim.basin.basinId} \\\\\nWarming Scenario & ${WARMING_PROFILES[sim.params.warmingScenario].label} \\\\\nLow-Flow Deficit & $-${sim.params.lowFlowDeficitPct}\\%$ \\\\\nHeatwave Anomaly & $+${sim.params.heatwaveDeltaC.toFixed(1)}^{\\circ}\\text{C}$ \\\\\nH1 Usable Scarcity Gap & $+${sim.hypotheses.h1UnderestimationPct.toFixed(1)}\\%$ \\\\\nH2 First-Flush Ratio & ${sim.hypotheses.h2FirstFlushRatio.toFixed(2)}$\\times$ \\\\\nH3 Buffering Asymmetry & ${sim.hypotheses.h3AsymmetryRatio.toFixed(2)}$\\times$ \\\\\nMass Balance Error & ${sim.massBalanceErrorPct.toExponential(2)}\\% \\\\\n\\bottomrule\n\\end{tabular}\n\\end{table}`
  );

  zip.file(
    'metadata/methods_parameters.json',
    JSON.stringify(
      {
        workbench: 'AquaCascade',
        version: '1.0.0',
        generatedAt: new Date().toISOString(),
        econometricsMode,
        copulaFamily,
        params: sim.params,
        hypotheses: sim.hypotheses,
        massBalanceErrorPct: sim.massBalanceErrorPct,
        placeboOls: dlm.placebo,
      },
      null,
      2
    )
  );

  zip.file(
    'metadata/disclosures.md',
    `# Code & Data Availability and Competing Interests

## Author & Affiliation
- **Corresponding Author:** Samuel Asumadu Sarkodie
- **Affiliation:** El99Link Research and Technologies LTD, Kumasi, Ghana
- **Email:** asumadusarkodiesamuel@yahoo.com
- **ORCID:** https://orcid.org/0000-0001-5035-5983

## Code & Data Availability
The open-source core of the AquaCascade workbench and modeling engine is archived at Zenodo (https://doi.org/10.5281/zenodo.25672310) under AGPL-3.0-or-later. Commercial, enterprise, or proprietary deployments are available under a separate commercial license from El99Link Research and Technologies LTD, Kumasi, Ghana (asumadusarkodiesamuel@yahoo.com). Harmonized datasets for academic replication are provided under CC BY-NC 4.0.

## Competing Interests Disclosure
The author is the Principal Investigator and is affiliated with El99Link Research and Technologies LTD (Kumasi, Ghana), which holds commercial licensing rights for enterprise, proprietary, and custom deployments of the software and harmonized data products described in this study. The open-source core remains freely available under its stated open-source license for academic and non-commercial research, and no external sponsor influenced the study design, implementation, empirical analysis, or conclusions.
`
  );

  zip.file('data/csv/01_river_wq_panel.csv', rowsToCsvString(contracts.panel01));
  zip.file('data/csv/02_compound_causal_impacts.csv', rowsToCsvString(contracts.impacts02));
  zip.file('data/csv/03_joint_return_periods.csv', rowsToCsvString(contracts.returnPeriods03));

  const blob = await zip.generateAsync({ type: 'blob' });
  triggerDownload(blob, `aquacascade-research-pack-${sim.basin.basinId.toLowerCase()}.zip`);
}
