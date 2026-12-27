/**
 * Export exact AquaCascade TypeScript engine outputs to JSON for figure/table parity.
 * Usage: npx tsx scripts/export_engine_data.ts [output-json-path]
 */
import fs from 'node:fs';
import path from 'node:path';
import {
  compute4DVineMetrics,
  computeCopulaGofTable,
  computeDistributedLagModel,
  computeEventStudy,
  computePolicyFrontier,
  computeSobolIndices,
  runBatchMatrix,
  runCascadeSimulation,
} from '../src/model/cascadeEngine';
import { ScenarioParams } from '../src/model/types';

const BASE_PARAMS: ScenarioParams = {
  basinId: 'BAS_INDUS',
  lowFlowDeficitPct: 48,
  heatwaveDeltaC: 3.0,
  drySpellDays: 72,
  firstFlushRunoffMm: 56,
  treatmentTier: 'basic',
  riparianShare: 0.18,
  warmingScenario: 'ssp20',
  velocityMode: 'leopold',
  reservoirBuffering: 0.35,
  uncertaintyBand: true,
};

const outPath = path.resolve(
  process.argv[2] ?? '../aquacascade-manuscript-private/data/engine_snapshot.json'
);
fs.mkdirSync(path.dirname(outPath), { recursive: true });

const indusSim = runCascadeSimulation(BASE_PARAMS);
const batch240 = runBatchMatrix(BASE_PARAMS, 'gumbel');
const batchSsp20Default = batch240.filter((r) => r.warmingScenario === 'ssp20');
const sobol = computeSobolIndices(BASE_PARAMS);
const frontier = computePolicyFrontier(BASE_PARAMS);
const eventStudy = computeEventStudy(indusSim.basin, 'basic', 0.18, 'diarrhea', 'empirical');
const dlm = computeDistributedLagModel(indusSim.basin, 'basic', 0.18, 'diarrhea', 6, 'empirical', indusSim);
const copulaGof = computeCopulaGofTable(indusSim.basin, 0.18, 'ssp20');
const vineHistorical = compute4DVineMetrics('gumbel', indusSim.basin, 0.18, 'historical', 0.90, 0.85, 0.98);
const vineSsp15 = compute4DVineMetrics('gumbel', indusSim.basin, 0.18, 'ssp15', 0.90, 0.85, 0.98);
const vineSsp20 = compute4DVineMetrics('gumbel', indusSim.basin, 0.18, 'ssp20', 0.90, 0.85, 0.98);
const vineSsp30 = compute4DVineMetrics('gumbel', indusSim.basin, 0.18, 'ssp30', 0.90, 0.85, 0.98);

const snapshot = {
  generatedAt: new Date().toISOString(),
  indusSeries: indusSim.outletSeries.map((p) => ({
    monthIndex: p.monthIndex,
    label: p.label,
    phase: p.phase,
    psi: Number(p.physScarcityIdx.toFixed(4)),
    uwsi: Number(p.usableScarcityIdx.toFixed(4)),
    eta: Number(p.treatabilityEta.toFixed(4)),
    docMgL: p.docMgL,
    thmUgL: p.wtp.thmUgL,
    haaUgL: p.wtp.haaUgL,
    opexSurgePct: p.wtp.opexSurgePct,
    qmraAnnualRisk: p.wtp.qmraAnnualRisk,
  })),
  batch240Summary: batchSsp20Default,
  sobol,
  frontier,
  eventStudy,
  dlmLags: dlm.lags,
  placebo: dlm.placebo,
  copulaGof,
  vineCompression: {
    historical: vineHistorical,
    ssp15: vineSsp15,
    ssp20: vineSsp20,
    ssp30: vineSsp30,
  },
};

fs.writeFileSync(outPath, JSON.stringify(snapshot, null, 2), 'utf-8');
console.log(`Exported engine snapshot -> ${outPath}`);
